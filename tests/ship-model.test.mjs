import test from "node:test";
import assert from "node:assert/strict";

// Só o suficiente do Foundry para ler as opções de cada campo do modelo.
class Field { constructor(options = {}) { this.options = options; } }
globalThis.foundry = {
  abstract: {TypeDataModel: class {}},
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
  const {FIELDS, place} = await import("../scripts/ship-layout.mjs");
  const schema = ShipModel.defineSchema();
  const unknown = FIELDS.map(f => f.name).filter(name => name.startsWith("system.") && !(name.split(".")[1] in schema));
  assert.deepEqual(unknown, []);
  assert.equal(new Set(FIELDS.map(f => f.name)).size, FIELDS.length, "campo repetido");
  const outside = FIELDS.filter(f => f.x < 15 || f.y < 11.5 || f.x + f.w > 1094 || f.y + f.h > 774.5).map(f => f.name);
  assert.deepEqual(outside, []);
  assert.match(place(FIELDS[0]), /^left:[\d.]+%;top:[\d.]+%;width:[\d.]+%;height:[\d.]+%;font-size:[\d.]+cqw$/);
});
