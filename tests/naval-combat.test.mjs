import test from "node:test";
import assert from "node:assert/strict";
import { battery, combatChange, freshCombat } from "../scripts/naval-combat.mjs";
import { NAVAL_FIELDS, NAVAL_PAGE } from "../scripts/naval-layout.mjs";
import { FIELDS, PAGE, place } from "../scripts/ship-layout.mjs";

const ship = (values = {}) => ({guns: [], gunsQty: [], gunsDamage: [], gunsRange: [], loaded: [], successes: 0, ...values});
const one = (type, quantity) => battery(ship({guns: [type], gunsQty: [quantity]}), 0);

test("dano e alcance da bateria seguem a tabela de Armas Navais", () => {
  const read = (...gun) => { const {damage, range} = one(...gun); return [damage, range]; };
  assert.deepEqual(read("Canhões Navais", "4"), ["4d8", "8"]);
  assert.deepEqual(read("canhao naval", ""), ["1d8", "8"]);
  assert.deepEqual(read("Canhões Leves", "2"), ["2d6", "6"]);
  assert.deepEqual(read("Canhão Pesado", "2"), ["2d12", "10"]);
  assert.deepEqual(read("Balistas", "3"), ["3d4", "4"]);
});

test("a quantidade vale mais que o dano anotado; arma desconhecida usa a anotação", () => {
  assert.equal(one("Canhões Navais\ndano 6d8", "4").damage, "4d8");
  assert.equal(one("Colubrina\ndano 2d10", "2").damage, "2d10");
  assert.deepEqual([one("Colubrina", "2").damage, one("Colubrina", "2").range], ["", ""]);
  assert.equal(one("Canhão Naval e Balista", "2").damage, "");
});

test("carregada: lado vazio não, balista sempre, canhão conforme marcado", () => {
  assert.equal(one("", "").loaded, false);
  assert.equal(battery(ship({guns: ["Balista"], loaded: [false]}), 0).loaded, true);
  assert.equal(battery(ship({guns: ["Canhão Naval"], loaded: [false]}), 0).loaded, false);
  assert.equal(one("Canhão Naval", "1").loaded, true);
});

test("arma e quantidade se separam, sem mexer nos outros lados", () => {
  const before = ship({guns: ["Balista", "Canhões Navais\ndano 3d8"], gunsQty: ["1", "3"]});
  assert.deepEqual(combatChange(before, "weapon.1", "2 Canhões Navais"),
    {guns: ["Balista", "Canhões Navais", "", ""], gunsQty: ["1", "2", "", ""]});
  assert.equal(combatChange(before, "weapon.1", "3 Canhões Navais").guns[1], "Canhões Navais\ndano 3d8");
  assert.equal(combatChange(ship({guns: ["Colubrina\ndano 2d10"], gunsQty: ["1"]}), "weapon.0", "2 Colubrina").guns[0], "Colubrina\ndano 2d10");
  assert.deepEqual(combatChange(before, "weapon.1", "4x Canhões Leves"),
    {guns: ["Balista", "Canhões Leves", "", ""], gunsQty: ["1", "4", "", ""]});
  assert.deepEqual(combatChange(before, "weapon.0", ""), {guns: ["", "Canhões Navais\ndano 3d8", "", ""], gunsQty: ["", "3", "", ""]});
});

test("dano escrito à mão prevalece; igual à conta ou vazio, volta a ser automático", () => {
  const armed = ship({guns: ["Canhões Navais"], gunsQty: ["4"]});
  const change = combatChange(armed, "damage.0", "5d8+2");
  assert.equal(battery({...armed, ...change}, 0).damage, "5d8+2");
  assert.equal(combatChange(armed, "damage.0", "4d8").gunsDamage[0], "");
  assert.equal(combatChange(armed, "range.0", " ").gunsRange[0], "");
});

test("abordagem tem um objetivo só e os sucessos enchem em ordem", () => {
  assert.deepEqual(combatChange(ship(), "boarding.saquear", true), {boarding: "saquear"});
  assert.deepEqual(combatChange(ship(), "boarding.saquear", false), {boarding: ""});
  assert.deepEqual(combatChange(ship(), "success.3", true), {successes: 3});
  assert.deepEqual(combatChange(ship({successes: 3}), "success.3", false), {successes: 2});
  assert.deepEqual(combatChange(ship(), "loaded.2", false), {loaded: [true, true, false, true]});
});

test("novo combate não mexe em Casco, Avaria nem tripulação", () => {
  assert.deepEqual(Object.keys(freshCombat()).sort(), ["boarding", "initiative", "intent", "loaded", "moraleUsed", "successes"]);
});

test("os campos cabem no quadro e nenhum se repete", () => {
  const {x, y, w, h} = NAVAL_PAGE;
  assert.deepEqual(NAVAL_FIELDS.filter(f => f.x < x || f.y < y || f.x + f.w > x + w || f.y + f.h > y + h), []);
  assert.equal(new Set(NAVAL_FIELDS.map(f => f.key)).size, NAVAL_FIELDS.length);
  assert.match(place({x, y, w, h, size: 1}, NAVAL_PAGE), /^left:0%;top:0%;width:100%;height:100%/);
  assert.equal(place(FIELDS[0]), place(FIELDS[0], PAGE));
});
