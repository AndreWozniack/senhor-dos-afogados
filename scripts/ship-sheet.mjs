import { advanceDay, DIRECTIONS, needsEncounterCheck, validateShip } from "./navigation.mjs";
import { FIELDS, fit, place } from "./ship-layout.mjs";

const ID = "senhor-dos-afogados";
const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2 } = foundry.applications.sheets;

export class ShipSheet extends HandlebarsApplicationMixin(ActorSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["sda-ship"],
    position: {width: 1000, height: 830},
    window: {resizable: true},
    actions: {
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
    {id: "navegacao", label: "Navegação"}
  ]}};
  static PARTS = {body: {template: `modules/${ID}/templates/ship.hbs`, scrollable: [""]}};

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const model = this.actor.system;
    const ship = {...model.toObject(), autonomy: model.autonomy, effectivePace: model.effectivePace, cargoUsed: model.cargoUsed};
    const rowing = model.propulsion === "remo";
    const selects = {
      sizes: ["Menor", "Médio", "Grande", "Colossal"].map(value => [value, value]),
      morales: [[0, "—"], [4, "d4"], [6, "d6"], [8, "d8"]]
    };
    const paper = FIELDS.map(field => {
      // O quadro "Ritmo" mostra o da propulsão em uso; o outro fica na aba Navegação.
      const name = field.name === "pace" ? `system.${rowing ? "rowPace" : "sailPace"}` : field.name;
      const value = name === "autonomy" ? model.autonomy ?? "—"
        : name === "name" ? this.actor.name : foundry.utils.getProperty(ship, name.slice("system.".length));
      return {...field, name, value: value ?? "", style: place({...field, size: fit(field, value)}), [field.type]: true,
        choices: selects[field.options]?.map(([key, label]) => ({key, label, selected: key === value}))};
    });
    return {...context, ship, paper, rowing, tabs: this._prepareTabs("primary"), editable: this.isEditable, canNavigate: this.isEditable && game.user.isGM && !this.actor.pack, propulsionOptions: {vela: "Vela", remo: "Remo"}, directions: ["", ...DIRECTIONS].map(value => ({value, label: value || "Sem direção predominante"})),
      dangers: {insegura: "Inseguras", arriscada: "Arriscadas", mortal: "Mortais"},
      weather: ["Calmaria", "Névoa", "Tempestade", "Correnteza", "Mudança de Vento", "Tempo Limpo"].map(value => ({value, label: value})),
      autonomyText: this.actor.system.autonomy ?? "—"};
  }

  // Campos sem nome (hexágonos do dia) não são dados da ficha: não salvam nem redesenham.
  _onChangeForm(formConfig, event) {
    if (event.target.name) super._onChangeForm(formConfig, event);
  }

  _processFormData(event, form, formData) {
    const data = super._processFormData(event, form, formData);
    const merged = foundry.utils.mergeObject(this.actor.system.toObject(), data.system ?? {}, {inplace: false});
    validateShip(merged);
    return data;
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
