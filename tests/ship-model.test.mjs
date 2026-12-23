import test from "node:test";
import assert from "node:assert/strict";

// Só o suficiente do Foundry para ler as opções de cada campo do modelo.
class Field { constructor(options = {}) { this.options = options; } }
globalThis.foundry = {
  abstract: {TypeDataModel: class {}},
  data: {fields: {StringField: Field, NumberField: Field, BooleanField: Field, HTMLField: Field}}
};
const {ShipModel} = await import("../scripts/ship-model.mjs");

test("navio novo é válido: campo que começa vazio aceita vazio", () => {
  const rejected = Object.entries(ShipModel.defineSchema())
    .filter(([, {options}]) => options.choices && options.initial === "" && options.blank !== true)
    .map(([name]) => name);
  assert.deepEqual(rejected, []);
});
