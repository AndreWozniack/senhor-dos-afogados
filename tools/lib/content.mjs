import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { validateTables } from "./tables.mjs";

// Itens do compêndio shadowdark.gear reaproveitados pelas classes.
export const SYSTEM_GEAR = {
  dagger: "C3mc5OlKPSJNMrng", shortsword: "KQTWQwznjK80gVEU", longsword: "ZPUhNMmwXXrtbCXi",
  staff: "9eTpsuEuzL3Vaxge", sling: "FWgFPQDKkBiTMYhd", leather: "EoTEHXApVDS7rHfw", chainmail: "DeqtKQQzI6HTYvV0"
};

const MOVES = ["none", "close", "doubleClose", "near", "doubleNear", "tripleNear", "far", "special"];
const RANGES = ["close", "near", "doubleNear", "far", "nearLine"];
const ALIGNMENTS = ["lawful", "neutral", "chaotic"];
const SIZES = ["Menor", "Médio", "Grande", "Colossal"];
const ABILITIES = ["for", "des", "con", "int", "sab", "car"];

export async function loadContent(dir) {
  const read = async file => {
    try {
      return JSON.parse(await readFile(join(dir, file), "utf8"));
    } catch (error) {
      if (error.code === "ENOENT") throw new Error(`${file} não existe em ${dir}. Rode "npm run draft" para criar o rascunho.`);
      throw new Error(`${file}: ${error.message}`);
    }
  };
  const [criaturas, itens, classes, tabelas, deuses] = await Promise.all(
    ["criaturas.json", "itens.json", "classes.json", "tabelas.json", "deuses.json"].map(read));
  return {criaturas, itens, classes, tabelas, deuses};
}

export function validateContent({criaturas, itens, classes, tabelas = [], deuses = []}) {
  const errors = validateTables(tabelas);
  const check = (ok, label, field) => ok || errors.push(`${label}: campo "${field}" ausente ou inválido`);
  const texts = (record, label, fields) => fields.forEach(f => check(typeof record[f] === "string" && record[f].trim(), label, f));
  const integers = (record, label, fields) => fields.forEach(f => check(Number.isInteger(record[f]), label, f));
  const unique = (names, group) => names.filter((n, i) => names.indexOf(n) !== i)
    .forEach(n => errors.push(`Nome repetido em ${group}: ${n}`));

  const weapons = itens.armas ?? [];
  const ammo = itens.municao ?? {};
  const gear = itens.equipamentos ?? [];
  unique(criaturas.map(c => c.nome), "criaturas");
  unique([...weapons, ...gear].map(i => i.nome).concat(ammo.nome), "itens");
  unique(classes.map(c => c.nome), "classes");
  unique(deuses.map(d => d.nome), "deuses");
  for (const d of deuses) {
    const label = d.nome ?? "deus sem nome";
    texts(d, label, ["nome", "descricao"]);
    integers(d, label, ["folha"]);
    check(ALIGNMENTS.includes(d.alinhamento), label, "alinhamento");
  }

  const full = new Map(criaturas.filter(c => c.tipo === "npc" && !c.usaFicha).map(c => [c.nome, c]));
  for (const c of criaturas) {
    const label = c.nome ?? "criatura sem nome";
    texts(c, label, ["nome"]);
    integers(c, label, ["folha"]);
    check(["npc", "navio"].includes(c.tipo), label, "tipo");
    if (c.usaFicha && !full.has(c.usaFicha)) {
      errors.push(`${label}: usaFicha aponta para ficha inexistente: ${c.usaFicha}`);
    } else if (c.tipo === "npc") {
      // Vale o resultado da cópia: um campo sobrescrito também é conferido.
      const merged = {...full.get(c.usaFicha), ...c};
      integers(merged, label, ["ca", "pv", "nivel"]);
      check(MOVES.includes(merged.movimento), label, "movimento");
      check(ALIGNMENTS.includes(merged.alinhamento), label, "alinhamento");
      ABILITIES.forEach(a => check(Number.isInteger(merged.atributos?.[a]), label, `atributos.${a}`));
      check(Array.isArray(merged.ataques), label, "ataques");
      for (const attack of merged.ataques ?? []) {
        texts(attack, label, ["nome"]);
        integers(attack, label, ["vezes", "bonus"]);
        check(Array.isArray(attack.alcance) && attack.alcance.every(r => RANGES.includes(r)), label, "alcance");
      }
    } else if (c.tipo === "navio") {
      integers(c, label, ["ca", "casco", "manobra", "ritmo", "crewMin", "crewMax", "carga", "montagens"]);
      check(SIZES.includes(c.porte), label, "porte");
    }
  }

  for (const w of weapons) {
    const label = w.nome ?? "arma sem nome";
    texts(w, label, ["nome"]);
    integers(w, label, ["po", "espacos", "folha"]);
    check(/^d\d+$/.test(w.dano), label, "dano");
    check(RANGES.includes(w.alcance), label, "alcance");
    check([1, 2].includes(w.maos), label, "maos");
  }
  for (const g of gear) {
    texts(g, g.nome ?? "equipamento sem nome", ["nome"]);
    integers(g, g.nome ?? "equipamento sem nome", ["po", "espacos", "folha"]);
  }
  texts(ammo, "munição", ["nome"]);
  integers(ammo, ammo.nome ?? "munição", ["quantidade", "espacos", "po"]);

  const known = new Set(weapons.map(w => "modulo:" + w.nome).concat(Object.keys(SYSTEM_GEAR).map(k => "sistema:" + k)));
  for (const c of classes) {
    const label = c.nome ?? "classe sem nome";
    texts(c, label, ["nome"]);
    integers(c, label, ["folha"]);
    check(/^d\d+$/.test(c.pv), label, "pv");
    for (const field of ["armas", "armaduras", "habilidades", "talentos", "titulos"]) check(Array.isArray(c[field]), label, field);
    for (const ref of [...c.armas ?? [], ...c.armaduras ?? []]) {
      if (!known.has(ref)) errors.push(`${label}: referência inexistente: ${ref}`);
    }
    unique([...(c.habilidades ?? []).map(h => h.nome), ...(c.talentos ?? []).map(t => t.texto)], `talentos de ${label}`);
    let next = 2;
    for (const talent of [...c.talentos ?? []].sort((a, b) => a.de - b.de)) {
      if (talent.de !== next || !(talent.ate >= talent.de)) break;
      next = talent.ate + 1;
    }
    if (next !== 13) errors.push(`${label}: a tabela de talentos precisa cobrir 2 a 12 sem buracos`);
  }
  return errors;
}
