import test from "node:test";
import assert from "node:assert/strict";
import { advanceDay, autonomy, effectivePace, needsEncounterCheck } from "../scripts/navigation.mjs";

const ship = {
  hull: 30, operational: 16, crewMin: 4, sailors: 12, living: 16, provisions: 200,
  propulsion: "vela", sailPace: 8, rowPace: 0, sailBonus: 0, latinSail: false,
  wind: "Sudoeste", heading: "Sudoeste", condition: "Tempo Limpo",
  damaged: false, anchored: false, safeHaven: false, incursion: true,
  danger: "insegura", encounterCounter: 0, day: 0, travelled: 0, morale: 6
};

test("chalupa, vento favorável e autonomia do exemplo do manuscrito", () => {
  assert.equal(effectivePace(ship), 10);
  assert.equal(autonomy(ship), 12);
  let state = {...ship};
  for (const [distance, danger, roll] of [[10, "insegura", undefined], [10, "arriscada", 7], [4, "arriscada", undefined], [0, "arriscada", 2]]) {
    state = {...state, danger};
    const next = advanceDay(state, roll, distance);
    state = {...state, ...next.update};
  }
  assert.equal(state.provisions, 136);
  assert.equal(state.travelled, 24);
  assert.equal(state.encounterCounter, 0);
  assert.equal(autonomy({...state, provisions: state.provisions + 100}), 14);
});

test("avaria e tripulação reduzida acumulam, arredondando no final", () => {
  assert.equal(effectivePace({...ship, damaged: true, operational: 2}), 2);
  assert.equal(effectivePace({...ship, operational: 1}), 0);
  assert.equal(effectivePace({...ship, hull: 0}), 0);
});

test("vento contrário, velame latino, calmaria e remos", () => {
  assert.equal(effectivePace({...ship, heading: "Nordeste"}), 6);
  assert.equal(effectivePace({...ship, heading: "Nordeste", latinSail: true}), 8);
  assert.equal(effectivePace({...ship, condition: "Calmaria"}), 0);
  assert.equal(effectivePace({...ship, propulsion: "remo", rowPace: 6, condition: "Calmaria"}), 6);
});

test("escassez diária e motim; tripulação somente de PJs", () => {
  const result = advanceDay({...ship, provisions: 1, morale: 4}, undefined, 0);
  assert.equal(result.update.provisions, 0);
  assert.equal(result.update.morale, 0);
  assert.equal(result.mutinyCheck, true);
  assert.equal(advanceDay({...ship, provisions: 0, sailors: 0}, undefined, 0).mutinyCheck, false);
  assert.equal(autonomy({...ship, living: 0}), null);
});

test("contador muda com o perigo, ancoragem e refúgio", () => {
  const state = {...ship, anchored: true, encounterCounter: 1, danger: "arriscada"};
  assert.equal(needsEncounterCheck(state), true);
  assert.equal(advanceDay(state, 1).encounter, "noturno");
  assert.equal(advanceDay(state, 12).update.encounterCounter, 0);
  assert.equal(needsEncounterCheck({...state, safeHaven: true}), false);
  assert.equal(advanceDay({...state, safeHaven: true}).pace, 0);
});

test("impede avanço fora da incursão, rolagem ausente e distância excessiva", () => {
  assert.throws(() => advanceDay({...ship, incursion: false}));
  assert.throws(() => advanceDay({...ship, danger: "mortal"}));
  assert.throws(() => advanceDay(ship, undefined, 11));
});
