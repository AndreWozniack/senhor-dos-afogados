import { DIRECTIONS, autonomy, effectivePace } from "./navigation.mjs";

export class ShipModel extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    const {StringField, NumberField, BooleanField} = foundry.data.fields;
    const number = (initial = 0, min = 0) => new NumberField({initial, min, integer: true, nullable: false});
    // Com "choices", o Foundry recusa texto vazio a menos que "blank" seja declarado.
    const choice = (initial, choices) => new StringField({initial, choices, nullable: false, blank: choices.includes("")});
    return {
      model: new StringField({initial: "Chalupa"}),
      size: choice("Menor", ["Menor", "Médio", "Grande", "Colossal"]),
      ac: number(12), hull: number(30), hullMax: number(30), maneuver: number(1, -99),
      sailPace: number(8), rowPace: number(), propulsion: choice("vela", ["vela", "remo"]),
      crewMin: number(4, 1), crewMax: number(40, 1), living: number(), operational: number(), sailors: number(),
      cargo: number(10), otherCargo: number(), mounts: number(2), provisions: number(), materials: number(),
      morale: new NumberField({initial: 6, choices: [0, 4, 6, 8], integer: true, nullable: false}),
      damaged: new BooleanField(), sailBonus: number(), latinSail: new BooleanField(),
      destination: new StringField(), wind: choice("Sudoeste", ["", ...DIRECTIONS]),
      heading: choice("", ["", ...DIRECTIONS]), condition: choice("Tempo Limpo", ["Calmaria", "Névoa", "Tempestade", "Correnteza", "Mudança de Vento", "Tempo Limpo"]),
      danger: choice("insegura", ["insegura", "arriscada", "mortal"]),
      anchored: new BooleanField(), safeHaven: new BooleanField(), incursion: new BooleanField(),
      day: number(), encounterCounter: number(), travelled: number(),
      description: new foundry.data.fields.HTMLField()
    };
  }
  get autonomy() { return autonomy(this); }
  get effectivePace() { return effectivePace(this); }
  get cargoUsed() { return Math.ceil(this.provisions / 100) + this.materials + this.otherCargo; }
}
