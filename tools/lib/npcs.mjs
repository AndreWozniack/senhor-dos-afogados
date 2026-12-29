// NPCs genéricos do compêndio público: uma ficha simples para cada imagem de assets/tokens/npcs.
// Nada aqui vem do texto do livro.
import { id } from "./ids.mjs";

const IMAGES = "modules/senhor-dos-afogados/assets/tokens/npcs/";

// Ficha básica por ocupação. Atributos: for, des, con, int, sab, car.
const weapon = (nome, dano, bonus, alcance = ["close"]) => ({nome, dano, bonus, alcance});
const PROFILES = {
  comum: {ca: 10, pv: 4, mods: [0, 0, 0, 0, 0, 0], ataques: [weapon("Faca", "1d4", 0)]},
  bracal: {ca: 11, pv: 5, mods: [1, 0, 1, 0, 0, 0], ataques: [weapon("Porrete", "1d4", 1)]},
  guarda: {ca: 15, pv: 5, mods: [1, 0, 1, 0, 1, 0], alinhamento: "lawful",
    ataques: [weapon("Lança", "1d6", 1, ["close", "near"]), weapon("Espada longa", "1d8", 1)]},
  oficial: {nivel: 3, ca: 15, pv: 14, mods: [2, 1, 1, 0, 1, 2], alinhamento: "lawful", ataques: [weapon("Espada longa", "1d8", 3)]},
  bandido: {ca: 13, pv: 4, mods: [1, 1, 0, 0, 0, -1], alinhamento: "chaotic", ataques: [weapon("Espada curta", "1d6", 1)]},
  devoto: {ca: 11, pv: 4, mods: [0, 0, 0, 0, 2, 1], alinhamento: "lawful", ataques: [weapon("Maça", "1d6", 0)]},
  letrado: {ca: 10, pv: 4, mods: [-1, 0, 0, 2, 1, 0], ataques: [weapon("Cajado", "1d4", -1)]},
  influente: {ca: 10, pv: 4, mods: [0, 0, 0, 1, 0, 2], ataques: [weapon("Adaga", "1d4", 0, ["close", "near"])]}
};

// Pasta do compêndio -> [imagem, nome da ficha, ocupação]
export const NPCS = {
  "Humanos": [
    ["humano-guarda", "Guarda humano", "guarda"], ["humano-guarda-chapeu", "Guarda humano de chapéu", "guarda"],
    ["humano-estivador", "Estivador humano", "bracal"], ["humano-pescador", "Pescador humano", "bracal"],
    ["humano-campones", "Camponês humano", "comum"], ["humano-mercador", "Mercador humano", "influente"],
    ["humana-mercadora", "Mercadora humana", "influente"], ["humano-sacerdote", "Sacerdote humano", "devoto"],
    ["humano-sabio", "Sábio humano", "letrado"], ["humano-mendigo", "Mendigo humano", "comum"],
    ["humana-nobre", "Nobre humana", "influente"], ["humana-barda", "Barda humana", "influente"],
    ["humana-criada", "Criada humana", "comum"], ["humana-faxineira", "Faxineira humana", "comum"],
    ["humana-curandeira", "Curandeira humana", "devoto"], ["humana-idosa", "Idosa humana", "comum"]],
  "Elfos": [
    ["elfo-guarda", "Guarda elfo", "guarda"], ["elfo-oficial", "Oficial elfo", "oficial"],
    ["elfa-sacerdotisa", "Sacerdotisa elfa", "devoto"], ["elfa-nobre", "Nobre elfa", "influente"],
    ["elfa-mercadora", "Mercadora elfa", "influente"], ["elfa-curandeira", "Curandeira elfa", "devoto"],
    ["elfa-barda", "Barda elfa", "influente"], ["elfa-dancarina", "Dançarina elfa", "influente"]],
  "Anões": [
    ["anao-guarda", "Guarda anão", "guarda"], ["anao-ferreiro", "Ferreiro anão", "bracal"],
    ["anao-artesao", "Artesão anão", "comum"], ["anao-taverneiro", "Taverneiro anão", "comum"],
    ["anao-mercador", "Mercador anão", "influente"], ["anao-marujo", "Marujo anão", "bracal"],
    ["anao-sacerdote", "Sacerdote anão", "devoto"], ["anao-nobre", "Nobre anão", "influente"],
    ["ana-cozinheira", "Cozinheira anã", "comum"]],
  "Halflings": [
    ["halfling-guarda", "Guarda halfling", "guarda"], ["halfling-campones", "Camponês halfling", "comum"],
    ["halfling-mercador", "Mercador halfling", "influente"], ["halfling-viajante", "Viajante halfling", "comum"],
    ["halfling-nobre", "Nobre halfling", "influente"], ["halfling-taverneiro", "Taverneiro halfling", "comum"],
    ["halfling-taverneira", "Taverneira halfling", "comum"], ["halfling-arauto", "Arauto halfling", "influente"],
    ["halfling-banqueiro", "Banqueiro halfling", "influente"], ["halfling-cozinheira", "Cozinheira halfling", "comum"],
    ["halfling-aprendiz", "Aprendiz halfling", "comum"]],
  "Goblins": [
    ["goblin-guarda", "Guarda goblin", "guarda"], ["goblin-taverneiro", "Taverneiro goblin", "comum"],
    ["goblin-mercador", "Mercador goblin", "influente"], ["goblin-musico", "Músico goblin", "influente"],
    ["goblin-agiota", "Agiota goblin", "influente"], ["goblin-capanga", "Capanga goblin", "bandido"],
    ["goblin-ladrao", "Ladrão goblin", "bandido"], ["goblin-curandeira", "Curandeira goblin", "devoto"],
    ["goblin-porteira", "Porteira goblin", "comum"]],
  "Meio-orcs": [
    ["meio-orc-guarda", "Guarda meio-orc", "guarda"], ["meio-orc-ferreira", "Ferreira meio-orc", "bracal"],
    ["meio-orc-taverneiro", "Taverneiro meio-orc", "comum"], ["meio-orc-capanga", "Capanga meio-orc", "bandido"],
    ["meio-orc-mercador", "Mercador meio-orc", "influente"], ["meio-orc-ermitao", "Ermitão meio-orc", "letrado"],
    ["meio-orc-agiota", "Agiota meio-orc", "influente"], ["meio-orc-marujo", "Marujo meio-orc", "bracal"]]
};

