// npm run draft: cria rascunhos do que falta em content/.
// npm run check: compara content/ com o PDF atual. Nenhum dos dois altera um registro existente.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { readSheets } from "./lib/pdf.mjs";
import { parseCreatures, parseTalents, parseWeapons } from "./lib/parse.mjs";
import { compare, hashSheet, mergeDraft } from "./lib/compare.mjs";
import { loadContent } from "./lib/content.mjs";
import { compareTables, parseRollTables } from "./lib/tables.mjs";

const EMPTY_AMMO = {nome: "", quantidade: 1, espacos: 1, po: 0, descricao: ""};
const root = resolve(import.meta.dirname, "..");
const content = process.env.SDA_CONTENT ?? join(root, "content");

const optional = async file => {
  try {
    return JSON.parse(await readFile(join(content, file), "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw new Error(`${file}: ${error.message}`);
  }
};
const save = (file, data) => writeFile(join(content, file), JSON.stringify(data, null, 2) + "\n");

const newClass = ({classe, folha, talentos}) => ({
  nome: classe, folha, descricao: "", pv: "", armas: [], armaduras: [], habilidades: [], talentos, titulos: []
});

async function read() {
  const sheets = await readSheets(process.env.SDA_PDF);
  const creatures = parseCreatures(sheets);
  if (!creatures.criaturas.length) throw new Error("Nenhuma ficha reconhecida no PDF. Nada foi alterado.");
  return {
    ...creatures, armas: parseWeapons(sheets, creatures.naoLidos), classes: parseTalents(sheets).map(newClass),
    tabelas: parseRollTables(sheets),
    folhas: sheets.map(sheet => ({folha: sheet.folha, hash: hashSheet(sheet)}))
  };
}

async function draft() {
  const book = await read();
  const [savedCreatures, itens, savedClasses] = await Promise.all(["criaturas.json", "itens.json", "classes.json"].map(optional));
  const criaturas = savedCreatures ?? [], classes = savedClasses ?? [];
  const merged = {
    criaturas: mergeDraft(criaturas, book.criaturas),
    armas: mergeDraft(itens?.armas ?? [], book.armas),
    classes: mergeDraft(classes, book.classes)
  };
  await mkdir(content, {recursive: true});
  if (!savedCreatures || merged.criaturas.length > criaturas.length) await save("criaturas.json", merged.criaturas);
  if (!itens || merged.armas.length > itens.armas.length) {
    await save("itens.json", {armas: merged.armas, municao: itens?.municao ?? EMPTY_AMMO});
  }
  if (!savedClasses || merged.classes.length > classes.length) await save("classes.json", merged.classes);
  // O nome de cada tabela é dado na revisão.
  if (!await optional("tabelas.json")) {
    await save("tabelas.json", book.tabelas.map((t, i) => ({nome: `Tabela ${i + 1} (folha ${t.folha})`, ...t})));
  }
  // Os deuses são escritos à mão.
  if (!await optional("deuses.json")) await save("deuses.json", []);
  if (!await optional("fontes.json")) await save("fontes.json", {folhas: book.folhas.map(f => f.hash)});

  console.log(`Acrescentados: ${merged.criaturas.length - criaturas.length} criaturas e navios, ` +
    `${merged.armas.length - (itens?.armas.length ?? 0)} armas, ${merged.classes.length - classes.length} classes.`);
  for (const n of book.naoLidos) console.log(`não lido: folha ${n.folha} — ${n.motivo}`);
}

async function check(accept) {
  const book = await read();
  const reviewed = await loadContent(content);
  const fontes = accept ? [] : (await optional("fontes.json"))?.folhas ?? [];
  const results = [
    compare(reviewed.criaturas, book.criaturas, {naoLidos: book.naoLidos, fontes, folhas: book.folhas}),
    compare(reviewed.itens.armas, book.armas),
    compare(reviewed.classes, book.classes.map(({nome, talentos}) => ({nome, talentos}))),
    compareTables(reviewed.tabelas, book.tabelas)
  ];
  if (accept) await save("fontes.json", {folhas: book.folhas.map(f => f.hash)});
  const lines = results.flatMap(r => r.linhas);
  console.log(lines.length ? lines.join("\n") : "Sem diferenças.");
  if (results.some(r => r.falhou)) process.exitCode = 1;
}

try {
  const [command, ...flags] = process.argv.slice(2);
  if (command === "draft") await draft();
  else if (command === "check") await check(flags.includes("--aceitar"));
  else throw new Error("Uso: extract-content.mjs draft | check [--aceitar]");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
