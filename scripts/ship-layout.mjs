// Onde cada campo fica sobre o desenho da ficha (assets/ficha-embarcacao.svg).
// Medidas no sistema do desenho original: origem em (15, 11.5), 1079 × 763.
const PAGE = {x: 15, y: 11.5, w: 1079, h: 763};

const field = (name, label, x, y, w, h, extra = {}) => ({name, label, x, y, w, h, type: "text", size: 17, ...extra});
const number = (name, label, x, y, w, h, extra = {}) => field(name, label, x, y, w, h, {type: "number", center: true, ...extra});
// Linha de escrever: o campo assenta sobre o traço que termina em (x2, y).
const line = (name, label, x1, x2, y, extra) => field(name, label, x1, y - 21, x2 - x1, 21, extra);

const artillery = ["Proa", "Popa", "Bombordo", "Boreste"].flatMap((place, i) => [
  line(`system.artillery.${i * 2}`, place, 163, 298, 517 + i * 57),
  line(`system.artillery.${i * 2 + 1}`, `${place} (2)`, 65, 298, 544 + i * 57)
]);

const posts = [["captain", "Capitão"], ["helmsman", "Timoneiro"], ["gunner", "Mestre-Artilheiro"], ["boatswain", "Contramestre"], ["lookout", "Vigia"]]
  .map(([key, label], i) => line(`system.${key}`, label, 492, 597, 549 + i * 27));

const hold = Array.from({length: 20}, (_, i) => {
  const [x1, x2] = i < 10 ? [663, 776] : [812, 925];
  return line(`system.hold.${i}`, `Porão ${i + 1}`, x1, x2, 472 + (i % 10) * 26.5, {size: 15});
});

export const FIELDS = [
  field("name", "Nome", 395, 92, 207, 36, {size: 24}),

  number("system.maneuver", "Manobra", 60, 182, 107, 32, {size: 26}),
  number("pace", "Ritmo", 199, 182, 107, 32, {size: 26}),
  field("system.model", "Modelo", 342, 187, 260, 28, {size: 22}),

  number("system.living", "Tripulação a bordo", 63, 266, 90, 23, {size: 20}),
  number("system.crewMin", "Tripulação mínima", 183, 266, 44, 23, {size: 20}),
  number("system.crewMax", "Tripulação máxima", 243, 266, 42, 23, {size: 20}),
  field("system.size", "Porte", 342, 268, 260, 29, {type: "select", options: "sizes", size: 22}),

  number("system.hull", "Casco atual", 61, 362, 48, 32, {size: 24}),
  number("system.hullMax", "Casco máximo", 121, 362, 46, 32, {size: 24}),
  field("system.damaged", "Avaria", 77, 410, 17, 17, {type: "checkbox"}),
  number("system.ac", "CA", 199, 366, 108, 56, {size: 40}),

  number("system.fame", "Fama", 342, 347, 107, 33, {size: 26}),
  field("system.morale", "Moral", 476, 347, 126, 33, {type: "select", options: "morales", size: 24}),
  field("system.reputation", "Reputação", 342, 436, 260, 29, {size: 22}),

  number("system.mounts", "Montagens", 268, 458, 39, 21),
  ...artillery,

  ...posts,
  line("system.songs.0", "Canções", 421, 597, 684),
  line("system.songs.1", "Canções (2)", 347, 597, 705),
  line("system.songs.2", "Canções (3)", 347, 597, 726),

  ...[119, 152, 185].map((y, i) => line(`system.improvements.${i}`, `Melhoria ${i + 1}`, 666, 1052, y)),
  line("system.specialization", "Especialização", 805, 1052, 224),
  line("system.specialMaterial", "Material Especial", 805, 1052, 257),
  line("system.pirateGoods.0", "Artigos Piratas", 805, 1052, 291),
  line("system.pirateGoods.1", "Artigos Piratas (2)", 648, 1052, 318),

  line("system.gold", "PO", 794, 832, 394, {type: "number", center: true}),
  line("system.silver", "PP", 879, 917, 394, {type: "number", center: true}),
  line("system.copper", "PC", 964, 1002, 394, {type: "number", center: true}),
  number("system.provisions", "Provisões", 722, 410, 46, 21),
  field("autonomy", "Autonomia (dias)", 866, 410, 42, 21, {type: "output", center: true}),
  number("system.materials", "Materiais", 998, 410, 52, 21),
  ...hold,
  field("system.freeCargo", "Carga Livre", 944, 478, 104, 242, {type: "area", size: 15})
];

const percent = value => `${Math.round(value * 100000) / 1000}%`;
export const place = ({x, y, w, h, size}) => [
  `left:${percent((x - PAGE.x) / PAGE.w)}`, `top:${percent((y - PAGE.y) / PAGE.h)}`,
  `width:${percent(w / PAGE.w)}`, `height:${percent(h / PAGE.h)}`,
  `font-size:${Math.round(size / PAGE.w * 100000) / 1000}cqw`
].join(";");
