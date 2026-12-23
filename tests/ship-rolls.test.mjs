// Dice So Nice só anima rolagens que chegam ao chat; aqui o Foundry é substituído por dublês.
import test from "node:test";
import assert from "node:assert/strict";

const messages = [], totals = [];
globalThis.foundry = {applications: {api: {HandlebarsApplicationMixin: base => base}, sheets: {ActorSheetV2: class {}}},
  utils: {}};
globalThis.Roll = class {
  constructor(formula) { this.formula = formula; }
  async evaluate() { this.total = totals.shift(); return this; }
  async toMessage(data, options) { messages.push({...data, options, rolls: [this]}); }
};
globalThis.ChatMessage = {
  create: async data => messages.push(data), getSpeaker: () => ({}), getWhisperRecipients: () => [{id: "mestre"}]
};
const tableRoll = {formula: "1d20", total: 7};
globalThis.game = {user: {isGM: true}, packs: {get: () => ({getDocuments: async () => ["Encontros Diurnos", "Encontros Noturnos"]
  .map(name => ({name, roll: async () => ({roll: tableRoll, results: [{description: "<p>Algo.</p>"}]})}))})}};
globalThis.ui = {notifications: {error: message => { throw new Error(message); }}};

const {ShipSheet} = await import("../scripts/ship-sheet.mjs");

const sheet = system => ({isEditable: true, render: () => {}, element: {querySelector: () => ({value: "2"})},
  actor: {pack: null, system, update: async () => {}}});
const ship = {incursion: true, day: 0, travelled: 0, encounterCounter: 0, crew: 4, provisions: 40, danger: "mortal",
  sailPace: 8, rowPace: 0, propulsion: "vela", crewMin: 2, crewMax: 8, cargo: 10, hull: 9, hullMax: 9, morale: 0};

test("o dia de viagem leva ao chat a verificação e a rolagem da tabela", async () => {
  messages.length = 0;
  totals.push(2);
  await ShipSheet.day.call(sheet(ship));
  assert.equal(messages.length, 1);
  assert.deepEqual(messages[0].rolls.map(r => [r.formula, r.total]), [["1d12", 2], ["1d20", 7]]);
  assert.deepEqual(messages[0].whisper, ["mestre"]);
});

test("dia sem encontro leva só a verificação", async () => {
  messages.length = 0;
  totals.push(9);
  await ShipSheet.day.call(sheet(ship));
  assert.deepEqual(messages[0].rolls.map(r => r.total), [9]);
});

test("mudança de vento mostra também a rolagem da nova direção", async () => {
  messages.length = 0;
  totals.push(5, 3);
  await ShipSheet.weather.call(sheet(ship));
  assert.deepEqual(messages.map(m => m.rolls[0].total), [5, 3]);
  assert.match(messages[1].flavor, /^Vento — \S+/);
});

test("vento e condição vão só ao Mestre pela opção atual do Foundry 14", async () => {
  messages.length = 0;
  totals.push(2, 1);
  await ShipSheet.wind.call(sheet(ship));
  await ShipSheet.weather.call(sheet(ship));
  assert.deepEqual(messages.map(m => m.options), [{messageMode: "gm"}, {messageMode: "gm"}]);
});
