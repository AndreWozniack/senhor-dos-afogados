// Tabelas de rolagem: leitura no PDF, validação, documentos do Foundry e conferência.
import { isDeepStrictEqual } from "node:util";
import { id } from "./ids.mjs";

const DIE = /^(1d\d+|d\d+)$/;
const RANGE = /^(\d+)(?:[-–](\d+))?$/;
const DICE = [4, 6, 8, 10, 12, 20, 100];
const SAME_LINE = 4;
const LINE_GAP = 13;    // acima disso o texto já não pertence à linha da tabela
const WORD_GAP = 6;     // palavras de um mesmo cabeçalho ficam mais juntas que isso

// Hífen no fim da linha é da própria palavra.
const glue = (before, after) => before + (/\p{L}-$/u.test(before) ? "" : " ") + after;

function columnLines(words, start) {
  const lines = [];
  for (const word of [...words].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const line = lines.at(-1);
    if (line && word.y - line.y <= SAME_LINE) line.words.push(word);
    else lines.push({y: word.y, words: [word]});
  }
  let previous = start;
  const texts = [];
  for (const line of lines) {
    if (line.y - previous > LINE_GAP) break;
    previous = line.y;
    texts.push(line.words.sort((a, b) => a.x - b.x).map(w => w.text).join(" "));
  }
  return texts.reduce((all, text) => all ? glue(all, text) : text, "");
}

// "found" guarda as tabelas já lidas: a numeração pode continuar em outra metade.
function readTable(die, half, found, folha) {
  const header = half.filter(w => w.x > die.x && Math.abs(w.y - die.y) <= SAME_LINE).sort((a, b) => a.x - b.x);
  const columns = [];
  for (const word of header) {
    const column = columns.at(-1);
    if (column && word.x - column.x1 < WORD_GAP) Object.assign(column, {text: column.text + " " + word.text, x1: word.x1});
    else columns.push({...word});
  }
  if (!columns.length) return null;

  const numbers = half.filter(w => w.y > die.y && Math.abs(w.x - die.x) <= 8 && RANGE.test(w.text)).sort((a, b) => a.y - b.y);
  const colunas = columns.map(c => c.text);
  // Só é continuação na mesma folha e quando não há um "1" que comece outra tabela.
  const starts = numbers.map(n => Number(RANGE.exec(n.text)[1]));
  const before = starts.includes(1) ? undefined : found.find(t => t.folha === folha &&
    isDeepStrictEqual(t.colunas, colunas) && starts.includes(maximum(t) + 1));
  const rows = [];
  for (const word of numbers) {
    const [, de, ate = de] = RANGE.exec(word.text);
    if (Number(de) !== (rows.at(-1)?.ate ?? (before ? maximum(before) : 0)) + 1) continue;
    rows.push({de: Number(de), ate: Number(ate), y: word.y});
  }
  if (!rows.length || rows[0].y - die.y > 40) return null;

  const limits = columns.map(c => c.x - 8);
  return {
    colunas, before,
    linhas: rows.map(({de, ate, y}, i) => {
      const next = rows[i + 1]?.y ?? Infinity;
      const inside = half.filter(w => w.y >= y - SAME_LINE && w.y < next - SAME_LINE);
      const celulas = limits.map((left, c) => columnLines(
        inside.filter(w => w.x >= left && w.x < (limits[c + 1] ?? Infinity)), y));
      return {de, ate, celulas};
    })
  };
}

export function parseRollTables(sheets) {
  const found = [];
  for (const sheet of sheets) {
    const words = sheet.palavras ?? [];
    for (const half of [words.filter(w => w.x < sheet.width / 2), words.filter(w => w.x >= sheet.width / 2)]) {
      for (const die of half.filter(w => DIE.test(w.text))) {
        const {before, ...table} = readTable(die, half, found, sheet.folha) ?? {};
        if (before) before.linhas.push(...table.linhas);
        else if (table.linhas) found.push({folha: sheet.folha, ...table});
      }
    }
  }
  return found;
}

const maximum = table => table.linhas.at(-1)?.ate;

