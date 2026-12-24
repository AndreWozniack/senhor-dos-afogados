import test from "node:test";
import assert from "node:assert/strict";
import { cardinal, headingFromStep, headingFromTurn, turnedBox, isChart, freeHeading, splitByHeading } from "../scripts/ship-turn.mjs";

const ship = (x, y, width, height) => ({x, y, width, height});

test("o rumo segue o passo", () => {
  assert.equal(headingFromStep(100, 0, 0), 90);
  assert.equal(headingFromStep(-100, 0, 0), 270);
  assert.equal(headingFromStep(0, 100, 0), 180);
  assert.equal(headingFromStep(0, -100, 180), 0);
  assert.equal(headingFromStep(500, -100, 0), 90);
  assert.equal(headingFromStep(0, 0, 90), null);
});

test("na diagonal exata mantém o rumo que acompanha o passo", () => {
  assert.equal(headingFromStep(100, -100, 0), 0);
  assert.equal(headingFromStep(100, -100, 90), 90);
  assert.equal(headingFromStep(100, -100, 180), 90);
});

test("cada toque na roda vira 90 graus para o lado pedido", () => {
  assert.equal(headingFromTurn(0, 45), 90);
  assert.equal(headingFromTurn(90, 45), 0);
  assert.equal(headingFromTurn(0, 315), 270);
  assert.equal(headingFromTurn(0, 180), 180);
  assert.equal(headingFromTurn(90, 90), 90);
  assert.equal(cardinal(-90), 270);
});

test("navio de 1x2 virando para leste deita atrás da proa", () => {
  assert.deepEqual(turnedBox(ship(500, 300, 1, 2), 0, 90, 100), ship(400, 300, 2, 1));
});

test("cada rumo põe o casco do lado oposto à proa", () => {
  assert.deepEqual(turnedBox(ship(500, 300, 1, 3), 0, 180, 100), ship(500, 100, 1, 3));
  assert.deepEqual(turnedBox(ship(500, 300, 1, 3), 0, 270, 100), ship(500, 300, 3, 1));
});

test("virar e desvirar volta às mesmas casas", () => {
  const start = ship(500, 300, 1, 3);
  for (const to of [90, 180, 270]) assert.deepEqual(turnedBox(turnedBox(start, 0, to, 100), to, 0, 100), start);
});

test("token que ficou em pé com rumo de lado é endireitado", () => {
  const box = turnedBox(ship(500, 300, 1, 2), 270, 270, 100);
  assert.equal(box.width, 2);
  assert.equal(box.height, 1);
});

test("o caminho é dividido por rumo, com passos relativos a cada trecho", async () => {
  const {splitByHeading, crooked} = await import("../scripts/ship-turn.mjs");
  const at = (x, y) => ({x, y, action: "walk"});
  assert.deepEqual(splitByHeading([at(0, 0), at(100, 0), at(200, 0), at(200, 0), at(200, 300)], 0), [
    {heading: 90, steps: [{dx: 100, dy: 0, action: "walk"}, {dx: 200, dy: 0, action: "walk"}]},
    {heading: 180, steps: [{dx: 0, dy: 300, action: "walk"}]}
  ]);
  assert.deepEqual(splitByHeading([at(5, 5), at(5, 5)], 90), []);
  assert.equal(crooked(1, 2, 90), true);
  assert.equal(crooked(1, 2, 0), false);
  assert.equal(crooked(1, 1, 90), false);
});

test("mapa de navegação é hexagonal ou em km; combate em metros não", () => {
  assert.ok(isChart({isHexagonal: true, units: "m"}));
  assert.ok(isChart({isHexagonal: false, units: "km"}));
  assert.ok(!isChart({isHexagonal: false, units: "m"}));
  assert.ok(!isChart({isHexagonal: false, units: ""}));
  assert.ok(!isChart(undefined));
});

test("no hexagonal o navio aponta para o ângulo exato do passo", () => {
  assert.equal(freeHeading(0, -1), 0);
  assert.equal(freeHeading(1, 0), 90);
  assert.equal(freeHeading(0, 1), 180);
  assert.equal(freeHeading(-1, 0), 270);
  assert.equal(freeHeading(50, -87), 30);
  assert.equal(freeHeading(0, 0), null);
  assert.deepEqual(splitByHeading([{x: 0, y: 0}, {x: 100, y: 0}, {x: 150, y: 87}], 0, freeHeading).map(l => l.heading), [90, 150]);
});
