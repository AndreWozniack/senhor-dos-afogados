import { ShipModel } from "./ship-model.mjs";
import { ShipSheet } from "./ship-sheet.mjs";
import { advanceDay, effectivePace, autonomy, needsEncounterCheck } from "./navigation.mjs";

const ID = "senhor-dos-afogados";
const TYPE = ID + ".embarcacao";

Hooks.once("init", () => {
  CONFIG.Actor.dataModels[TYPE] = ShipModel;
  foundry.documents.collections.Actors.registerSheet(ID, ShipSheet, {
    types: [TYPE], makeDefault: true, label: "Ficha de embarcação"
  });
  game.modules.get(ID).api = {advanceDay, effectivePace, autonomy, needsEncounterCheck};
});
