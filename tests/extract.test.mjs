import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmod, mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { mergeDraft, compare, hashSheet } from "../tools/lib/compare.mjs";

const cli = resolve(import.meta.dirname, "..", "tools", "extract-content.mjs");
const run = (args, env) => spawnSync(process.execPath, [cli, ...args], {env: {...process.env, ...env}, encoding: "utf8"});
const exists = path => stat(path).then(() => true, () => false);
const text = result => result.linhas.join("\n");

test("draft não sobrescreve revisado e não repete nomes", () => assert.deepEqual(
  mergeDraft([{nome: "A", pv: 9}], [{nome: "A", pv: 1}, {nome: "B", pv: 2}, {nome: "B", pv: 3}]),
  [{nome: "A", pv: 9}, {nome: "B", pv: 2}]));

test("chave casa o nome impresso com o nome revisado", () => {
  const reviewed = [{nome: "Brigue do Corsário", chave: "O Brigue", ca: 9}];
  assert.equal(mergeDraft(reviewed, [{nome: "O Brigue", ca: 9}]).length, 1);
  assert.equal(compare(reviewed, [{nome: "O Brigue", ca: 9}]).falhou, false);
});

test("diferença é listada com os dois valores", () => {
  const result = compare([{nome: "A", pv: 9}], [{nome: "A", pv: 1, folha: 4}]);
  assert.equal(result.falhou, true);
  assert.match(text(result), /A.*folha 4.*pv.*9.*1/);
});

test("ignorar silencia o campo e texto corrido não é comparado", () => assert.equal(
  compare([{nome: "A", pv: 9, ignorar: ["pv"], descricao: "x", habilidades: []}],
    [{nome: "A", pv: 1, descricao: "y", habilidades: [{nome: "n"}]}]).falhou, false));

test("sumiço falha, salvo registro manual ou cópia de ficha", () => {
  const extracted = [{nome: "B"}];
  assert.match(text(compare([{nome: "A"}, {nome: "B"}], extracted)), /A: não encontrado/);
  assert.equal(compare([{nome: "A", manual: true}, {nome: "C", usaFicha: "B"}, {nome: "B"}], extracted).falhou, false);
});

test("registro novo no livro falha", () => assert.match(text(compare([], [{nome: "B", folha: 7}])), /novo no livro: B \(folha 7\)/));

test("zero reconhecidos falha", () => assert.equal(compare([{nome: "A", manual: true}], []).falhou, true));

test("folha alterada falha, folha apenas deslocada não", () => {
  const sheet = (folha, ...lines) => ({folha, width: 840, linhas: lines.map(([y, t]) => ({x: 36, y, h: 11, text: t}))});
  const before = hashSheet(sheet(3, [30, "CAPÍTULO 9"], [100, "Mesmo texto"], [572, "124"]));
  const moved = {folha: 5, hash: hashSheet(sheet(5, [30, "CAPÍTULO 10"], [100, "Mesmo texto"], [572, "128"]))};
  assert.equal(moved.hash, before);
  const extracted = [{nome: "A"}];
  assert.equal(compare(extracted, extracted, {fontes: [before], folhas: [moved]}).falhou, false);
  const changed = compare(extracted, extracted, {fontes: [before], folhas: [{folha: 5, hash: "outro"}]});
  assert.match(text(changed), /folha 5 nova ou alterada/);
  assert.equal(changed.falhou, true);
});

test("não lido é informado sem falhar", () => {
  const result = compare([{nome: "A"}], [{nome: "A"}], {naoLidos: [{folha: 9, motivo: "imagem"}]});
  assert.match(text(result), /não lido: folha 9 — imagem/);
  assert.equal(result.falhou, false);
});

test("PDF inexistente: erro claro e content/ não é criado", async () => {
  const content = join(await mkdtemp(join(tmpdir(), "sda-")), "content");
  const result = run(["draft"], {SDA_PDF: "/nao/existe.pdf", SDA_CONTENT: content});
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /SDA_PDF/);
  assert.equal(await exists(content), false);
});

test("draft seguido de revisão e check, de ponta a ponta", async () => {
  const dir = await mkdtemp(join(tmpdir(), "sda-"));
  const content = join(dir, "content"), pdf = join(dir, "livro.pdf");
  const line = (y, h, words) => `<line xMin="36.0" yMin="${y}.0" xMax="200.0" yMax="${y + h}.0"><word a="">${words}</word></line>`;
  const page = [line(100, 17, "Bicho de Teste"), line(130, 11, "CA 11, PV 7, ATQ 1 garra +1 (1d4), MV"),
    line(146, 11, "próximo, FOR +0, DES +0, CON +0,"), line(162, 11, "INT +0, SAB +0, CAR +0, AL N, NV 1.")].join("");
  // pdftotext falso: o teste cobre o comando, não o poppler.
  await writeFile(join(dir, "pdftotext"), `#!/bin/sh\ncat <<'XML'\n<page width="840.0" height="595.0">${page}</page>\nXML\n`);
  await chmod(join(dir, "pdftotext"), 0o755);
  await writeFile(pdf, "x");
  const env = {SDA_PDF: pdf, SDA_CONTENT: content, PATH: dir + ":" + process.env.PATH};
  const file = join(content, "criaturas.json");

  assert.equal(run(["draft"], env).status, 0);
  const records = JSON.parse(await readFile(file, "utf8"));
  assert.equal(records[0].pv, 7);
  assert.deepEqual(JSON.parse(await readFile(join(content, "tabelas.json"), "utf8")), []);
  assert.equal(run(["check"], env).status, 0);

  records[0].pv = 99;
  await writeFile(file, JSON.stringify(records));
  assert.equal(run(["draft"], env).status, 0);
  assert.equal(JSON.parse(await readFile(file, "utf8"))[0].pv, 99);
  const check = run(["check"], env);
  assert.equal(check.status, 1);
  assert.match(check.stdout, /pv.*99.*7/);
});

test("nada revisado e nada no livro não é falha", () => assert.deepEqual(compare([], []), {linhas: [], falhou: false}));

test("registro com chave também casa o próprio nome impresso em outra folha", () => assert.equal(
  compare([{nome: "Cobra", chave: "Cobra da Lagoa", ca: 9}], [{nome: "Cobra", ca: 9}, {nome: "Cobra da Lagoa", ca: 9}]).falhou, false));
