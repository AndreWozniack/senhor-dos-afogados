// Onde cada campo fica sobre o desenho da ficha de combate (assets/ficha-combate-naval.svg).
// Medidas em pontos, nas coordenadas do PDF preenchível (quadro da Embarcação 1).
import { BOARDING, SIDES } from "./naval-combat.mjs";

// O recorte do desenho: o quadro de uma embarcação.
export const NAVAL_PAGE = {x: 18, y: 62, w: 278, h: 332};

const field = (key, label, x, y, w, h, extra = {}) => ({key, label, x, y, w, h, type: "text", size: 9, ...extra});
const number = (key, label, x, y, w, h, extra = {}) => field(key, label, x, y, w, h, {type: "number", center: true, size: 12, ...extra});
const box = (key, label, x, y, side) => field(key, label, x, y, side, side, {type: "checkbox"});

export const NAVAL_FIELDS = [
  field("name", "Nome", 62.7, 85.7, 115.5, 11.9),
  field("model", "Modelo", 221.4, 85.7, 61.5, 11.9),

  number("ac", "CA", 36.1, 121, 25.8, 12.7),
  number("hull", "Casco atual", 77.8, 121, 27, 12.7),
  number("hullMax", "Casco máximo", 115.9, 121, 27, 12.7),
  number("maneuver", "Manobra", 159.1, 120, 47.6, 13.7),
  number("pace", "Ritmo", 223.4, 120, 53.6, 13.7),
  // Só aparece quando vento, Avaria ou tripulação mudam o Ritmo.
  field("effectivePace", "Ritmo com vento, Avaria e tripulação", 254, 105, 30, 9, {type: "output", center: true, size: 6.5}),

  field("size", "Porte", 34, 160.5, 44, 14.9, {type: "select", options: "sizes", center: true, size: 9.5}),
  number("sailors", "Marujos aptos a combater, sem PJs", 92.1, 160.5, 56.7, 14.9),
  number("operational", "Pessoas aptas a conduzir", 164.7, 160.5, 22.6, 14.9),
  number("crewMin", "Tripulação mínima", 199.2, 160.5, 21.4, 14.9),
  number("initiative", "Iniciativa", 237.7, 160.5, 38.9, 14.9),

  field("morale", "Moral", 63.9, 186.5, 23.8, 11.5, {type: "select", options: "morales", center: true, size: 9.5}),
  box("moraleUsed", "Dado de Moral já usado neste encontro", 93.8, 190, 8),
  box("damaged", "Avaria", 150.5, 190, 8),
  number("gunnerDex", "DES do artilheiro", 267.1, 186.5, 15.9, 11.5, {size: 9.5}),

  ...SIDES.flatMap((side, i) => {
    const y = [236.1, 254, 271.4, 289.3][i];
    return [
      field(`weapon.${i}`, `${side}: arma e quantidade`, 88.1, y, 73, 15.9, {size: 8}),
      field(`damage.${i}`, `${side}: dano`, 162.7, y, 35.3, 15.9, {center: true, size: 9.5}),
      field(`range.${i}`, `${side}: alcance em quadrados`, 199.6, y, 29.8, 15.9, {center: true, size: 9.5}),
      box(`loaded.${i}`, `${side}: carregada`, 253.2, y + 4, 7.9)
    ];
  }),

  ...Object.entries(BOARDING).map(([key, label], i) => box(`boarding.${key}`, label, [34.1, 115.1, 209.1][i], 332.6, 8.3)),
  ...[84.9, 105.6, 125.8, 146, 166.7].map((x, i) => box(`success.${i + 1}`, `Sucesso ${i + 1}`, x, 344.5, 12.3)),
  field("intent", "Intenção e condições especiais", 34.1, 369.5, 246, 11.5)
];
