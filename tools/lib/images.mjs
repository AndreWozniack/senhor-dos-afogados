// Retrato e token de cada ficha: assets/tokens/<nome>.webp para criaturas, assets/topo/<modelo>.svg para navios.
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
export const slug = s => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const asset = path => existsSync(resolve(root, path)) ? "modules/senhor-dos-afogados/" + path : null;

// Casas ocupadas no mapa pelas criaturas maiores que um homem.
const SPACES = {"Ave Gigante": 2, "Cachalote": 3, "Serpente Marinha": 3, "Tartaruga Colossal": 4, "Kraken": 4};

export function creatureImage(name) {
  const src = asset(`assets/tokens/${slug(name)}.webp`) ?? "icons/svg/mystery-man.svg";
  const size = SPACES[name] ?? 1;
  return {img: src, token: {texture: {src}, width: size, height: size}};
}

// Navios com nome próprio usam o desenho do modelo descrito no livro.
const MODELS = {
  "A Sumaca": "Sumaca", "A Garoupa": "Bergantim", "Velas Sem Vento": "Nau de Guerra",
  "O Carrasco": "Fragata da Coroa", "Nau do Senhor": "Navio de Linha", "A Vigília": "Corveta"
};
// Comprimento em casas, igual à proporção do desenho. No mapa hexagonal o módulo reduz todos a uma casa.
const LENGTHS = {
  "Filibote": 2, "Galé": 2, "Corveta": 2, "Fragata Leve": 2,
  "Galeão Mercante": 3, "Fragata da Coroa": 3, "Nau de Guerra": 3, "Navio de Linha": 3
};

export function shipImage(name) {
  const model = MODELS[name] ?? name;
  const src = asset(`assets/topo/${slug(model)}.svg`) ?? "icons/svg/anchor.svg";
  return {img: src, token: {texture: {src}, width: 1, height: LENGTHS[model] ?? 1, lockRotation: false}};
}
