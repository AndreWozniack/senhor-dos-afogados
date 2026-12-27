import { DIRECTIONS, autonomy, effectivePace } from "./navigation.mjs";

export class ShipModel extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    const {StringField, NumberField, BooleanField} = foundry.data.fields;
    const number = (initial = 0, min = 0) => new NumberField({initial, min, integer: true, nullable: false});
    // Com "choices", o Foundry recusa texto vazio a menos que "blank" seja declarado.
    const choice = (initial, choices) => new StringField({initial, choices, nullable: false, blank: choices.includes("")});
    const lines = () => new foundry.data.fields.ArrayField(new StringField());
    return {
      // Campos escritos à mão na ficha: não entram em nenhuma conta.
      fame: number(), reputation: new StringField(), captain: new StringField(), helmsman: new StringField(),
      gunner: new StringField(), boatswain: new StringField(), lookout: new StringField(), songs: lines(),
      guns: lines(), gunsQty: lines(), improvements: lines(), specialization: new StringField(), specialMaterial: new StringField(),
      pirateGoods: lines(), gold: number(), silver: number(), copper: number(), hold: lines(), holdQty: lines(), freeCargo: new StringField(),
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
      // Ficha de combate naval (scripts/naval-combat.mjs).
      initiative: new NumberField({initial: null, integer: true, nullable: true}), moraleUsed: new BooleanField(), gunnerDex: number(0, -99),
      gunsDamage: lines(), gunsRange: lines(),
      loaded: new foundry.data.fields.ArrayField(new BooleanField({initial: true}), {initial: () => [true, true, true, true]}),
      boarding: choice("", ["", "saquear", "conquistar", "defender"]),
      successes: new NumberField({initial: 0, min: 0, max: 5, integer: true, nullable: false}), intent: new StringField(),
      description: new foundry.data.fields.HTMLField()
    };
  }

  // Até a 0.3.1 cada bordo tinha duas linhas livres em "artillery" ("6 Canhões Navais", "dano 6d8").
  static migrateData(source, options) {
    if (Array.isArray(source?.artillery)) {
      const sides = [0, 1, 2, 3].map(i => {
        const text = source.artillery.slice(i * 2, i * 2 + 2).filter(Boolean).join("\n");
        const [, quantity = "", type] = text.match(/^(?:(\d+)\s*[x×]?\s+)?(.*)$/s);
        return {quantity, type};
      });
      source.guns ??= sides.map(side => side.type);
      source.gunsQty ??= sides.map(side => side.quantity);
    }
    return super.migrateData(source, options);
  }

  // O Shadowdark rola a iniciativa do rastreador por aqui: navio usa 1d20 + Manobra.
  _modifyRollData(rollData) {
    rollData.initiative = `1d20 ${this.maneuver < 0 ? "-" : "+"} ${Math.abs(this.maneuver)}`;
  }

  get autonomy() { return autonomy(this); }
  get effectivePace() { return effectivePace(this); }
  get cargoUsed() { return Math.ceil(this.provisions / 100) + this.materials + this.otherCargo; }
}
