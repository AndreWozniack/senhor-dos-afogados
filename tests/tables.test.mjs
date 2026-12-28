import test from "node:test";
import assert from "node:assert/strict";
import { compareTables, parseRollTables, tableDocuments, validateTables } from "../tools/lib/tables.mjs";

// Folhas inventadas. Cada palavra: [x, y, texto]; a largura é de 5 pontos por letra.
const sheet = (folha, words) => ({folha, width: 840, linhas: [],
  palavras: words.map(([x, y, text]) => ({x, x1: x + text.length * 5, y, text}))});

const book = sheet(9, [
  [36, 100, "1d6"], [90, 100, "Coisa"], [300, 100, "PO"],
  [36, 120, "1"], [90, 120, "Corda"], [120, 120, "grossa"], [300, 120, "10"],
  [36, 140, "2-5"], [90, 140, "Balde"], [120, 140, "guarda-"], [90, 150, "chuva"], [120, 150, "velho"], [300, 140, "20"],
  [36, 170, "6"], [90, 170, "Nada."], [300, 170, "0"],
  [36, 210, "Texto"], [66, 210, "solto"], [96, 210, "depois."],
  // tabela da outra metade da folha
  [456, 100, "d4"], [480, 100, "Resultado"], [456, 120, "1"], [480, 120, "Um"], [456, 140, "2"], [480, 140, "Dois"]
]);

const record = (over = {}) => ({nome: "Achados", folha: 9, colunas: ["Coisa", "PO"], linhas: [
  {de: 1, ate: 1, celulas: ["Corda grossa", "10"]},
  {de: 2, ate: 5, celulas: ["Balde guarda-chuva velho", "20"]},
  {de: 6, ate: 6, celulas: ["Nada.", "0"]}
], ...over});

test("tabelas são lidas pela posição das colunas, em cada metade da folha", () => {
  assert.deepEqual(parseRollTables([book]), [
    record({nome: undefined}),
    {folha: 9, colunas: ["Resultado"], linhas: [{de: 1, ate: 1, celulas: ["Um"]}, {de: 2, ate: 2, celulas: ["Dois"]}]}
  ].map(({nome, ...rest}) => rest));
});

test("um dado citado no meio do texto não vira tabela", () => {
  assert.deepEqual(parseRollTables([sheet(1, [[36, 100, "1d6"], [60, 100, "marujos"], [36, 116, "aparecem."]])]), []);
});

test("linha usa o modelo, o título em negrito e o texto escapado", () => {
  const [doc] = tableDocuments([record({modelo: "{1} — {2} PO", descricao: "Use assim."})]);
  assert.equal(doc.name, "Achados");
  assert.equal(doc.formula, "1d6");
  assert.equal(doc.description, "<p>Fonte: O Senhor dos Afogados.</p><p>Use assim.</p>");
  assert.deepEqual(doc.results.map(r => r.range), [[1, 1], [2, 5], [6, 6]]);
  assert.equal(doc.results[1].weight, 4);
  assert.equal(doc.results[1].name, "", "título e texto juntos repetiriam o resultado na rolagem");
  assert.equal(doc.results[1].description, "<p>Balde guarda-chuva velho — 20 PO</p>");
  const [titled] = tableDocuments([{nome: "T", titulo: true, linhas: [{de: 1, ate: 4, celulas: ["Ilha <X>. Há um & outro."]}]}]);
  assert.equal(titled.results[0].description, "<p><strong>Ilha &lt;X&gt;.</strong> Há um &amp; outro.</p>");
});

