import test from "node:test";
import assert from "node:assert/strict";
import { parseCreatures, parseWeapons, parseTalents } from "../tools/lib/parse.mjs";
import { joinPages, parseBoxes } from "../tools/lib/pdf.mjs";

// Folhas inventadas. Cada linha: [x, y, altura, texto]; a altura maior marca um nome.
const sheet = (folha, lines) => ({folha, width: 840, linhas: lines.map(([x, y, h, text]) => ({x, y, h, text}))});
const column = (x, rows) => rows.map(([y, text, h = 11]) => [x, y, h, text]);

const creature = sheet(5, column(36, [
  [109, "Bicho de Teste", 17], [142, "Um bicho"], [158, "pequeno."],
  [190, "CA 11, PV 7, ATQ 2 garras +1 (1d4)"], [206, "ou cuspe –1 (1d6, Longe), MV"],
  [222, "dobro do próximo na água, FOR −2,"], [238, "DES +1, CON +0, INT -"], [254, "3, SAB +0, CAR +0, AL O,"], [270, "NV 2."],
  [294, "Teimoso. Não recua"], [310, "nunca."], [334, "Ruidoso. Grita."]
]));

test("ficha quebrada em linhas, com menos tipográfico", () => {
  const {criaturas, naoLidos} = parseCreatures([creature]);
  const [c] = criaturas;
  assert.equal(c.nome, "Bicho de Teste");
  assert.equal(c.descricao, "Um bicho pequeno.");
  assert.deepEqual([c.ca, c.pv, c.nivel, c.folha], [11, 7, 2, 5]);
  assert.deepEqual(c.atributos, {for: -2, des: 1, con: 0, int: -3, sab: 0, car: 0});
  assert.deepEqual(c.ataques.map(a => [a.nome, a.vezes, a.bonus, a.dano, a.alcance[0]]),
    [["garras", 2, 1, "1d4", "close"], ["cuspe", 1, -1, "1d6", "far"]]);
  assert.equal(c.alinhamento, "lawful");
  assert.equal(c.movimento, "doubleNear");
  assert.equal(c.notaMovimento, "na água");
  assert.deepEqual(c.habilidades, [{nome: "Teimoso", texto: "Não recua nunca."}, {nome: "Ruidoso", texto: "Grita."}]);
  assert.deepEqual(naoLidos, []);
});

test("duas colunas não se misturam e o nome em caixa alta é normalizado", () => {
  const two = sheet(6, [
    ...column(36, [[36, "O BICHO DO FOSSO", 16], [190, "CA 17, PV 41, ATQ 1 ferrolho +3 (1d8), MV"], [206, "próximo, FOR +2, DES -1, CON +4,"], [222, "INT -2, SAB +1, CAR +3, AL N, NV 7."]]),
    ...column(456, [[36, "OUTRO", 16], [190, "CA 12, PV 5, ATQ 1 ferrão +2 (1d6), MV"], [206, "próximo, FOR +1, DES +0, CON +0,"], [222, "INT +0, SAB +0, CAR +0, AL C, NV 1."]])
  ]);
  const {criaturas} = parseCreatures([two]);
  assert.deepEqual(criaturas.map(c => [c.nome, c.ca, c.alinhamento]), [["O Bicho do Fosso", 17, "neutral"], ["Outro", 12, "chaotic"]]);
});

test("tabela de navio", () => {
  const ship = sheet(7, [
    [103, 30, 37, "Barco Assombrado"], [36, 108, 11, "Um barco."],
    [93, 267, 17, "Barco Teste"], [36, 297, 11, "Atributo"], [95, 297, 11, "Valor"],
    [37, 313, 11, "CA"], [96, 313, 11, "11"], [37, 330, 11, "Casco"], [96, 330, 11, "9"],
    [37, 347, 11, "Manobra"], [96, 347, 11, "-1"], [37, 364, 11, "Ritmo"], [96, 364, 11, "4"],
    [37, 381, 11, "Tripulação"], [96, 379, 14, "3 Ratos / 2-8"], [37, 398, 11, "Carga"], [96, 398, 11, "3"],
    [37, 415, 11, "Montagens"], [96, 415, 11, "1"], [37, 432, 11, "Porte"], [96, 432, 11, "Menor"],
    [218, 300, 11, "Sem vela reserva."]
  ]);
  const [s] = parseCreatures([ship]).criaturas;
  assert.deepEqual([s.tipo, s.nome, s.ca, s.casco, s.manobra, s.ritmo, s.crewMin, s.crewMax, s.carga, s.montagens, s.porte],
    ["navio", "Barco Teste", 11, 9, -1, 4, 2, 8, 3, 1, "Menor"]);
  assert.equal(s.descricao, "Um barco.");
  assert.match(s.notas, /3 Ratos/);
  assert.match(s.notas, /Sem vela reserva/);
});

