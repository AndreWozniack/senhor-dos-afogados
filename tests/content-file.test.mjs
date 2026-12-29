import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readContentFile, staleIds } from "../scripts/content-file.mjs";
import { toDocuments } from "../tools/lib/documents.mjs";
import { contentFiles } from "../tools/lib/packs.mjs";
import { fixture } from "./fixtures.mjs";

const note = {_id: "a".repeat(16), name: "Nota pessoal"};
const files = contentFiles({...toDocuments(fixture()), atlas: [note]}, "2026-12-24");

test("notas pessoais do autor ficam fora do arquivo dos compradores", () => {
  const sold = files["conteudo.json"];
  assert.ok(sold.packs.length && !sold.packs.some(p => p.name === "atlas"));
  assert.ok(!JSON.stringify(sold).includes("Nota pessoal"));
  assert.deepEqual(files["conteudo-mestre.json"].packs.map(p => p.name), ["atlas"]);
});

test("criaturas ficam escondidas dos jogadores e classes não", () => {
  const hidden = name => files["conteudo.json"].packs.find(p => p.name === name).hidden;
  assert.equal(hidden("criaturas"), true);
  assert.equal(hidden("classes"), false);
  assert.equal(hidden("deuses"), false);
});

test("o arquivo gerado é aceito pelo importador", () =>
  assert.equal(readContentFile(JSON.stringify(files["conteudo.json"])).packs.length, files["conteudo.json"].packs.length));

test("arquivo errado, incompleto ou novo demais é recusado", () => {
  assert.throws(() => readContentFile("%PDF-1.7"), /JSON válido/);
  assert.throws(() => readContentFile("{}"), /não é o arquivo/);
  assert.throws(() => readContentFile("null"), /não é o arquivo/);
  assert.throws(() => readContentFile(JSON.stringify({...files["conteudo.json"], formato: 99})), /Atualize o módulo/);
  assert.throws(() => readContentFile(JSON.stringify({modulo: "senhor-dos-afogados", formato: 1, packs: [{name: "x"}]})), /incompleto/);
});

test("reimportar troca o que é do arquivo e preserva o que é do Mestre", () =>
  assert.deepEqual(staleIds(["velho", "atual", "do-mestre"], ["velho", "atual"], ["atual", "novo"]), ["velho", "atual"]));

test("o módulo público só declara o compêndio de NPCs genéricos, escondido dos jogadores", async () => {
  const manifest = JSON.parse(await readFile(new URL("../module.json", import.meta.url), "utf8"));
  assert.deepEqual(manifest.packs.map(p => [p.name, p.path, p.ownership.PLAYER]), [["npcs", "compendios/npcs", "NONE"]]);
});
