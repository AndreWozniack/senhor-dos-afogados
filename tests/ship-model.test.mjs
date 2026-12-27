import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// Só o suficiente do Foundry para ler as opções de cada campo do modelo.
class Field { constructor(options = {}) { this.options = options; } }
globalThis.foundry = {
  abstract: {TypeDataModel: class { static migrateData(source) { return source; } }},
  data: {fields: {StringField: Field, NumberField: Field, BooleanField: Field, HTMLField: Field, ArrayField: Field}}
};
const {ShipModel} = await import("../scripts/ship-model.mjs");

test("navio novo é válido: campo que começa vazio aceita vazio", () => {
  const rejected = Object.entries(ShipModel.defineSchema())
    .filter(([, {options}]) => options.choices && options.initial === "" && options.blank !== true)
    .map(([name]) => name);
  assert.deepEqual(rejected, []);
});

test("todo campo desenhado na ficha existe no modelo e cabe na folha", async () => {
  const {FIELDS, PAGE, place} = await import("../scripts/ship-layout.mjs");
  const schema = ShipModel.defineSchema();
  const unknown = FIELDS.map(f => f.name).filter(name => name.startsWith("system.") && !(name.split(".")[1] in schema));
  assert.deepEqual(unknown, []);
  assert.equal(new Set(FIELDS.map(f => f.name)).size, FIELDS.length, "campo repetido");
  const outside = FIELDS.filter(f => f.x < 0 || f.y < 0 || f.x + f.w > PAGE.w || f.y + f.h > PAGE.h).map(f => f.name);
  assert.deepEqual(outside, []);
  assert.match(place(FIELDS[0]), /^left:[\d.]+%;top:[\d.]+%;width:[\d.]+%;height:[\d.]+%;font-size:[\d.]+cqw$/);
});

test("iniciativa do navio é 1d20 + Manobra, e não o número guardado na ficha", () => {
  const formula = maneuver => {
    const data = {initiative: 15};
    ShipModel.prototype._modifyRollData.call({maneuver}, data);
    return data.initiative;
  };
  assert.deepEqual([3, 0, -1].map(formula), ["1d20 + 3", "1d20 + 0", "1d20 - 1"]);
});

test("todo campo da ficha de combate existe no modelo", async () => {
  const {NAVAL_FIELDS} = await import("../scripts/naval-layout.mjs");
  const translated = ["name", "pace", "effectivePace", "weapon", "damage", "range", "success"];
  const schema = ShipModel.defineSchema();
  assert.deepEqual(NAVAL_FIELDS.map(f => f.key.split(".")[0]).filter(key => !(key in schema) && !translated.includes(key)), []);
});

test("nenhum campo da folha se repete na aba Navegação: nome repetido viraria lista ao salvar", async () => {
  const {FIELDS} = await import("../scripts/ship-layout.mjs");
  const template = await readFile(new URL("../templates/ship.hbs", import.meta.url), "utf8");
  const names = [...template.matchAll(/name="(system\.\w+)"/g)].map(match => match[1]);
  assert.ok(names.length > 5);
  assert.deepEqual(names.filter(name => FIELDS.some(f => f.name === name)), []);
});

test("artilharia antiga vira tipo e quantidade, sem apagar o que já foi preenchido", () => {
  const old = ["6 Canhões Navais", "dano 6d8", "", "", "Colubrina", "", "2x Falconete", ""];
  const ship = ShipModel.migrateData({artillery: [...old]});
  assert.deepEqual(ship.guns, ["Canhões Navais\ndano 6d8", "", "Colubrina", "Falconete"]);
  assert.deepEqual(ship.gunsQty, ["6", "", "", "2"]);
  assert.deepEqual(ShipModel.migrateData({artillery: [...old], guns: ["Nova"]}).guns, ["Nova"]);
  assert.equal(ShipModel.migrateData({hull: 3}).guns, undefined);
});

test("texto comprido encolhe até a metade; o curto fica do tamanho normal", async () => {
  const {fit} = await import("../scripts/ship-layout.mjs");
  const name = {type: "text", w: 116, size: 13};
  assert.equal(fit(name, "Escuna"), 13);
  assert.ok(fit(name, "A Garoupa Negra da Baía") < 13);
  assert.equal(fit(name, "x".repeat(200)), 6.5);
  assert.ok(fit({type: "number", w: 20.6, size: 8.5}, 1250) < 8.5);
  assert.equal(fit({...name, type: "area"}, "x".repeat(200)), 13);
});