test("faixas viram uma tabela cada, com o dado somado ao modificador", () => {
  const linhas = Array.from({length: 6}, (_, i) => ({de: i + 1, ate: i + 1, celulas: ["r" + (i + 1)]}));
  const docs = tableDocuments([{nome: "Trabalho", linhas,
    faixas: [{sufixo: "baixa", dado: 4, modificador: 0}, {sufixo: "alta", dado: 4, modificador: 2}]}]);
  assert.deepEqual(docs.map(d => [d.name, d.formula, d.results.map(r => r.description.replace(/<\/?p>/g, "")).join()]),
    [["Trabalho (baixa)", "1d4", "r1,r2,r3,r4"], ["Trabalho (alta)", "1d4+2", "r3,r4,r5,r6"]]);
  assert.notEqual(docs[0]._id, docs[1]._id);
});

test("buraco, dado inexistente, célula vazia e nome repetido são erros", () => {
  assert.deepEqual(validateTables([record()]), []);
  assert.match(validateTables([record({linhas: [record().linhas[0], record().linhas[2]]})]).join(), /sem buracos/);
  assert.match(validateTables([record({linhas: record().linhas.slice(0, 2)})]).join(), /não é um dado/);
  assert.match(validateTables([record({linhas: [{de: 1, ate: 6, celulas: [""]}]})]).join(), /célula vazia/);
  assert.match(validateTables([record(), record()]).join(), /repetido/);
});

test("check aceita tabela igual, mesmo que a folha tenha mudado de número", () => {
  const found = parseRollTables([book]);
  const result = compareTables([record({folha: 40})], found);
  assert.equal(result.falhou, false);
  assert.match(result.linhas.join(), /fora do conteúdo: folha 9 \(Resultado\)/);
});

test("check aponta a linha que mudou e a tabela que sumiu", () => {
  const changed = record();
  changed.linhas[2].celulas = ["Algo.", "0"];
  const result = compareTables([changed, record({nome: "Sumida", colunas: ["Outra"]})], parseRollTables([book]));
  assert.equal(result.falhou, true);
  assert.match(result.linhas.join("\n"), /Achados \(folha 9\), resultado 6: revisado "Algo\. \| 0", livro "Nada\. \| 0"/);
  assert.match(result.linhas.join("\n"), /Sumida: não encontrada no livro/);
});

test("tabela conferida à mão não falha, mas é avisada", () => {
  const result = compareTables([record({manual: true, colunas: ["Imagem"]})], []);
  assert.equal(result.falhou, false);
  assert.match(result.linhas.join(), /Achados: conferida à mão/);
});

test("tabela que continua na outra metade vira uma só", () => {
  const split = sheet(2, [
    [36, 100, "1d4"], [90, 100, "Coisa"], [36, 120, "1"], [90, 120, "A"], [36, 140, "2"], [90, 140, "B"],
    [456, 108, "1d4"], [510, 108, "Coisa"], [456, 128, "3"], [510, 128, "C"], [456, 148, "4"], [510, 148, "D"]
  ]);
  const tables = parseRollTables([split]);
  assert.equal(tables.length, 1);
  assert.deepEqual(tables[0].linhas.map(r => [r.de, r.celulas[0]]), [[1, "A"], [2, "B"], [3, "C"], [4, "D"]]);
});

test("tabela que recomeça em 1 não é continuação de outra com o mesmo cabeçalho", () => {
  const table = (folha, rows) => sheet(folha, [[36, 100, "1d8"], [90, 100, "Coisa"],
    ...Array.from({length: rows}, (_, i) => [[36, 120 + i * 20, String(i + 1)], [90, 120 + i * 20, "x" + i]]).flat()]);
  assert.deepEqual(parseRollTables([table(1, 4), table(2, 6)]).map(t => [t.folha, t.linhas.length]), [[1, 4], [2, 6]]);
});

test("a chave da faixa mantém o identificador quando o rótulo muda", () => {
  const linhas = [{de: 1, ate: 4, celulas: ["r"]}];
  const make = sufixo => tableDocuments([{nome: "Trabalho", linhas, faixas: [{chave: "a", sufixo, dado: 4, modificador: 0}]}])[0];
  assert.equal(make("um")._id, make("outro")._id);
});
