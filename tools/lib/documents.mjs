// Converte os registros de content/ em documentos do Foundry/Shadowdark.
import { id } from "./ids.mjs";
import { SYSTEM_GEAR } from "./content.mjs";
import { packName } from "../../scripts/content-file.mjs";
import { creatureImage, shipImage, slug } from "./images.mjs";

const MODULE = "senhor-dos-afogados";
const uuid = (pack, type, docId) => `Compendium.world.${packName(pack)}.${type}.${docId}`;
const escape = s => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const html = s => String(s ?? "").split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => `<p>${escape(p)}</p>`).join("");
export { slug };

const flags = sheet => ({[MODULE]: {folha: sheet}});
const item = (key, name, type, system, sheet) =>
  ({_id: id(key), name, type, system, effects: [], ownership: {default: 0}, flags: flags(sheet)});

function npc(record, source) {
  const s = {...source, ...record};
  const {atributos: a} = s;
  const mod = value => ({mod: value});
  const attacks = s.ataques.map((attack, i) => item(`${s.nome}:ataque:${i}:${attack.nome}`, attack.nome, "NPC Attack", {
    attack: {num: attack.vezes},
    bonuses: {attackBonus: attack.bonus, damageBonus: 0, critical: {failureThreshold: 1, multiplier: 2, successThreshold: 20}},
    damage: {numDice: Number(/^(\d+)d/.exec(attack.dano)?.[1] ?? 1), special: attack.especial ?? "", value: attack.dano ?? ""},
    ranges: attack.alcance, description: ""
  }, s.folha));
  const features = (s.habilidades ?? []).map(h =>
    item(`${s.nome}:habilidade:${h.nome}`, h.nome, "NPC Feature", {description: html(h.texto)}, s.folha));
  const {img, token} = creatureImage(s.nome);
  return {
    _id: id("criatura:" + s.nome), name: s.nome, type: "NPC", img,
    system: {
      abilities: {str: mod(a.for), dex: mod(a.des), con: mod(a.con), int: mod(a.int), wis: mod(a.sab), cha: mod(a.car)},
      alignment: s.alinhamento, level: {value: s.nivel, xp: 0}, move: s.movimento, moveNote: s.notaMovimento ?? "",
      attributes: {ac: {value: s.ca}, hp: {value: s.pv, max: s.pv}}, darkAdapted: true, notes: html(s.descricao)
    },
    items: [...attacks, ...features],
    prototypeToken: {name: s.nome, actorLink: false, disposition: -1, ...token},
    effects: [], ownership: {default: 0}, flags: flags(s.folha)
  };
}

function ship(s) {
  const {img, token} = shipImage(s.nome);
  return {
    _id: id("navio:" + s.nome), name: s.nome, type: MODULE + ".embarcacao", img,
    prototypeToken: {name: s.nome, actorLink: true, disposition: -1, ...token},
    system: {
      model: s.nome, size: s.porte, ac: s.ca, hull: s.casco, hullMax: s.casco, maneuver: s.manobra,
      sailPace: s.ritmo, rowPace: 0, propulsion: "vela", crewMin: s.crewMin, crewMax: s.crewMax,
      cargo: s.carga, mounts: s.montagens, description: html([s.descricao, s.notas].filter(Boolean).join("\n\n"))
    },
    ownership: {default: 0}, flags: flags(s.folha)
  };
}

export function toDocuments({criaturas, itens, classes, deuses = []}) {
  const full = new Map(criaturas.filter(c => c.tipo === "npc" && !c.usaFicha).map(c => [c.nome, c]));
  const actors = criaturas.map(c => c.tipo === "navio" ? ship(c) : npc(c, full.get(c.usaFicha)));

  const ammo = itens.municao;
  const physical = (cost, slots, quantity = 1) => ({
    cost: {gp: cost, sp: 0, cp: 0}, quantity, slots: {free_carry: 0, per_slot: quantity, slots_used: slots}
  });
  const weapons = itens.armas.map(w => item("arma:" + w.nome, w.nome, "Weapon", {
    ...physical(w.po, w.espacos), description: html(w.descricao), type: "ranged", range: w.alcance,
    handedness: w.maos + "h", ammoClass: slug(ammo.nome),
    damage: {oneHanded: w.maos === 1 ? w.dano : "", twoHanded: w.maos === 2 ? w.dano : ""}
  }, w.folha));
  const ammunition = item("municao:" + ammo.nome, ammo.nome, "Basic",
    {...physical(ammo.po, ammo.espacos, ammo.quantidade), description: html(ammo.descricao), isAmmunition: true});
  const equipment = (itens.equipamentos ?? []).map(g => item("equipamento:" + g.nome, g.nome, "Basic",
    {...physical(g.po, g.espacos), description: html(g.descricao)}, g.folha));
  const weaponIds = new Map(itens.armas.map((w, i) => [w.nome, weapons[i]._id]));
  const gear = ref => {
    const [origin, key] = ref.split(":");
    return origin === "sistema" ? `Compendium.shadowdark.gear.Item.${SYSTEM_GEAR[key]}` : uuid("armas", "Item", weaponIds.get(key));
  };

  const talents = [], tables = [], classItems = [];
  for (const c of classes) {
    const talent = (name, description, talentClass) => {
      const doc = item(`talento:${c.nome}:${name}`, name, "Talent", {description: html(description), talentClass, level: 0}, c.folha);
      talents.push(doc);
      return doc;
    };
    const abilities = c.habilidades.map(h => talent(h.nome, h.texto, "class"));
    const results = c.talentos.map(t => {
      const doc = talent(t.texto, t.texto, "level");
      return {_id: id(`talentos:${c.nome}:${t.de}`), type: "document", documentUuid: uuid("talentos", "Item", doc._id),
        name: t.texto, range: [t.de, t.ate], weight: t.ate - t.de + 1, drawn: false};
    });
    const table = {_id: id("talentos:" + c.nome), // A ficha de classe do sistema só lista tabelas com "Class Talents" no nome.
      name: "Class Talents: " + c.nome, formula: "2d6",
      replacement: true, displayRoll: true, results, ownership: {default: 0}, flags: flags(c.folha)};
    tables.push(table);
    classItems.push(item("classe:" + c.nome, c.nome, "Class", {
      description: html(c.descricao), hitPoints: c.pv, alignment: "",
      allArmor: false, allWeapons: false, allMeleeWeapons: false, allRangedWeapons: false,
      armor: c.armaduras.map(gear), weapons: c.armas.map(gear),
      talents: abilities.map(t => uuid("talentos", "Item", t._id)), talentChoices: [], talentChoiceCount: 0,
      classTalentTable: uuid("talentos-tabelas", "RollTable", table._id),
      spellcasting: {class: "__not_spellcaster__"},
      titles: c.titulos.map(t => ({from: t.de, to: t.ate, lawful: t.ordeiro, chaotic: t.caotico, neutral: t.neutro}))
    }, c.folha));
  }
  // A ficha de personagem lista os itens "Deity" de todos os compêndios.
  const deities = deuses.map(d =>
    item("deus:" + d.nome, d.nome, "Deity", {alignment: d.alinhamento, description: html(d.descricao)}, d.folha));
  return {criaturas: actors, deuses: deities, armas: [...weapons, ammunition, ...equipment], classes: classItems, talentos: talents, "talentos-tabelas": tables};
}