test("folha sem texto e ficha não reconhecida são relatadas", () => {
  const {naoLidos} = parseCreatures([
    sheet(8, []),
    sheet(9, column(36, [[100, "Solto. Zangado, ATQ 1 cauda +9 (1d12)."]]))
  ]);
  assert.deepEqual(naoLidos.map(n => n.folha), [8, 9]);
  assert.match(naoLidos[0].motivo, /sem texto/);
  assert.match(naoLidos[1].motivo, /não reconhecida/);
});

test("linha de arma com células separadas", () => assert.deepEqual(
  parseWeapons([sheet(1, [[36, 670, 11, "Arma"], [180, 670, 11, "PO"], [250, 670, 11, "Dano"], [320, 670, 11, "Alcance"], [390, 670, 11, "Mãos Espaços"],
    [36, 690, 11, "Zarabatana"], [180, 690, 11, "3"], [250, 690, 11, "1d4"], [320, 690, 11, "Perto"], [392, 690, 11, "1"], [405, 690, 11, "1"]])]),
  [{nome: "Zarabatana", po: 3, dano: "d4", alcance: "near", maos: 1, espacos: 1, folha: 1}]));

test("tabela de talentos", () => assert.deepEqual(
  parseTalents([sheet(1, column(456, [[50, "TALENTOS DO TESTADOR", 17], [90, "2d6 Efeito"], [110, "2 Sorte grande"], [130, "3-6 Sorte pequena"], [150, "12 Escolha um"], [200, "TÍTULOS", 17], [230, "1-2 Aprendiz"]]))]),
  [{classe: "Testador", folha: 1, talentos: [{de: 2, ate: 2, texto: "Sorte grande"}, {de: 3, ate: 6, texto: "Sorte pequena"}, {de: 12, ate: 12, texto: "Escolha um"}]}]));

test("saída do pdftotext vira folhas com linhas", () => {
  const xml = `<doc><page width="840.0" height="595.0"><flow><block><line xMin="36.0" yMin="100.0" xMax="90.0" yMax="111.0"><word xMin="36" yMin="100" xMax="50" yMax="111">Sal</word><word xMin="52" yMin="100" xMax="90" yMax="111">&amp;amp;</word></line></block></flow></page><page width="840.0" height="595.0"></page></doc>`.replace("&amp;amp;", "&amp;");
  assert.deepEqual(parseBoxes(xml), [
    {folha: 1, width: 840, palavras: [{x: 36, x1: 50, y: 100, text: "Sal"}, {x: 52, x1: 90, y: 100, text: "&"}],
      linhas: [{x: 36, y: 100, h: 11, text: "Sal &"}]},
    {folha: 2, width: 840, palavras: [], linhas: []}
  ]);
});

test("habilidades continuam depois do subtítulo de combate naval", () => {
  const rows = [[36, "Bicho Naval", 17], [70, "CA 11, PV 7, ATQ 1 cauda +1 (1d4), MV"], [86, "próximo, FOR +0, DES +0, CON +0,"],
    [102, "INT +0, SAB +0, CAR +0, AL N, NV 1."], [130, "COMBATE NAVAL", 16], [160, "Investida. Bate no casco."],
    [200, "OUTRA SEÇÃO", 16], [230, "Aviso. Não é deste bicho."]];
  const [c] = parseCreatures([sheet(5, column(36, rows))]).criaturas;
  assert.deepEqual(c.habilidades, [{nome: "Investida", texto: "Bate no casco."}]);
});

