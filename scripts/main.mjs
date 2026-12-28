import { ShipModel } from "./ship-model.mjs";
import { ShipSheet } from "./ship-sheet.mjs";
import { registerImporter } from "./importer.mjs";
import { advanceDay, effectivePace, autonomy, needsEncounterCheck } from "./navigation.mjs";
import { cardinal, crooked, freeHeading, isChart, headingFromTurn, splitByHeading, turnedBox } from "./ship-turn.mjs";

const ID = "senhor-dos-afogados";
const TYPE = ID + ".embarcacao";
const TURN = "sda-virar";

Hooks.once("init", () => {
  CONFIG.Actor.dataModels[TYPE] = ShipModel;
  foundry.documents.collections.Actors.registerSheet(ID, ShipSheet, {
    types: [TYPE], makeDefault: true, label: "Ficha de embarcação"
  });
  // Virar é um deslocamento animado que não mede distância nem esbarra em paredes.
  CONFIG.Token.movement.actions[TURN] = {
    ...CONFIG.Token.movement.actions.displace,
    label: "Virar", teleport: false, speedMultiplier: 1
  };
  game.modules.get(ID).api = {advanceDay, effectivePace, autonomy, needsEncounterCheck};
  registerImporter();
  game.settings.register(ID, "giroPelaProa", {
    name: "Embarcações giram pela proa",
    hint: "Ao mover ou girar um token de navio, a proa aponta para o rumo e o casco ocupa as casas atrás dela. Use imagens com a proa para cima.",
    scope: "world", config: true, type: Boolean, default: true
  });
  game.settings.register(ID, "umHexagono", {
    name: "Embarcações ocupam um hexágono",
    hint: "No mapa de navegação (grid hexagonal ou escala em km), todo navio ocupa uma casa só, seja qual for o porte. No combate, vale o tamanho do token.",
    scope: "world", config: true, type: Boolean, default: true, requiresReload: true
  });
  game.settings.register(ID, "bordaSuave", {
    name: "Borda suave da visão",
    hint: "Desfoque na borda da visão e da névoa de guerra, em todas as cenas. 0 usa o padrão do Foundry. Só aparece com o Modo de Desempenho em Alto ou Máximo.",
    scope: "world", config: true,
    type: new foundry.data.fields.NumberField({required: true, nullable: false, min: 0, max: 60, step: 2, initial: 24}),
    onChange: () => {
      if (canvas.ready) canvas.blur.strength = softEdge() ?? canvas.scene._source.grid.size / 25;
    }
  });
});

// Sem valor, o Foundry calcula a força pelo tamanho do grid.
const softEdge = () => game.settings.get(ID, "bordaSuave") || undefined;

Hooks.on("canvasInit", canvas => {
  const strength = softEdge();
  // Desfoque forte com a qualidade padrão deixa degraus na borda.
  const quality = strength ? {passes: 6, kernels: 9} : {passes: undefined, kernels: undefined};
  canvas.blurOptions = {...canvas.blurOptions, strength, ...quality};
});

// Navio é a ficha de Embarcação ou qualquer ficha marcada pela âncora no token.
const isShip = actor => actor?.type === TYPE || !!actor?.getFlag(ID, "navio");

const bowFirst = token => isShip(token.actor) && game.settings.get(ID, "giroPelaProa");
const onHexes = token => !!token.parent?.grid.isHexagonal;

// Quatro rumos só fazem sentido fora do grid hexagonal; nele o navio só gira, sem trocar de casas.
const turnsByBow = token => bowFirst(token) && !onHexes(token);

const fitsOneHex = token => isShip(token.actor)
  && isChart(token.parent?.grid)
  && game.settings.get(ID, "umHexagono");

// Uma casa só, onde estava o centro do navio.
function oneHex(token) {
  const {grid} = token.parent;
  const {x, y} = token.getCenterPoint();
  const corner = grid.isGridless ? {x: Math.round(x - grid.sizeX / 2), y: Math.round(y - grid.sizeY / 2)} : grid.getTopLeftPoint({x, y});
  return {...corner, width: 1, height: 1};
}

function turnShip(token, from, to, changes = {}) {
  const grid = token.parent.grid;
  let {x, y, width, height} = turnedBox(token._source, from, to, grid.sizeX);
  if (grid.isSquare) ({x, y} = grid.getSnappedPoint({x, y}, {mode: CONST.GRID_SNAPPING_MODES.TOP_LEFT_VERTEX}));
  x = Math.round(x);
  y = Math.round(y);
  const update = {...changes, x, y, width, height, rotation: to};
  delete update._id;
  return token.update(update, {
    sdaGiro: true,
    animation: {movementSpeed: 4},
    movement: {[token.id]: {autoRotate: false, waypoints: [{x, y, width, height, action: TURN}]}}
  });
}

// Espera o desenho do token parar; o limite evita travar numa aba escondida.
function settle(token) {
  const object = token.object;
  if (!object) return;
  const running = [object.movementAnimationPromise,
    foundry.canvas.animation.CanvasAnimation.getAnimation(object.animationName)?.promise];
  return Promise.race([Promise.allSettled(running), new Promise(resolve => setTimeout(resolve, 1500))]);
}

// Trechos por navegar de cada token: primeiro gira, depois anda.
const sailing = new Map();

