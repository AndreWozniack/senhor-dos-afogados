import { ShipModel } from "./ship-model.mjs";
import { ShipSheet } from "./ship-sheet.mjs";
import { registerImporter } from "./importer.mjs";
import { advanceDay, effectivePace, autonomy, needsEncounterCheck } from "./navigation.mjs";
import { cardinal, crooked, headingFromTurn, splitByHeading, turnedBox } from "./ship-turn.mjs";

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
});

// Navio é a ficha de Embarcação ou qualquer ficha marcada pela âncora no token.
const isShip = actor => actor?.type === TYPE || !!actor?.getFlag(ID, "navio");

// Quatro rumos só fazem sentido fora do grid hexagonal.
const turnsByBow = token => isShip(token.actor)
  && !token.parent?.grid.isHexagonal
  && game.settings.get(ID, "giroPelaProa");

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
      const from = cardinal(rotation);
      if (from !== heading || crooked(width, height, heading)) {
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

// Navio colocado na cena precisa poder girar, mesmo que o protótipo venha travado.
Hooks.on("preCreateToken", token => {
  if (turnsByBow(token)) token.updateSource({lockRotation: false});
});

// A rotação automática do Foundry supõe arte virada para baixo e não gira as casas.
// Se o passo pede outro rumo, ele é cancelado e refeito depois do giro.
Hooks.on("preMoveToken", (token, movement) => {
  if (!turnsByBow(token)) return;
  movement.autoRotate = false;
  if (!["keyboard", "dragging"].includes(movement.method) || token.lockRotation) return;

  const {width, height, rotation} = token._source;
  const heading = cardinal(rotation);
  const legs = splitByHeading([movement.origin, ...movement.passed.waypoints, ...movement.pending.waypoints], heading);
  if (!legs.length) return;

  // Teclas apertadas durante o giro entram na fila.
  const queue = sailing.get(token.uuid);
  if (queue) queue.push(...legs);
  else {
    if (!crooked(width, height, heading) && legs.every(leg => leg.heading === heading)) return;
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
