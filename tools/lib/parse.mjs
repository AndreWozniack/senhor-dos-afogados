// Reconhece fichas, navios e tabelas nas linhas lidas do PDF.
const NAME_HEIGHT = 15;   // linhas maiores que o corpo do texto são nomes ou títulos
const PAGE_TITLE = 30;
const PARAGRAPH_GAP = 20;
const CATALOG = /^(Escaler|Piragua|Sumaca|Tartana|Chalupa|Escuna|Bergantim|Filibote|Galeão Mercante|Galé|Corveta|Fragata Leve|Fragata da Coroa|Nau de Guerra|Navio de Linha)$/i;
const SUBSECTION = /^COMBATE NAVAL$/i;
const RANGE = {adjacente: "close", perto: "near", "próximo": "near", longe: "far"};

// Junta as células que estão na mesma altura e marca o início de parágrafo.
function toRows(lines) {
  const rows = [];
  for (const line of [...lines].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const row = rows.at(-1);
    if (row && line.y - row.y <= 7) {
      row.cells.push(line);
      row.h = Math.max(row.h, line.h);
    } else rows.push({y: line.y, h: line.h, cells: [line]});
  }
  return rows.map((row, i) => ({
    y: row.y, h: row.h, para: i === 0 || row.y - rows[i - 1].y > PARAGRAPH_GAP,
    text: row.cells.sort((a, b) => a.x - b.x).map(c => c.text).join(" ").trim()
  })).filter(row => !(/^\d+$/.test(row.text) && row.y > 540));
}

const regions = (sheet, count) => Array.from({length: count}, (_, i) =>
  toRows(sheet.linhas.filter(l => Math.min(count - 1, Math.floor(l.x / (sheet.width / count))) === i)));

const SMALL = new Set(["de", "do", "da", "dos", "das", "e"]);
function titleCase(name) {
  if (name !== name.toLocaleUpperCase("pt")) return name;
  return name.toLocaleLowerCase("pt").split(" ")
    .map((w, i) => i && SMALL.has(w) ? w : w.charAt(0).toLocaleUpperCase("pt") + w.slice(1)).join(" ");
}

