import { readdir, readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import showdown from "showdown";
import { id } from "./lib/ids.mjs";
import { loadContent, validateContent } from "./lib/content.mjs";
import { toDocuments } from "./lib/documents.mjs";
import { tableDocuments } from "./lib/tables.mjs";
import { contentFiles } from "./lib/packs.mjs";

const root = resolve(import.meta.dirname, "..");
// O conteúdo revisado é conferido antes de qualquer escrita.
const content = await loadContent(process.env.SDA_CONTENT ?? join(root, "content"));
const errors = validateContent(content);
if (errors.length) throw new Error("Conteúdo inválido:\n" + errors.join("\n"));
const backup = resolve(root, "..");
const directories = await readdir(backup);
const obsidian = resolve(backup, process.env.SDA_OBSIDIAN ?? directories.filter(n => n.startsWith("Backup Obsidian")).sort().at(-1), "Barlavento");
const edition = resolve(backup, process.env.SDA_EDITION ?? directories.filter(n => n.startsWith("Backup Markdown")).sort().at(-1), "01 - Manuscrito");
const converter = new showdown.Converter({tables: true, ghCodeBlocks: true, simplifiedAutoLink: true});
const text = s => s.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "")
  .replace(/!\[\[[^\]]+\]\]/g, "").replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target, label) => label ?? target)
  .replace(/^.*(?:Abrir capítulo na edição diagramada|PDF · folha).*$/gm, "");
const html = s => converter.makeHtml(text(s));
const readNotes = async folder => Promise.all((await readdir(folder)).filter(n => n.endsWith(".md")).sort()
  .map(async name => ({name: name.normalize("NFC").replace(/\.md$/, ""), body: await readFile(join(folder, name), "utf8")})));
const chapters = await readNotes(edition);
const notes = await readNotes(join(obsidian, "01 - Manuscrito"));
const chapter = (prefix, list) => list.find(n => n.name.startsWith(prefix + " —"));
const journals = chapters.map(n => journal(n, "edicao", "Edição diagramada de 23-12-2026 (transcrição Markdown)"));
const atlas = [];
for (const folder of ["04 - Cenário", "05 - Atlas"]) {
  for (const n of await readNotes(join(obsidian, folder))) atlas.push(journal(n, folder, "Notas do Obsidian de 23-12-2026"));
}

function journal(note, group, source) {
  return {_id: id(group + note.name), name: note.name, ownership: {default: 0}, pages: [
    {_id: id(group + note.name + "page"), name: note.name, type: "text", text: {format: 1, content: html(note.body)},
      title: {show: true, level: 1}}
  ], flags: {"senhor-dos-afogados": {source}}};
}

function tableRows(body, marker) {
  const lines = body.split(/\r?\n/);
  const header = lines.findIndex(line => line.trim().startsWith("|") && marker.test(line));
  if (header < 0) throw new Error("Cabeçalho de tabela ausente: " + marker);
  const rows = [];
  for (const line of lines.slice(header + 2)) {
    if (!line.trim().startsWith("|")) break;
    rows.push(line.trim().slice(1, -1).split("|").map(v => v.trim()));
  }
  return rows;
}

const catalog = tableRows(chapter("02", notes).body, /\|\s*Embarcação\s*\|\s*CA\s*\|/);
if (catalog.length !== 15) throw new Error("Catálogo inesperado");
const sizeMap = {
  Filibote: "Médio", Galé: "Médio", Corveta: "Médio", "Fragata Leve": "Médio",
  "Galeão Mercante": "Grande", "Fragata da Coroa": "Grande", "Nau de Guerra": "Grande", "Navio de Linha": "Colossal"
};
const ships = catalog.map(([name, ac, hull, maneuver, pace, crew, cargo, mounts, price]) => {
  const [crewMin, crewMax] = crew.split(/[–-]/).map(Number);
  const rowing = pace.includes("*");
  const [first, second] = pace.split("/").map(s => Number(s.replace("*", "")));
  const section = chapter("02", notes).body.split("### " + name + "\n")[1]?.split(/\n##+ /)[0]?.trim() ?? "";
  return {
    _id: id("ship:" + name), name, type: "senhor-dos-afogados.embarcacao", img: "icons/svg/anchor.svg",
    prototypeToken: {name, actorLink: true, texture: {src: "icons/svg/anchor.svg"}},
    system: {model: name, size: sizeMap[name] ?? "Menor", ac: Number(ac), hull: Number(hull), hullMax: Number(hull),
      maneuver: Number(maneuver.replace("−", "-")), sailPace: rowing ? second ?? 0 : first, rowPace: rowing ? first : 0,
      propulsion: rowing && !second ? "remo" : "vela", crewMin, crewMax, cargo: Number(cargo), mounts: Number(mounts),
      description: html(section) + "<p>Preço: " + price + " PO.</p>"},
    ownership: {default: 0}, flags: {"senhor-dos-afogados": {source: "Catálogo de Madeira, Sal e Sangue"}}
  };
});

const files = contentFiles({embarcacoes: ships, regras: journals, atlas, tabelas: tableDocuments(content.tabelas), ...toDocuments(content)},
  new Date().toISOString().slice(0, 10));
await mkdir(join(root, "dist"), {recursive: true});
for (const [name, file] of Object.entries(files)) {
  await writeFile(join(root, "dist", name), JSON.stringify(file));
  console.log(`dist/${name}: ` + file.packs.map(p => `${p.name} ${p.documents.length}`).join(", "));
}