test("palavra partida no hífen volta a ser uma só", () => {
  const rows = [[36, "Bicho Manso", 17], [70, "Quem chega perto aproxima-"], [86, "se devagar."],
    [110, "CA 11, PV 7, ATQ 1 garra +1 (1d4), MV"], [126, "próximo, FOR +0, DES +0, CON +0,"], [142, "INT +0, SAB +0, CAR +0, AL N, NV 1."]];
  const [c] = parseCreatures([sheet(5, column(36, rows))]).criaturas;
  assert.equal(c.descricao, "Quem chega perto aproxima-se devagar.");
});

const attacks = text => parseCreatures([sheet(5, column(36, [[36, "Bicho Arisco", 17], [70, `CA 11, PV 7, ATQ ${text}, MV`],
  [86, "próximo, FOR +0, DES +0, CON +0,"], [102, "INT +0, SAB +0, CAR +0, AL N, NV 1."]]))]);
const only = text => attacks(text).criaturas[0].ataques.map(a => [a.nome, a.dano, a.alcance, a.especial]);

test("nada dentro dos parênteses do ataque se perde", () => {
  assert.deepEqual(only("1 garra +1 (1d4 + 2)"), [["garra", "1d4+2", ["close"], ""]]);
  assert.deepEqual(only("1 garra +1 (1d4 – 1)"), [["garra", "1d4-1", ["close"], ""]]);
  assert.deepEqual(only("1 funda +1 (1d6, Perto/Longe)"), [["funda", "1d6", ["near", "far"], ""]]);
  assert.deepEqual(only("1 garra +1 (1d6 mais lodo)"), [["garra", "1d6", ["close"], "mais lodo"]]);
  assert.deepEqual(only("1 garra +1 (3)"), [["garra", "3", ["close"], ""]]);
  assert.deepEqual(only("2 garras +1 (1d10 cada)"), [["garras", "1d10", ["close"], ""]]);
});

test("ataques separados por vírgula não viram texto especial", () => {
  assert.deepEqual(only("1 garra +1 (1d4), 1 cauda +2 (1d6)").map(a => a[0]), ["garra", "cauda"]);
  assert.equal(attacks("1 garra +1 (1d4) depois cauda-longa +2 (1d6)").naoLidos.length, 1);
});

test("linha de arma que não se lê é relatada e não esconde as seguintes", () => {
  const rows = [["Arma PO Dano Alcance Mãos Espaços", 670], ["Trombone 4 2d6 Perto 1 1", 690], ["Zarabatana 3 1d4 Perto 1 1", 710]];
  const naoLidos = [];
  const weapons = parseWeapons([sheet(1, rows.map(([text, y]) => [36, y, 11, text]))], naoLidos);
  assert.deepEqual(weapons.map(w => w.nome), ["Zarabatana"]);
  assert.equal(naoLidos.length, 1);
  assert.match(naoLidos[0].motivo, /arma não reconhecida: Trombone/);
});

test("deslocamento escrito com Perto, como na v0.3", () => {
  const move = mv => {
    const {movimento, notaMovimento} = parseCreatures([sheet(1, [[36, 36, 17, "Bicho"], [36, 70, 11, `CA 11, PV 7, ATQ 1 garra +1 (1d4), MV ${mv},`],
      [36, 86, 11, "FOR +0, DES +0, CON +0,"], [36, 102, 11, "INT +0, SAB +0, CAR +0, AL N, NV 1."]])]).criaturas[0];
    return [movimento, notaMovimento];
  };
  assert.deepEqual(move("Perto"), ["near", ""]);
  assert.deepEqual(move("Perto x2 na água"), ["doubleNear", "na água"]);
  assert.deepEqual(move("Perto ou Perto x2 na água"), ["near", "ou Perto x2 na água"]);
});

test("páginas soltas viram folhas de duas páginas", () => {
  const page = folha => ({folha, width: 420, palavras: [{x: 36, x1: 60, y: 40, text: "p" + folha}], linhas: [{x: 36, y: 40, h: 11, text: "p" + folha}]});
  const sheets = joinPages([1, 2, 3].map(page));
  assert.deepEqual(sheets.map(s => [s.folha, s.width, s.linhas.map(l => [l.x, l.text])]),
    [[1, 840, [[456, "p1"]]], [2, 840, [[36, "p2"], [456, "p3"]]]]);
  const spread = [{...page(1), width: 840}];
  assert.equal(joinPages(spread), spread);
});
