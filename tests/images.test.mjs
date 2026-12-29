import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { creatureImage, shipImage } from "../tools/lib/images.mjs";
import { toDocuments } from "../tools/lib/documents.mjs";
import { fixture } from "./fixtures.mjs";

const root = resolve(import.meta.dirname, "..");
const local = src => join(root, src.replace("modules/senhor-dos-afogados/", ""));

test("criatura com arte usa o token do módulo no retrato e no mapa", () => {
  const {img, token} = creatureImage("Capitão Pirata");
  assert.equal(img, "modules/senhor-dos-afogados/assets/tokens/capitao-pirata.webp");
  assert.equal(token.texture.src, img);
  assert.ok(existsSync(local(img)));
  assert.deepEqual([token.width, token.height], [1, 1]);
  assert.deepEqual([creatureImage("Kraken").token.width, creatureImage("Kraken").token.height], [4, 4]);
});

test("sem arte, a ficha mantém o ícone do Foundry", () => {
  assert.equal(creatureImage("Bicho Inventado").img, "icons/svg/mystery-man.svg");
  assert.equal(shipImage("Navio Inventado").img, "icons/svg/anchor.svg");
});

test("navio ocupa as casas do próprio desenho", () => {
  const names = ["Escaler", "Piragua", "Sumaca", "Tartana", "Chalupa", "Escuna", "Bergantim", "Filibote", "Galeão Mercante", "Galé",
    "Corveta", "Fragata Leve", "Fragata da Coroa", "Nau de Guerra", "Navio de Linha",
    "A Sumaca", "A Garoupa", "Velas Sem Vento", "O Carrasco", "Nau do Senhor", "A Vigília"];
  for (const name of names) {
    const {img, token} = shipImage(name);
    assert.match(img, /assets\/topo\//, name);
    const [, w, h] = /<svg[^>]*width="(\d+)" height="(\d+)"/.exec(readFileSync(local(img), "utf8"));
    assert.equal(token.height / token.width, h / w, name);
  }
  assert.match(shipImage("O Carrasco").img, /fragata-da-coroa/);
});

test("as fichas geradas levam retrato, token e as opções de antes", () => {
  const {criaturas: [creature, , ship]} = toDocuments(fixture());
  assert.equal(creature.prototypeToken.texture.src, creature.img);
  assert.equal(creature.prototypeToken.actorLink, false);
  assert.equal(ship.prototypeToken.texture.src, ship.img);
  assert.equal(ship.prototypeToken.actorLink, true);
});

test("todo token genérico de NPC tem nome padronizado e origem registrada", () => {
  const folder = join(root, "assets/tokens/npcs");
  const credits = readFileSync(join(folder, "creditos.txt"), "utf8");
  const tokens = readdirSync(folder).filter(n => n.endsWith(".webp"));
  for (const race of ["human[oa]", "elf[oa]", "ana(?:o)?", "halfling", "goblin", "meio-orc"]) {
    assert.ok(tokens.some(n => new RegExp(`^${race}-guarda\\.webp$`).test(n)), race);
  }
  for (const name of tokens) {
    assert.match(name, /^(human[oa]|elf[oa]|anao?|halfling|goblin|meio-orc)-[a-z-]+\.webp$/);
    assert.ok(credits.includes(`  ${name}  <-`), name);
  }
});
