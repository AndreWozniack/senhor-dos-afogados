// Junta rascunhos ao conteúdo revisado e aponta o que mudou no livro.
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";

// "chave" guarda o nome como está no livro quando o nome revisado é outro.
const key = record => record.chave ?? record.nome;
const PROSE = new Set(["nome", "folha", "descricao", "texto", "habilidades", "notas"]);

export function mergeDraft(existing, extracted) {
  const known = new Set(existing.flatMap(r => [r.nome, key(r)]));
  const merged = [...existing];
  for (const record of extracted) {
    if (known.has(record.nome)) continue;
    known.add(record.nome);
    merged.push(record);
  }
  return merged;
}

// Números de página e de capítulo ficam fora: uma folha só deslocada não mudou.
export function hashSheet({linhas}) {
  const text = [...linhas].sort((a, b) => a.y - b.y || a.x - b.x)
    .filter(l => !(/^\d+$/.test(l.text) && l.y > 540) && !/^CAPÍTULO\s+\d+$/i.test(l.text.trim()))
    .map(l => l.text).join(" ").replace(/\s+/g, " ");
  return createHash("sha256").update(text).digest("hex");
}

export function compare(reviewed, extracted, {naoLidos = [], fontes = [], folhas = []} = {}) {
  const linhas = naoLidos.map(n => `não lido: folha ${n.folha} — ${n.motivo}`);
  let falhou = false;
  const fail = line => { linhas.push(line); falhou = true; };

  if (!extracted.length && reviewed.length) fail("nenhum registro reconhecido no PDF: o layout pode ter mudado");

  for (const record of reviewed) {
    const matches = extracted.filter(e => e.nome === record.nome || e.nome === key(record));
    if (!matches.length) {
      if (!record.manual && !record.usaFicha) fail(`${record.nome}: não encontrado no livro`);
      continue;
    }
    for (const found of matches) {
      for (const [field, value] of Object.entries(found)) {
        if (PROSE.has(field) || record.ignorar?.includes(field) || isDeepStrictEqual(record[field], value)) continue;
        const where = found.folha ? ` (folha ${found.folha})` : "";
        fail(`${record.nome}${where}: ${field} — revisado ${JSON.stringify(record[field])}, livro ${JSON.stringify(value)}`);
      }
    }
  }

  const known = new Set(reviewed.flatMap(r => [r.nome, key(r)]));
  for (const found of mergeDraft([], extracted)) {
    if (!known.has(found.nome)) fail(`novo no livro: ${found.nome}${found.folha ? ` (folha ${found.folha})` : ""}`);
  }

  if (fontes.length) {
    for (const sheet of folhas) if (!fontes.includes(sheet.hash)) fail(`folha ${sheet.folha} nova ou alterada`);
    const current = new Set(folhas.map(f => f.hash));
    const gone = fontes.filter(h => !current.has(h)).length;
    if (gone && folhas.length) linhas.push(`${gone} folha(s) da versão anterior não existem mais`);
  }
  return {linhas, falhou};
}
