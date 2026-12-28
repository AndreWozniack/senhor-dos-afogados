import { advanceDay, DIRECTIONS, needsEncounterCheck, validateShip } from "./navigation.mjs";
import { FIELDS, present } from "./ship-layout.mjs";
import { battery, combatChange, freshCombat } from "./naval-combat.mjs";
import { NAVAL_FIELDS, NAVAL_PAGE } from "./naval-layout.mjs";

const ID = "senhor-dos-afogados";
const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2 } = foundry.applications.sheets;

export class ShipSheet extends HandlebarsApplicationMixin(ActorSheetV2) {
  static DEFAULT_OPTIONS = {
    // As classes do Shadowdark trazem o estilo da faixa, das abas e dos quadros.
    classes: ["sda-ship", "shadowdark", "sheet", "themed", "theme-light"],
    position: {width: 960, height: 900},
    window: {resizable: true},
    actions: {
      newCombat: ShipSheet.newCombat,
      start: ShipSheet.start,
      finish: ShipSheet.finish,
      day: ShipSheet.day,
      wind: ShipSheet.wind,
      weather: ShipSheet.weather
    },
    form: {submitOnChange: true, closeOnSubmit: false}
  };
  static TABS = {primary: {initial: "ficha", tabs: [
    {id: "ficha", label: "Ficha"},
    {id: "combate", label: "Combate"},
    {id: "navegacao", label: "Navegação"}
  ]}};
  static PARTS = {body: {template: `modules/${ID}/templates/ship.hbs`, templates: [`modules/${ID}/templates/field.hbs`], scrollable: [".sda-content"]}};

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const model = this.actor.system;
    const ship = {...model.toObject(), autonomy: model.autonomy, effectivePace: model.effectivePace, cargoUsed: model.cargoUsed};
    const rowing = model.propulsion === "remo";
    const paper = FIELDS.map(field => {
      // O quadro "Ritmo" mostra o da propulsão em uso; o outro fica na aba Navegação.
      const name = field.name === "pace" ? `system.${rowing ? "rowPace" : "sailPace"}` : field.name;
      const value = name === "autonomy" ? model.autonomy ?? "—"
        : name === "name" ? this.actor.name : foundry.utils.getProperty(ship, name.slice("system.".length));
      return present({...field, name}, value);
    });
    return {...context, img: this.actor.img, shipName: this.actor.name, ship, paper, naval: this.#navalFields(model, rowing), rowing, tabs: this._prepareTabs("primary"), editable: this.isEditable, canNavigate: this.isEditable && game.user.isGM && !this.actor.pack, propulsionOptions: {vela: "Vela", remo: "Remo"}, directions: ["", ...DIRECTIONS].map(value => ({value, label: value || "Sem direção predominante"})),
      dangers: {insegura: "Inseguras", arriscada: "Arriscadas", mortal: "Mortais"},
      weather: ["Calmaria", "Névoa", "Tempestade", "Correnteza", "Mudança de Vento", "Tempo Limpo"].map(value => ({value, label: value})),
      autonomyText: this.actor.system.autonomy ?? "—"};
  }

  // A ficha de combate mostra os mesmos dados da ficha do navio, mais os que só valem na luta.
  #navalFields(ship, rowing) {
    const sides = [0, 1, 2, 3].map(side => battery(ship, side));
    const special = {
      name: () => this.actor.name,
      pace: () => rowing ? ship.rowPace : ship.sailPace,
      // Sem gente apta anotada, a conta daria sempre zero.
      effectivePace: () => ship.operational && ship.effectivePace !== special.pace() ? `real ${ship.effectivePace}` : "",
      weapon: side => sides[side].weapon,
      damage: side => sides[side].damage,
      range: side => sides[side].range,
      loaded: side => sides[side].loaded,
      boarding: goal => ship.boarding === goal,
      success: count => ship.successes >= count
    };
    return NAVAL_FIELDS.map(field => {
      const [name, index] = field.key.split(".");
      const side = name === "loaded" ? sides[index] : null;
      return present({...field, id: `${this.id}-${field.key.replace(".", "-")}`,
        disabled: side && (!side.armed || !side.reloads),
        label: side?.armed && !side.reloads ? `${field.label} (balista dispensa recarga)` : field.label
      }, special[name] ? special[name](index) : ship[name], NAVAL_PAGE);
    });
  }

  async #changeCombat({dataset: {combat: key}, type, checked, value}) {
    const ship = this.actor.system;
    let content = type === "checkbox" ? checked : value;
    if (type === "number") content = value === "" ? (key === "initiative" ? null : 0) : Number(value);
    if (key === "morale") content = Number(value);
    try {
      if (key === "name") {
        if (value.trim()) await this.actor.update({name: value.trim()});
      } else {
        const change = key === "pace" ? {[ship.propulsion === "remo" ? "rowPace" : "sailPace"]: content} : combatChange(ship, key, content);
        validateShip({...ship.toObject(), ...change});
        await this.actor.update({system: change});
      }
    } catch (error) {
      ui.notifications.error(error.message);
    }
    // Também quando nada mudou: o campo volta ao valor guardado.
    this.render();
  }

  // Campos sem nome (hexágonos do dia) não são dados da ficha: não salvam nem redesenham.
  _onChangeForm(formConfig, event) {
    if (event.target.dataset.combat) this.#changeCombat(event.target);
    else if (event.target.name) super._onChangeForm(formConfig, event);
  }

  _processFormData(event, form, formData) {
    const data = super._processFormData(event, form, formData);
    const merged = foundry.utils.mergeObject(this.actor.system.toObject(), data.system ?? {}, {inplace: false});
    validateShip(merged);
    return data;
  }

  static async newCombat() {
    if (this.isEditable) await this.actor.update({system: freshCombat()});
  }

  static async start() {
    if (!this.isEditable || !game.user.isGM || this.actor.pack || this.actor.system.incursion) return;
    await this.actor.update({"system.incursion": true, "system.day": 0, "system.travelled": 0, "system.encounterCounter": 0});
    this.render();
  }
  static async finish() {
    if (!this.isEditable || !game.user.isGM || this.actor.pack) return;
    await this.actor.update({"system.incursion": false});
    this.render();
  }

  static async wind() {
    if (!this.isEditable || !game.user.isGM || this.actor.pack) return;
    const roll = await new Roll("1d6").evaluate();
    const wind = DIRECTIONS[roll.total - 1];
    await this.actor.update({"system.wind": wind});
    await roll.toMessage({flavor: "Vento — " + wind}, {messageMode: "gm"});
    this.render();
  }

  static async weather() {
    if (!this.isEditable || !game.user.isGM || this.actor.pack) return;
    const conditions = ["Calmaria", "Névoa", "Tempestade", "Correnteza", "Mudança de Vento", "Tempo Limpo"];
    const roll = await new Roll("1d6").evaluate();
    const condition = conditions[roll.total - 1];
    const update = {"system.condition": condition};
    const windRoll = condition === "Mudança de Vento" ? await new Roll("1d6").evaluate() : null;
    if (windRoll) update["system.wind"] = DIRECTIONS[windRoll.total - 1];
    await this.actor.update(update);
    await roll.toMessage({flavor: condition + " — consulte as condições marítimas e resolva efeitos imediatos.",}, {messageMode: "gm"});
    if (windRoll) await windRoll.toMessage({flavor: "Vento — " + update["system.wind"]}, {messageMode: "gm"});
    this.render();
  }

  static async day() {
    if (!this.isEditable || !game.user.isGM || this.actor.pack || this.advancing) return;
    this.advancing = true;
    try {
      const ship = this.actor.system;
      validateShip(ship);
      const roll = needsEncounterCheck(ship) ? await new Roll("1d12").evaluate() : null;
      const distance = Number(this.element.querySelector("[data-day-distance]").value);
      const result = advanceDay(ship, roll?.total, distance);
      const encounterTable = result.encounter ? await game.packs.get(ID + ".tabelas").getDocuments() : [];
      const table = encounterTable.find(t => t.name === (result.encounter === "diurno" ? "Encontros Diurnos" : "Encontros Noturnos"));
      const draw = table ? await table.roll() : null;
      await this.actor.update(Object.fromEntries(Object.entries(result.update).map(([key, value]) => ["system." + key, value])));
      const message = [
        "Dia " + result.update.day + " — " + result.pace + " hexágonos (" + result.pace * 10 + " km)",
        "Provisões consumidas: " + result.consumed + "; restantes: " + result.update.provisions,
        roll ? "Verificação de encontro: " + roll.total + " — " + (result.encounter ?? "nenhum encontro") : "",
        result.shortage ? "Escassez: aplique fome e sede aos personagens." : "",
        result.mutinyCheck ? "Capitão: teste CAR CD 15 para evitar motim." : "",
        ...(draw?.results ?? []).map(r => r.description)
      ].filter(Boolean);
      await ChatMessage.create({speaker: ChatMessage.getSpeaker({actor: this.actor}),
        whisper: ChatMessage.getWhisperRecipients("GM").map(u => u.id),
        rolls: [roll, draw?.roll].filter(Boolean),
        content: message.map(line => "<p>" + line + "</p>").join("")});
      this.render();
    } catch (error) {
      ui.notifications.error(error.message);
    } finally {
      this.advancing = false;
    }
  }
}