const clean = s => s.replace(/[–−‒]/g, "-").replace(/(^|[\s(])([+-])\s+(\d)/g, "$1$2$3");
// O livro não hifeniza sozinho: hífen no fim da linha é da própria palavra.
const glue = (before, after) => before + (/\p{L}-$/u.test(before) ? "" : " ") + after;
const paragraphs = rows => rows.reduce((list, row) => {
  if (row.para || !list.length) list.push(row.text);
  else list[list.length - 1] = glue(list.at(-1), row.text);
  return list;
}, []);

const RANGE_WORDS = /adjacente|perto|próximo|longe/gi;
// Vírgula, "ou" e "e" separam ataques quando o que vem depois tem nome e bônus.
const NEXT_ATTACK = /(?:\s+(?:ou|e)|,)\s+(?=(?:[^()+,-]|-(?!\d))+\s[+-]\d)/;
const trimPunctuation = s => s.replace(/^[\s,;/]+|[\s,;/]+$/g, "");

// O que houver nos parênteses além de dano e alcance vai para "especial".
function parseParentheses(text) {
  const inside = text.replace(/(\d)\s*([+-])\s*(\d)/g, "$1$2$3");
  const damage = /\d+d\d+(?:[+-]\d+)?|^\d+(?=\s|,|$)/.exec(inside)?.[0] ?? "";
  const ranges = [...inside.matchAll(RANGE_WORDS)].map(m => RANGE[m[0].toLowerCase()]);
  const leftover = trimPunctuation(inside.replace(damage, "").replace(RANGE_WORDS, "").replace(/\bcada\b/gi, ""));
  return {dano: damage, alcance: ranges.length ? [...new Set(ranges)] : ["close"], leftover};
}

function parseAttacks(text) {
  return text.trim().replace(/^,|[,.;]$/g, "").split(NEXT_ATTACK).map(part => {
    const match = /^(?:(\d+)\s+)?(.+?)\s+([+-]\d+)(?:\s*\(([^)]*)\))?(.*)$/.exec(part.trim().replace(/,$/, ""));
    if (!match) return null;
    const [, times, name, bonus, inside = "", rest] = match;
    const extra = trimPunctuation(rest);
    if (/[+-]\d+\s*\(/.test(extra)) return null; // sobrou um ataque que não foi separado
    const {dano, alcance, leftover} = parseParentheses(inside);
    return {nome: name.trim(), vezes: Number(times ?? 1), bonus: Number(bonus), dano,
      alcance, especial: [leftover, extra].filter(Boolean).join("; ")};
  });
}

function parseMove(text) {
  const value = text.trim().replace(/[,.]$/, "");
  const found = [["dobro do próximo", "doubleNear"], ["triplo do próximo", "tripleNear"], ["próximo", "near"],
    ["perto x2", "doubleNear"], ["perto x3", "tripleNear"], ["perto", "near"]]
    .find(([prefix]) => value.toLowerCase().startsWith(prefix));
  return found ? {movimento: found[1], notaMovimento: value.slice(found[0].length).trim()}
    : {movimento: "special", notaMovimento: value};
}

function parseStats(raw) {
  const text = clean(raw);
  const head = /\bCA\s+(\d+),\s*PV\s+(\d+),\s*ATQ\s+([\s\S]*?),?\s*\bMV\s+([\s\S]*?),?\s*\bFOR\b/.exec(text);
  const attributes = {};
  for (const [key, label] of [["for", "FOR"], ["des", "DES"], ["con", "CON"], ["int", "INT"], ["sab", "SAB"], ["car", "CAR"]]) {
    const value = new RegExp(`\\b${label}\\s*([+-]?\\d+)`).exec(text);
    if (value) attributes[key] = Number(value[1]);
  }
  const alignment = /\bAL\s+([OLNC])\b/.exec(text)?.[1];
  const level = /\bNV\s+(\d+)/.exec(text)?.[1];
  if (!head || Object.keys(attributes).length < 6 || !alignment || level === undefined) return null;
  const attacks = parseAttacks(head[3]);
  if (attacks.includes(null)) return null;
  return {ca: Number(head[1]), pv: Number(head[2]), ataques: attacks, ...parseMove(head[4]), atributos: attributes,
    alinhamento: {O: "lawful", L: "lawful", N: "neutral", C: "chaotic"}[alignment], nivel: Number(level)};
}

const startsStats = (rows, i) => /\bCA\b/.test(rows[i].text) && /\bCA\s+\d+,\s*PV\b/.test(rows[i].text + " " + (rows[i + 1]?.text ?? ""));

function readAbilities(rows) {
  const abilities = [];
  for (const row of rows) {
    const start = row.para && /^(\p{Lu}[^.:]{1,30})\.\s+(.*)$/u.exec(row.text);
    if (start) abilities.push({nome: start[1], texto: start[2]});
    else if (abilities.length) abilities.at(-1).texto = glue(abilities.at(-1).texto, row.text);
  }
  return abilities;
}

function npcs(sheet, problems) {
  const rows = regions(sheet, 4).flat();
  const blocks = [];
  for (let i = 0; i < rows.length; i++) {
    if (!startsStats(rows, i)) continue;
    let end = i;
    while (end < rows.length - 1 && end < i + 12 && !/\bNV\s+\d+/.test(rows[end].text)) end++;
    let name = i - 1;
    while (name >= 0 && rows[name].h < NAME_HEIGHT && !/\bNV\s+\d+/.test(rows[name].text)) name--;
    const stats = parseStats(rows.slice(i, end + 1).map(r => r.text).join(" "));
    if (!stats || name < 0 || rows[name].h < NAME_HEIGHT) {
      problems.push({folha: sheet.folha, motivo: "ficha não reconhecida: " + rows[i].text});
      continue;
    }
    blocks.push({name, start: i, end, stats});
  }
  return blocks.map((block, n) => {
    const next = blocks[n + 1]?.name ?? rows.length;
    let after = block.end + 1;
    while (after < next && (rows[after].h < NAME_HEIGHT || SUBSECTION.test(rows[after].text))) after++;
    return {
      tipo: "npc", nome: titleCase(rows[block.name].text), folha: sheet.folha,
      descricao: paragraphs(rows.slice(block.name + 1, block.start)).join("\n\n"),
      ...block.stats, habilidades: readAbilities(rows.slice(block.end + 1, after).filter(r => !SUBSECTION.test(r.text)))
    };
  });
}

function ships(sheet, problems) {
  const columns = regions(sheet, 4);
  const found = [];
  columns.forEach((rows, column) => rows.forEach((row, i) => {
    if (!/^Atributo\s+Valor$/.test(row.text) || i === 0) return;
    const title = rows[i - 1].text;
    if (CATALOG.test(title)) return;
    const values = {};
    let end = i;
    for (const [n, r] of rows.slice(i + 1).entries()) {
      const match = /^(CA|Casco|Manobra|Ritmo|Tripulação|Carga|Montagens|Porte)\s+(.+)$/.exec(r.text);
      if (!match) break;
      values[match[1]] = clean(match[2]);
      end = i + 1 + n;
    }
    const crew = /(\d+)\s*-\s*(\d+)\s*$/.exec(values.Tripulação ?? "");
    const number = label => /^[+-]?\d+/.exec(values[label] ?? "")?.[0];
    const fields = {ca: "CA", casco: "Casco", manobra: "Manobra", ritmo: "Ritmo", carga: "Carga", montagens: "Montagens"};
    if (!crew || !values.Porte || Object.values(fields).some(label => number(label) === undefined)) {
      problems.push({folha: sheet.folha, motivo: "tabela de navio não reconhecida: " + title});
      return;
    }
    const sibling = columns[column % 2 ? column - 1 : column + 1];
    const before = rows.slice(0, i - 1).filter(r => r.h < PAGE_TITLE);
    const after = [...rows.slice(end + 1), ...(column % 2 ? [] : sibling)].filter(r => r.h < PAGE_TITLE);
    found.push({
      tipo: "navio", nome: titleCase(title), folha: sheet.folha,
      descricao: paragraphs(before).join("\n\n"),
      ...Object.fromEntries(Object.entries(fields).map(([key, label]) => [key, Number(number(label))])),
      crewMin: Number(crew[1]), crewMax: Number(crew[2]), porte: values.Porte.trim(),
      notas: ["Tripulação: " + values.Tripulação, ...paragraphs(after)].join("\n\n")
    });
  }));
  return found;
}

export function parseCreatures(sheets) {
  const criaturas = [], naoLidos = [];
  for (const sheet of sheets) {
    const text = sheet.linhas.map(l => l.text).join(" ");
    if (text.replace(/\s/g, "").length < 25) {
      naoLidos.push({folha: sheet.folha, motivo: "sem texto extraível (imagem?)"});
      continue;
    }
    const problems = [];
    const found = npcs(sheet, problems);
    const marks = text.match(/\bATQ\b/g)?.length ?? 0;
    if (marks > found.length && !problems.length) {
      problems.push({folha: sheet.folha, motivo: `ficha não reconhecida: ${marks} marcas ATQ para ${found.length} fichas`});
    }
    criaturas.push(...found, ...ships(sheet, problems));
    naoLidos.push(...problems);
  }
  return {criaturas, naoLidos};
}

export function parseWeapons(sheets, naoLidos = []) {
  const weapons = [];
  for (const sheet of sheets) {
    for (const rows of regions(sheet, 2)) {
      const header = rows.findIndex(r => /^Arma\s+PO\s+Dano\s+Alcance/.test(r.text));
      if (header < 0) continue;
      for (const row of rows.slice(header + 1)) {
        const match = /^(.+?)\s+(\d+)\s+1?(d\d+)\s+(Adjacente|Perto|Longe)\s+([12])\s+(\d+)$/.exec(row.text);
        if (!match) {
          // Linha com alcance e número no fim ainda é da tabela: avisa e segue.
          if (!/(Adjacente|Perto|Longe).*\d$/.test(row.text)) break;
          naoLidos.push({folha: sheet.folha, motivo: "linha de arma não reconhecida: " + row.text});
          continue;
        }
        const [, nome, po, dano, range, maos, espacos] = match;
        weapons.push({nome, po: Number(po), dano, alcance: RANGE[range.toLowerCase()], maos: Number(maos),
          espacos: Number(espacos), folha: sheet.folha});
      }
    }
  }
  return weapons;
}

export function parseTalents(sheets) {
  const tables = [];
  for (const sheet of sheets) {
    for (const rows of regions(sheet, 2)) {
      rows.forEach((row, i) => {
        const header = /^Talentos d[oa] (.+)$/i.exec(row.text);
        if (!header) return;
        const talentos = [];
        for (const line of rows.slice(i + 1)) {
          if (!talentos.length && /^2d6\b/i.test(line.text)) continue;
          const match = /^(\d{1,2})(?:\s*[–-]\s*(\d{1,2}))?\s+(.+)$/.exec(line.text);
          if (!match) break;
          talentos.push({de: Number(match[1]), ate: Number(match[2] ?? match[1]), texto: match[3]});
        }
        tables.push({classe: titleCase(header[1].toLocaleUpperCase("pt")), folha: sheet.folha, talentos});
      });
    }
  }
  return tables;
}
