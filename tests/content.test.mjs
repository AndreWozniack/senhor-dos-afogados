import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { validateContent, loadContent } from "../tools/lib/content.mjs";
import { fixture } from "./fixtures.mjs";

const errors = content => validateContent(content).join("\n");
const real = resolve(import.meta.dirname, "..", "content");

test("conteúdo válido não tem erros", () => assert.deepEqual(validateContent(fixture()), []));

test("nome repetido é erro", () => {
  const c = fixture(); c.criaturas.push(structuredClone(c.criaturas[0]));
  assert.match(errors(c), /repetido.*Bicho de Teste/);
});

test("referência inexistente é erro", () => {
  const c = fixture(); c.classes[0].armas.push("modulo:Nada", "sistema:bazuca");
  assert.match(errors(c), /modulo:Nada/);
  assert.match(errors(c), /sistema:bazuca/);
});

test("usaFicha precisa apontar para uma ficha completa", () => {
  const c = fixture(); c.criaturas[1].usaFicha = "Ninguém";
  assert.match(errors(c), /Bicho Copiado.*Ninguém/);
});

test("campo obrigatório ausente é erro", () => {
  const c = fixture(); delete c.criaturas[0].pv; delete c.criaturas[2].casco; delete c.itens.armas[0].po;
  assert.match(errors(c), /Bicho de Teste.*pv/);
  assert.match(errors(c), /Barco Teste.*casco/);
  assert.match(errors(c), /Zarabatana.*po/);
});

test("valor que o Foundry recusaria é erro", () => {
  const c = fixture();
  c.criaturas[0].movimento = "voando";
  c.criaturas[0].alinhamento = "O";
  c.criaturas[0].ataques[0].alcance = ["perto"];
  c.criaturas[0].pv = 3.5;
  c.deuses[0].alinhamento = "Caótico";
  c.criaturas[2].porte = "Enorme";
  c.itens.armas[0].dano = "1d4";
  const all = errors(c);
  for (const field of ["movimento", "alinhamento", "alcance", "pv", "porte", "dano"]) assert.match(all, new RegExp(field));
  assert.match(all, /Deus de Teste.*alinhamento/);
});

test("tabela de talentos precisa cobrir 2 a 12 sem buraco", () => {
  const c = fixture(); c.classes[0].talentos.pop();
  assert.match(errors(c), /talentos/);
});

test("tabela com buraco é erro de conteúdo", () => {
  const content = fixture();
  content.tabelas = [{nome: "Furada", linhas: [{de: 2, ate: 6, celulas: ["x"]}]}];
  assert.match(errors(content), /Furada: os resultados precisam começar em 1/);
});

test("arquivo ausente cita npm run draft", async () => {
  const dir = await mkdtemp(join(tmpdir(), "sda-"));
  await writeFile(join(dir, "criaturas.json"), "[]");
  await assert.rejects(loadContent(dir), /npm run draft/);
});

test("conteúdo real, se existir, é válido", {skip: !existsSync(real)}, async () =>
  assert.deepEqual(validateContent(await loadContent(real)), []));

test("campo sobrescrito em ficha copiada é validado", () => {
  const content = fixture();
  Object.assign(content.criaturas[1], {pv: "9", ataques: [{nome: "pata", vezes: 1, bonus: 0, dano: "1d4", alcance: ["perto"], especial: ""}]});
  assert.deepEqual(validateContent(content), [
    'Bicho Copiado: campo "pv" ausente ou inválido',
    'Bicho Copiado: campo "alcance" ausente ou inválido'
  ]);
});