async function sail(token, legs, constrainOptions) {
  try {
    while (legs.length) {
      const {heading, steps} = legs.shift();
      const {width, height, rotation} = token._source;
      const from = onHexes(token) ? rotation : cardinal(rotation);
      if (onHexes(token)) {
        if (from !== heading) await token.update({rotation: heading}, {sdaGiro: true});
        await settle(token);
      }
      else if (from !== heading || crooked(width, height, heading)) {
        await turnShip(token, from, heading);
        await settle(token);
      }
      const {x, y} = token._source;
      const arrived = await token.move(steps.map(({dx, dy, action}) => ({x: x + dx, y: y + dy, action})),
        {autoRotate: false, constrainOptions: {...constrainOptions}});
      await settle(token);
      if (!arrived) break;
    }
  } finally {
    sailing.delete(token.uuid);
  }
}

// Âncora no menu do token: marca fichas de outro tipo (NPC, por exemplo) como navio.
// A marca fica na ficha, então vale para todos os tokens dela.
Hooks.on("renderTokenHUD", (hud, html) => {
  const token = hud.document;
  const actor = game.actors.get(token.actorId);
  if (!game.user.isGM || !actor || actor.type === TYPE) return;

  const marked = !!actor.getFlag(ID, "navio");
  const button = document.createElement("button");
  button.type = "button";
  button.className = marked ? "control-icon active" : "control-icon";
  button.dataset.action = "navio";
  button.dataset.tooltip = marked ? "É navio: clique para desmarcar" : "Marcar como navio (gira pela proa)";
  button.innerHTML = '<i class="fa-solid fa-anchor"></i>';
  button.addEventListener("click", async () => {
    await actor.setFlag(ID, "navio", !marked);
    if (!marked && token.lockRotation) await token.update({lockRotation: false});
    hud.render();
  });
  html.querySelector(".col.left")?.append(button);
});

// A iniciativa rolada no rastreador de combate vai para a ficha do navio.
Hooks.on("updateCombatant", (combatant, changes) => {
  const ship = combatant.actor;
  if (!game.user.isActiveGM || ship?.type !== TYPE || !Number.isInteger(changes.initiative)) return;
  // No sentido horário, o Shadowdark troca o resultado pela posição na fila.
  if (game.settings.get("shadowdark", "useClockwiseInitiative")) return;
  ship.update({"system.initiative": changes.initiative});
});

// Navio colocado na cena precisa poder girar, mesmo que o protótipo venha travado.
Hooks.on("preCreateToken", token => {
  if (bowFirst(token)) token.updateSource({lockRotation: false});
  if (fitsOneHex(token) && (token.width !== 1 || token.height !== 1)) token.updateSource(oneHex(token));
});

// Navios que já estavam no mapa com o tamanho de combate.
Hooks.on("canvasReady", async ({scene}) => {
  if (!game.user.isActiveGM || !scene) return;
  const changes = scene.tokens.filter(t => fitsOneHex(t) && (t.width !== 1 || t.height !== 1))
    .map(t => ({_id: t.id, ...oneHex(t)}));
  if (changes.length) await scene.updateEmbeddedDocuments("Token", changes, {animate: false});
});

// A rotação automática do Foundry supõe arte virada para baixo e não gira as casas.
// Se o passo pede outro rumo, ele é cancelado e refeito depois do giro.
Hooks.on("preMoveToken", (token, movement) => {
  if (!bowFirst(token)) return;
  movement.autoRotate = false;
  if (!["keyboard", "dragging"].includes(movement.method) || token.lockRotation) return;

  const hexes = onHexes(token);
  const {width, height, rotation} = token._source;
  const heading = hexes ? rotation : cardinal(rotation);
  // No hexagonal, as casas intermediárias ziguezagueiam; vale a reta entre os pontos marcados.
  const waypoints = [...movement.passed.waypoints, ...movement.pending.waypoints].filter(w => !hexes || !w.intermediate);
  const legs = splitByHeading([movement.origin, ...waypoints], heading, hexes ? freeHeading : undefined);
  if (!legs.length) return;

  // Teclas apertadas durante o giro entram na fila.
  const queue = sailing.get(token.uuid);
  if (queue) queue.push(...legs);
  else {
    if ((hexes || !crooked(width, height, heading)) && legs.every(leg => leg.heading === heading)) return;
    sailing.set(token.uuid, legs);
    sail(token, legs, movement.constrainOptions);
  }
  return false;
});

// Giro manual (roda do mouse ou ficha do token).
Hooks.on("preUpdateToken", (token, changes, options) => {
  if (options.sdaGiro || !("rotation" in changes) || ["x", "y", "width", "height"].some(k => k in changes)) return;
  if (!turnsByBow(token) || (changes.lockRotation ?? token.lockRotation)) return;

  const from = cardinal(token._source.rotation);
  turnShip(token, from, headingFromTurn(from, changes.rotation), changes);
  return false;
});

// A imagem é sempre medida em pé (boca × comprimento) e girada depois; assim não muda de tamanho no giro.
Hooks.on("refreshToken", token => {
  const doc = token.document;
  if (!token.mesh || token.hasDynamicRing || !turnsByBow(doc) || doc.lockRotation) return;
  const {width, height} = doc.getSize({width: doc._source.width, height: doc._source.height});
  const {fit, scaleX, scaleY} = doc.texture;
  token.mesh.resize(Math.min(width, height), Math.max(width, height), {fit, scaleX, scaleY});
});
