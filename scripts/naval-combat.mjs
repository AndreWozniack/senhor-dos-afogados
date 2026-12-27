// Regras do capítulo 4 usadas na ficha de combate. Funções independentes da API do Foundry.
export const SIDES = ["Proa", "Popa", "Bombordo", "Boreste"];
export const BOARDING = {saquear: "Saquear", conquistar: "Conquistar", defender: "Defender"};

const WEAPONS = [
  {match: /\bbalistas?\b/, die: 4, range: 4, reloads: false},
  {match: /\bcanh(ao|oes) leves?\b/, die: 6, range: 6, reloads: true},
  {match: /\bcanh(ao|oes) nava(l|is)\b/, die: 8, range: 8, reloads: true},
  {match: /\bcanh(ao|oes) pesados?\b/, die: 12, range: 10, reloads: true}
];
const plain = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
// Uma bateria tem armas de um tipo só; com dois tipos no texto, não há conta a fazer.
const weaponIn = type => {
  const known = WEAPONS.filter(({match}) => match.test(plain(type)));
  return known.length === 1 ? known[0] : null;
};

// A bateria de um lado. O que foi escrito à mão vale mais que a conta da tabela.
export function battery(ship, side) {
  const [type, ...notes] = (ship.guns[side] ?? "").split("\n");
  const quantity = (ship.gunsQty[side] ?? "").trim();
  const weapon = weaponIn(type);
  const count = quantity === "" ? 1 : /^\d+$/.test(quantity) ? Number(quantity) : 0;
  const written = notes.join(" ").match(/\d*d\d+/i)?.[0] ?? "";
  const auto = {
    damage: weapon ? (count ? `${count}d${weapon.die}` : "") : written,
    range: weapon ? String(weapon.range) : ""
  };
  const armed = !!type.trim() && quantity !== "0";
  const reloads = weapon?.reloads ?? true;
  return {
    weapon: [quantity, type.trim()].filter(Boolean).join(" "),
    damage: ship.gunsDamage[side] || auto.damage,
    range: ship.gunsRange[side] || auto.range,
    loaded: armed && (!reloads || (ship.loaded[side] ?? true)),
    armed, reloads, auto
  };
}

// Traduz a mudança de um campo da ficha de combate para os dados do navio.
export function combatChange(ship, key, value) {
  const [field, index] = key.split(".");
  const replaced = (name, blank, content) => SIDES.map((_, i) => i === Number(index) ? content : ship[name][i] ?? blank);
  switch (field) {
    case "weapon": {
      const [, quantity = "", type] = value.trim().match(/^(?:(\d+)\s*(?:[x×]\s*)?)?(.*)$/);
      const [before, ...notes] = (ship.guns[index] ?? "").split("\n");
      // O dano anotado embaixo do tipo cai quando a arma muda, ou quando a tabela já dá o da nova quantidade.
      const stale = type !== before.trim() || (weaponIn(type) && quantity !== (ship.gunsQty[index] ?? "").trim());
      const text = stale ? type : [before, ...notes].join("\n");
      return {guns: replaced("guns", "", text), gunsQty: replaced("gunsQty", "", quantity)};
    }
    case "damage": return {gunsDamage: replaced("gunsDamage", "", value.trim() === battery(ship, index).auto.damage ? "" : value.trim())};
    case "range": return {gunsRange: replaced("gunsRange", "", value.trim() === battery(ship, index).auto.range ? "" : value.trim())};
    case "loaded": return {loaded: replaced("loaded", true, value)};
    case "boarding": return {boarding: value ? index : ""};
    case "success": return {successes: value ? Number(index) : Number(index) - 1};
    default: return {[field]: value};
  }
}

// O que volta ao início quando outro combate começa. Casco, Avaria e baixas ficam.
export const freshCombat = () => ({
  initiative: null, moraleUsed: false, boarding: "", successes: 0, intent: "", loaded: SIDES.map(() => true)
});