function actor([image, name, profile], folder) {
  const {nivel = 1, ca, pv, mods, alinhamento = "neutral", ataques} = PROFILES[profile];
  const src = IMAGES + image + ".webp";
  return {
    _id: id("npc:" + image), name, type: "NPC", img: src, folder, sort: 0,
    system: {
      abilities: Object.fromEntries(["str", "dex", "con", "int", "wis", "cha"].map((key, i) => [key, {mod: mods[i]}])),
      alignment: alinhamento, level: {value: nivel, xp: 0}, move: "near", moveNote: "",
      attributes: {ac: {value: ca}, hp: {value: pv, max: pv}}, darkAdapted: false, notes: ""
    },
    items: ataques.map(a => ({
      _id: id(`npc:${image}:${a.nome}`), name: a.nome, type: "NPC Attack", effects: [], flags: {}, ownership: {default: 0},
      system: {
        attack: {num: 1}, damage: {numDice: 1, special: "", value: a.dano}, ranges: a.alcance, description: "",
        bonuses: {attackBonus: a.bonus, damageBonus: 0, critical: {failureThreshold: 1, multiplier: 2, successThreshold: 20}}
      }
    })),
    prototypeToken: {name, actorLink: false, disposition: 0, texture: {src}, width: 1, height: 1},
    effects: [], flags: {}, ownership: {default: 0}
  };
}

export function npcDocuments() {
  const folders = Object.keys(NPCS).map((name, i) => ({
    _id: id("pasta-npc:" + name), name, type: "Actor", folder: null, sorting: "a", sort: (i + 1) * 100000, color: null, description: "", flags: {}
  }));
  return {folders, actors: Object.values(NPCS).flatMap((list, i) => list.map(npc => actor(npc, folders[i]._id)))};
}

// Registros no formato do banco do Foundry: cada item embutido tem chave própria.
export function packEntries({folders, actors}) {
  return [
    ...folders.map(f => ["!folders!" + f._id, f]),
    ...actors.flatMap(({items, ...a}) => [
      ["!actors!" + a._id, {...a, items: items.map(i => i._id)}],
      ...items.map(i => [`!actors.items!${a._id}.${i._id}`, i])
    ])
  ];
}