export function validateTables(tables) {
  const errors = [];
  const names = tables.map(t => t.nome);
  names.filter((n, i) => names.indexOf(n) !== i).forEach(n => errors.push(`Nome repetido em tabelas: ${n}`));
  for (const t of tables) {
    const label = t.nome ?? "tabela sem nome";
    if (!t.nome?.trim() || !Array.isArray(t.linhas) || !t.linhas.length) {
      errors.push(`${label}: tabela sem nome ou sem linhas`);
      continue;
    }
    let next = 1;
    for (const row of t.linhas) {
      if (row.de !== next || !(row.ate >= row.de)) {
        errors.push(`${label}: os resultados precisam começar em 1 e seguir sem buracos`);
        break;
      }
      next = row.ate + 1;
    }
    if (!DICE.includes(maximum(t))) errors.push(`${label}: o último resultado (${maximum(t)}) não é um dado`);
    if (t.linhas.some(r => !r.celulas?.length || r.celulas.some(c => typeof c !== "string" || !c.trim()))) {
      errors.push(`${label}: célula vazia`);
    }
    for (const f of t.faixas ?? []) {
      if (!f.sufixo || !Number.isInteger(f.dado) || !Number.isInteger(f.modificador)) errors.push(`${label}: faixa inválida`);
    }
  }
  return errors;
}

const escape = s => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function rowHtml(table, row) {
  // "{1}" no modelo é a primeira coluna depois do número.
  const text = table.modelo
    ? table.modelo.replace(/\{(\d+)\}/g, (_, n) => row.celulas[n - 1] ?? "")
    : row.celulas.join(" — ");
  const title = table.titulo && /^([^.]+\.)(\s.*)$/.exec(text);
  return `<p>${title ? `<strong>${escape(title[1])}</strong>${escape(title[2])}` : escape(text)}</p>`;
}

export function tableDocuments(tables) {
  return tables.flatMap(table => {
    const results = table.linhas.map(row => {
      // Sem título: o Foundry mostra título e texto juntos, e o texto já traz tudo.
      const range = row.de === row.ate ? String(row.de) : `${row.de}–${row.ate}`;
      return {_id: id(table.nome + ":" + range), type: "text", name: "",
        description: rowHtml(table, row), weight: row.ate - row.de + 1, range: [row.de, row.ate], drawn: false};
    });
    const description = ["Fonte: O Senhor dos Afogados.", ...table.descricao?.split("\n\n") ?? []]
      .map(p => `<p>${escape(p)}</p>`).join("");
    const base = {_id: id("roll:" + table.nome), name: table.nome, formula: "1d" + maximum(table), replacement: true,
      displayRoll: true, description, results, ownership: {default: 0},
      flags: {"senhor-dos-afogados": {source: "O Senhor dos Afogados"}}};
    if (!table.faixas) return [base];
    // O Mestre escolhe a faixa, mantendo os números da tabela original.
    return table.faixas.map(({chave, sufixo, dado, modificador}) => ({
      ...base, _id: id("roll:" + table.nome + (chave ?? sufixo)), name: `${table.nome} (${sufixo})`,
      formula: `1d${dado}` + (modificador ? "+" + modificador : ""),
      results: results.filter(r => r.range[0] > modificador && r.range[1] <= modificador + dado)
    }));
  });
}

const sameRow = (a, b) => a && b && isDeepStrictEqual(a, b);
const joined = row => row ? row.celulas.join(" | ") : "(sem linha)";

export function compareTables(reviewed, extracted) {
  const linhas = [], used = new Set();
  let falhou = false;
  // Casa pela tabela com mais linhas iguais, sem depender do número da folha.
  for (const table of reviewed) {
    if (table.manual) {
      linhas.push(`${table.nome}: conferida à mão (o programa não lê esta no PDF)`);
      continue;
    }
    let best = null, score = 0;
    for (const found of extracted) {
      if (used.has(found) || !isDeepStrictEqual(found.colunas, table.colunas)) continue;
      const equal = table.linhas.filter((row, i) => sameRow(row, found.linhas[i])).length;
      if (equal > score) [best, score] = [found, equal];
    }
    if (!best) {
      linhas.push(`${table.nome}: não encontrada no livro`);
      falhou = true;
      continue;
    }
    used.add(best);
    for (let i = 0; i < Math.max(table.linhas.length, best.linhas.length); i++) {
      if (sameRow(table.linhas[i], best.linhas[i])) continue;
      const range = (table.linhas[i] ?? best.linhas[i]).de;
      linhas.push(`${table.nome} (folha ${best.folha}), resultado ${range}: revisado "${joined(table.linhas[i])}", ` +
        `livro "${joined(best.linhas[i])}"`);
      falhou = true;
    }
  }
  for (const found of extracted) {
    if (!used.has(found)) linhas.push(`tabela no livro fora do conteúdo: folha ${found.folha} (${found.colunas.join(", ")})`);
  }
  return {linhas, falhou};
}
