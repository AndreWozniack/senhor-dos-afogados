// Lê o PDF da edição com a posição de cada linha (pdftotext -bbox-layout).
import { execFile } from "node:child_process";
import { access } from "node:fs/promises";
import { promisify } from "node:util";

const ENTITIES = {amp: "&", lt: "<", gt: ">", quot: '"', apos: "'"};
const decode = s => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, code) => code[0] === "#"
  ? String.fromCodePoint(code[1] === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1)))
  : ENTITIES[code] ?? all);

// "palavras" guarda a posição de cada palavra, para ler colunas de tabela.
const words = body => [...body.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)"[^>]*>([\s\S]*?)<\/word>/g)]
  .map(([, x, y, x1, text]) => ({x: Math.round(Number(x)), x1: Math.round(Number(x1)), y: Math.round(Number(y)), text: decode(text)}));

export function parseBoxes(xml) {
  return [...xml.matchAll(/<page width="([\d.]+)"[^>]*>([\s\S]*?)<\/page>/g)].map(([, width, body], index) => ({
    folha: index + 1,
    width: Math.round(Number(width)),
    palavras: words(body),
    linhas: [...body.matchAll(/<line xMin="([\d.]+)" yMin="([\d.]+)" xMax="[\d.]+" yMax="([\d.]+)">([\s\S]*?)<\/line>/g)]
      .map(([, x, y, yMax, words]) => ({
        x: Math.round(Number(x)), y: Math.round(Number(y)), h: Math.round(Number(yMax) - Number(y)),
        text: [...words.matchAll(/<word [^>]*>([\s\S]*?)<\/word>/g)].map(w => decode(w[1])).join(" ")
      }))
  }));
}

// A leitura trabalha com folhas de duas páginas. Num PDF de páginas soltas, junta as pares (esquerda) às ímpares (direita).
export function joinPages(pages) {
  if (!pages.length || pages.some(p => p.width > 500)) return pages;
  const sheets = [];
  for (const page of pages) {
    const index = Math.floor(page.folha / 2), offset = page.folha % 2 ? page.width : 0;
    const sheet = sheets[index] ??= {folha: index + 1, width: page.width * 2, palavras: [], linhas: []};
    sheet.palavras.push(...page.palavras.map(w => ({...w, x: w.x + offset, x1: w.x1 + offset})));
    sheet.linhas.push(...page.linhas.map(l => ({...l, x: l.x + offset})));
  }
  return sheets;
}

export async function readSheets(pdf) {
  if (!pdf) throw new Error("Defina SDA_PDF com o caminho do PDF da edição.");
  await access(pdf).catch(() => { throw new Error(`SDA_PDF não encontrado: ${pdf}`); });
  try {
    const {stdout} = await promisify(execFile)("pdftotext", ["-bbox-layout", pdf, "-"], {maxBuffer: 256 * 1024 * 1024});
    return joinPages(parseBoxes(stdout));
  } catch (error) {
    if (error.code === "ENOENT") throw new Error('pdftotext não encontrado. Instale o poppler ("brew install poppler").');
    throw new Error(`pdftotext falhou: ${error.stderr ?? error.message}`);
  }
}
