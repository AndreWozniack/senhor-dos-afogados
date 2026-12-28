// Onde cada campo fica sobre o desenho da ficha (assets/ficha-embarcacao.svg).
// Medidas em pontos, no sistema do PDF original (A5 deitado).
export const PAGE = {w: 595.276, h: 419.528};

const field = (name, label, x, y, w, h, extra = {}) => ({name, label, x, y, w, h, type: "text", size: 9.4, ...extra});
const number = (name, label, x, y, w, h, extra = {}) => field(name, label, x, y, w, h, {type: "number", center: true, ...extra});
// Linha de escrever: o campo assenta sobre o traço que vai de x1 a x2, na altura y.
const line = (name, label, x1, x2, y, extra) => field(name, label, x1, y - 11.5, x2 - x1, 11.5, extra);
const count = (name, label, x1, x2, y) => line(name, label, x1, x2, y, {type: "number", center: true, size: 8.5});

// O tipo pode ocupar duas linhas: a primeira assenta no traço, a segunda fica logo abaixo.
const artillery = ["Proa", "Popa", "Bombordo", "Boreste"].flatMap((place, i) => {
  const y = [269.2, 304.9, 340.9, 376.6][i];
  return [
    field(`system.guns.${i}`, `Artilharia: ${place}`, 76, y - 9.7, 65, 20, {type: "area", size: 7, leading: 10}),
    field(`system.gunsQty.${i}`, `Quantidade: ${place}`, 142.6, y - 14.1, 19, 17, {center: true, size: 11})
  ];
});

const posts = [["captain", "Capitão"], ["helmsman", "Timoneiro"], ["gunner", "Mestre-Artilheiro"], ["boatswain", "Contramestre"], ["lookout", "Vigia"]]
  .map(([key, label], i) => line(`system.${key}`, label, 263.9, 321.7, [268.3, 282.5, 296.8, 310.8, 325.1][i], {size: 8.5}));

const HOLD_LINES = [258.4, 272.7, 286.9, 301, 315.2, 329.9, 344.1, 358.4, 372.4, 386.7];
const hold = [[348.5, 400.6, 404.9, 419.2], [430.3, 482.3, 486.6, 501]].flatMap(([x1, x2, q1, q2], column) =>
  HOLD_LINES.flatMap((y, row) => {
    const i = column * HOLD_LINES.length + row;
    return [
      line(`system.hold.${i}`, `Porão ${i + 1}`, x1, x2, y, {size: 8.3}),
      line(`system.holdQty.${i}`, `Porão ${i + 1}: quantidade`, q1, q2, y, {size: 8, center: true})
    ];
  }));

export const FIELDS = [
  // Nas caixas, o valor fica centrado na área livre: abaixo do título ou ao lado dele.
  field("name", "Nome", 210, 41, 115.5, 25, {size: 20, center: true}),
  field("system.model", "Modelo", 70, 76, 157, 25, {size: 18, center: true}),
  field("system.size", "Porte", 272, 80, 54, 23, {type: "select", options: "sizes", size: 13, center: true}),

  number("system.ac", "CA", 26, 128, 51, 36, {size: 30}),
  number("system.hull", "Casco atual", 89, 125, 32, 19, {size: 16}),
  number("system.hullMax", "Casco máximo", 127.5, 125, 32, 19, {size: 16}),
  field("system.damaged", "Avaria", 102.8, 152, 8.7, 8.6, {type: "checkbox"}),

  number("system.living", "Tripulação a bordo", 184.1, 125, 50.3, 15.5, {size: 13}),
  number("system.crewMin", "Tripulação mínima", 249.8, 125, 23.9, 15.5, {size: 13}),
  number("system.crewMax", "Tripulação máxima", 283.3, 125, 24, 15.5, {size: 13}),

  number("system.maneuver", "Manobra", 25, 182, 65, 22, {size: 19}),
  number("pace", "Ritmo", 99, 182, 65, 22, {size: 19}),
  field("system.morale", "Moral", 180, 166, 67, 22, {type: "select", options: "morales", center: true, size: 19}),
  number("system.fame", "Fama", 259, 166, 67, 22, {size: 19}),
  field("system.reputation", "Reputação", 181, 207, 144, 20, {size: 16, center: true}),

  count("system.mounts", "Montagens", 141.8, 162.5, 224.6),
  ...artillery,

  ...posts,
  ...[365.6, 377.9, 390.3].map((y, i) => line(`system.songs.${i}`, `Canção ${i + 1}`, 184.1, 321.7, y)),

  ...[53.7, 68.1, 82.5].map((y, i) => line(`system.improvements.${i}`, `Melhoria ${i + 1}`, 359.6, 571.5, y)),
  line("system.specialization", "Especialização", 435.8, 571.5, 98.3),
  line("system.specialMaterial", "Material Especial", 435.8, 571.5, 113.2),
  ...[150.3, 163.5, 176.7].map((y, i) => line(`system.pirateGoods.${i}`, `Artigo Pirata ${i + 1}`, 359.6, 571.5, y)),

  count("system.cargo", "Capacidade de carga", 417.6, 438.2, 210.2),
  count("system.gold", "PO", 463.1, 483.7, 210.2),
  count("system.silver", "PP", 506, 526.6, 210.2),
  count("system.copper", "PC", 548.7, 569.3, 210.2),
  count("system.provisions", "Provisões", 390.7, 415.4, 230.4),
  line("autonomy", "Autonomia (dias)", 469.6, 494.3, 230.4, {type: "output", center: true, size: 8.5}),
  count("system.materials", "Materiais", 542.5, 570.5, 230.4),
  ...hold,
  // Nove traços, a cada 14,6 pontos.
  field("system.freeCargo", "Carga Livre", 514.4, 256.8, 52.7, 131.3, {type: "area", size: 8.3, leading: 14.59})
];

const percent = value => `${Math.round(value * 100000) / 1000}%`;
const scaled = (value, page) => `${Math.round(value / page.w * 100000) / 1000}cqw`;
// Texto mais comprido que o campo encolhe até a metade antes de ser cortado (letra média: 0,58 do corpo).
export const fit = ({type, w, size}, value) => ["text", "number"].includes(type) && value
  ? Math.min(size, Math.max(size / 2, (w - 4) / (String(value).length * 0.58))) : size;
export const place = ({x, y, w, h, size, leading}, page = PAGE) => [
  `left:${percent((x - (page.x ?? 0)) / page.w)}`, `top:${percent((y - (page.y ?? 0)) / page.h)}`,
  `width:${percent(w / page.w)}`, `height:${percent(h / page.h)}`,
  `font-size:${scaled(size, page)}`, ...(leading ? [`line-height:${scaled(leading, page)}`] : [])
].join(";");

const SELECTS = {
  sizes: ["Menor", "Médio", "Grande", "Colossal"].map(value => [value, value]),
  morales: [[0, "—"], [4, "d4"], [6, "d6"], [8, "d8"]]
};
// O campo pronto para templates/field.hbs.
export const present = (field, value, page) => ({...field, value: value ?? "", style: place({...field, size: fit(field, value)}, page), [field.type]: true,
  choices: SELECTS[field.options]?.map(([key, label]) => ({key, label, selected: key === value}))});
