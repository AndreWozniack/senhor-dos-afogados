# Conteúdo jogável Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Classes, armas de fogo e criaturas do livro como documentos jogáveis do Shadowdark no módulo.

**Architecture:** `content/*.json` (revisado, fora do git público) é a fonte; `tools/build-content.mjs` o converte em compêndios. `tools/extract-content.mjs` lê o PDF para criar rascunhos e apontar divergências, sem nunca alterar o que foi revisado.

**Tech Stack:** Node 24 ESM, `node:test`, `@foundryvtt/foundryvtt-cli` 3.0.5, `pdftotext` (poppler). Sem dependências novas.

**Spec:** `docs/superpowers/specs/2026-12-23-conteudo-jogavel-design.md`

## Global Constraints

- Foundry V14, Shadowdark 4.1.3, Node 24. Versão final do módulo: `0.2.0`.
- O repositório é público: nenhum texto, ficha, número ou nome de criatura do livro em arquivo versionado. Testes usam dados inventados.
- `content/` e `packs/` no `.gitignore`. `content/` tem git local próprio, sem remoto.
- `draft` e `check` nunca sobrescrevem um registro existente em `content/`.
- Criaturas e navios: só o Mestre (`PLAYER: NONE`, `TRUSTED: NONE`). Classes, talentos, tabelas de talentos e armas: visíveis aos jogadores.
- IDs: `id(chave)` = 16 primeiros hex do SHA-256 da chave em NFC (função que já existe).
- Sem automação de regras (sem Active Effects, sem macros).
- Commits locais. `git push` só com OK do André.
- Todo commit termina com `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.

## Review Focus

1. Layout do livro muda e o extrator acha zero fichas: `check` deve falhar, nunca dizer "sem diferenças". (Task 4)
2. `draft` rodado de novo depois de revisão manual: nada é sobrescrito. (Task 4)
3. `SDA_PDF` ausente/errado ou `pdftotext` não instalado: erro claro, `content/` intacto. (Task 4)
4. Sinal de menos tipográfico (`–`, `−`) e ficha quebrada em várias linhas: valores corretos, nunca positivos por engano. (Task 3)
5. Dois registros com o mesmo nome, ou referência a arma inexistente: `build` falha antes de tocar em `packs/`. (Task 1)

## Revisão de 23-12: o livro ainda vai ganhar aventuras

Novas aventuras deslocam folhas e podem renumerar capítulos. Vale o que está aqui quando divergir das tarefas 3 a 5:

- `parseCreatures` procura fichas em **todas** as folhas, sem depender de número de capítulo. Criaturas de aventura também viram atores.
- `naoLidos`: folha sem texto extraível, ou com mais marcas `ATQ` do que fichas reconhecidas.
- Navios com nome de modelo do catálogo não são extraídos.
- `fontes.json` = `{folhas: [sha256]}` do texto sem números de página e sem linhas `CAPÍTULO n`. Folha é "nova ou alterada" se o hash não está na lista, em qualquer posição.
- Registro revisado sem par extraído falha, salvo se tiver `"manual": true`.

## Dados de referência

PDF: folhas de 839 x 595 pt, quatro colunas de 210 pt. Folhas do PDF: classes 9–10, armas 11, bestiário entre os títulos `CAPÍTULO 9` e `CAPÍTULO 10` (hoje 62–73). Algumas folhas são imagem (hoje a 71) e não têm texto extraível.

Itens do sistema (`Compendium.shadowdark.gear.Item.<id>`): dagger `C3mc5OlKPSJNMrng`, shortsword `KQTWQwznjK80gVEU`, longsword `ZPUhNMmwXXrtbCXi`, staff `9eTpsuEuzL3Vaxge`, sling `FWgFPQDKkBiTMYhd`, leather `EoTEHXApVDS7rHfw`, chainmail `DeqtKQQzI6HTYvV0`.

Termos: MV "próximo" → `near`; "dobro do próximo" → `doubleNear`. Alcance "Adjacente" → `close`, "Perto" → `near`, "Longe" → `far`; ataque sem alcance escrito → `close`. AL "O" → `lawful`, "N" → `neutral`, "C" → `chaotic`.

## Formato de `content/`

```
criaturas.json: Criatura[]
  npc:   {tipo:"npc", nome, folha, descricao, ca, pv, ataques:[{nome, vezes, bonus, dano, alcance:[..], especial}],
          movimento, notaMovimento, atributos:{for,des,con,int,sab,car}, alinhamento, nivel,
          habilidades:[{nome, texto}], usaFicha?, ignorar?:[campo]}
  navio: {tipo:"navio", nome, folha, descricao, ca, casco, manobra, ritmo, crewMin, crewMax,
          carga, montagens, porte, notas, ignorar?}
itens.json: {armas:[{nome, po, dano:"d8", alcance, maos:1|2, espacos, descricao, folha, ignorar?}],
             municao:{nome, quantidade, espacos, po, descricao}}
classes.json: [{nome, folha, descricao, pv:"d6", armas:[Ref], armaduras:[Ref],
                habilidades:[{nome, texto}], talentos:[{de, ate, texto}],
                titulos:[{de, ate, ordeiro, caotico, neutro}], ignorar?}]
fontes.json: {folhas:{"<n>": sha256 do texto da folha}}
Ref = "sistema:<chave da lista acima>" | "modulo:<nome da arma>"
```

`usaFicha` é o nome de outro npc: o registro só traz `nome`, `folha`, `descricao`, `usaFicha`; o build copia os demais campos.

---

### Task 1: Carregar e validar `content/`

**Files:** Create `tools/lib/content.mjs`, `tools/lib/ids.mjs`; Test `tests/content.test.mjs`; Modify `tools/build-content.mjs` (importar `id`), `.gitignore` (`content/`).

**Interfaces — Produces:** `id(key: string): string`; `validateContent({criaturas, itens, classes}): string[]` (lista de erros, vazia se válido); `loadContent(dir: string): Promise<{criaturas, itens, classes}>` (lança se faltar arquivo, mensagem cita `npm run draft`).

- [ ] **Step 1: Teste que falha** (fixture inventada exportada de `tests/fixtures.mjs`)

```js
test("conteúdo válido não tem erros", () => assert.deepEqual(validateContent(fixture()), []));
test("nome repetido é erro", () => {
  const c = fixture(); c.criaturas.push(structuredClone(c.criaturas[0]));
  assert.match(validateContent(c).join("\n"), /repetido.*Bicho de Teste/);
});
test("referência inexistente é erro", () => {
  const c = fixture(); c.classes[0].armas.push("modulo:Nada");
  assert.match(validateContent(c).join("\n"), /modulo:Nada/);
});
test("campo obrigatório ausente é erro", () => {
  const c = fixture(); delete c.criaturas[0].pv;
  assert.match(validateContent(c).join("\n"), /Bicho de Teste.*pv/);
});
test("tabela de talentos precisa cobrir 2 a 12 sem buraco", () => {
  const c = fixture(); c.classes[0].talentos.pop();
  assert.match(validateContent(c).join("\n"), /talentos/);
});
test("conteúdo real, se existir, é válido", {skip: !existsSync("content")}, async () =>
  assert.deepEqual(validateContent(await loadContent("content")), []));
```

- [ ] **Step 2:** `npm test` — FAIL (módulo inexistente).
- [ ] **Step 3:** Implementar as três funções; mover `id` de `build-content.mjs` para `ids.mjs` sem mudar o resultado.
- [ ] **Step 4:** `npm test` — PASS.
- [ ] **Step 5:** Commit `feat: content schema and validation`.

### Task 2: Gerar os compêndios novos

**Files:** Create `tools/lib/documents.mjs`; Modify `tools/build-content.mjs`, `module.json`; Test `tests/documents.test.mjs`.

**Interfaces — Consumes:** Task 1. **Produces:** `toDocuments(content): {criaturas: Actor[], armas: Item[], classes: Item[], talentos: Item[], "talentos-tabelas": RollTable[]}`.

Mapeamento (modelos em `Data/systems/shadowdark/src/models/`):
- npc → Actor `NPC`: `system.attributes.ac.value`, `attributes.hp.{value,max}`, `abilities.{str,dex,con,int,wis,cha}.mod`, `alignment`, `level.value`, `move`, `moveNote`, `notes`; `items` embutidos `NPC Attack` (`attack.num`, `bonuses.attackBonus`, `damage.value`, `damage.special`, `ranges`) e `NPC Feature` (`description`). `prototypeToken.actorLink:false`, `disposition:-1`.
- navio → Actor `senhor-dos-afogados.embarcacao` no mesmo pacote, campos de `ShipModel`; `hull = hullMax = casco`, `sailPace = ritmo`; `notas` vão para `description`.
- arma → Item `Weapon`: `damage.oneHanded` se `maos=1`, senão `twoHanded`; `handedness`, `range`, `type:"ranged"`, `cost.gp`, `slots.slots_used`, `ammoClass:"municao-pessoal"` (slug do nome da munição).
- munição → Item `Basic` no pacote `armas`: `isAmmunition:true`, `quantity`, `slots.per_slot = quantidade`.
- classe → Item `Class`: `hitPoints`, `weapons`, `armor`, `titles` (`lawful/chaotic/neutral/from/to`), `talents` (habilidades → Item `Talent`, `talentClass:"class"`), `classTalentTable`.
- tabela → RollTable `2d6`, resultados `type:"document"` com `documentUuid` de um `Talent` (`talentClass:"level"`), `range:[de,ate]`, `weight = ate-de+1`.
- UUIDs: `Compendium.senhor-dos-afogados.<pacote>.Item.<id>` e `...talentos-tabelas.RollTable.<id>`.

- [ ] **Step 1: Teste que falha**

```js
const d = toDocuments(fixture());
test("npc leva ataques e habilidades embutidos", () => {
  const a = d.criaturas[0];
  assert.equal(a.type, "NPC"); assert.equal(a.system.abilities.str.mod, -2);
  assert.deepEqual(a.items.map(i => i.type), ["NPC Attack", "NPC Feature"]);
});
test("usaFicha copia estatísticas e mantém o nome", () =>
  assert.equal(d.criaturas[1].system.attributes.hp.max, d.criaturas[0].system.attributes.hp.max));
test("arma de duas mãos", () => {
  const w = d.armas.find(i => i.type === "Weapon" && i.system.handedness === "2h");
  assert.equal(w.system.damage.oneHanded, ""); assert.equal(w.system.damage.twoHanded, "d10");
});
test("classe aponta para documentos que existem", () => {
  const c = d.classes[0], ids = new Set([...d.talentos, ...d.armas].map(i => i._id));
  for (const u of c.system.talents) assert.ok(ids.has(u.split(".").at(-1)));
  assert.equal(c.system.classTalentTable.split(".").at(-1), d["talentos-tabelas"][0]._id);
  assert.ok(c.system.weapons.includes("Compendium.shadowdark.gear.Item.C3mc5OlKPSJNMrng"));
});
```

- [ ] **Step 2:** `npm test` — FAIL.
- [ ] **Step 3:** Implementar `toDocuments`.
- [ ] **Step 4:** No `build-content.mjs`: `loadContent` + `validateContent` no início (erro encerra antes de qualquer escrita); incluir os cinco pacotes no laço com coleções `actors`/`items`/`tables` e `items` na lista de embutidos (chave `!actors.items!`). Em `module.json`: cinco pacotes, `system:"shadowdark"`, na pasta existente; ownership conforme Global Constraints; versão `0.2.0` (também em `package.json`).
- [ ] **Step 5:** `npm test` — PASS. Commit `feat: build playable compendia from content`.

### Task 3: Ler o texto do PDF

**Files:** Create `tools/lib/pdf.mjs`, `tools/lib/parse.mjs`; Test `tests/parse.test.mjs`.

**Interfaces — Produces:** `readSheets(pdfPath): Promise<{folha:number, texto:string}[]>` (por folha, colunas concatenadas em ordem: `pdftotext -f n -l n -x {0,210,420,630} -y 0 -W 210 -H 596`); `parseCreatures(sheets): {criaturas: Criatura[], naoLidos: {folha, motivo}[]}`; `parseWeapons(sheets): Arma[]`; `parseTalents(sheets): {classe, talentos}[]`.

`parseCreatures` só olha folhas do capítulo 9. Ficha de texto: parágrafo com `CA n, PV n`; nome = primeira linha do parágrafo (parágrafo = bloco entre linhas em branco). Ficha de navio: tabela `Atributo/Valor`; nome = linha anterior. Folha do capítulo sem nenhuma ficha reconhecida vai para `naoLidos`. `descricao` e `habilidades` entram no rascunho como o texto após a ficha; o revisor separa.

- [ ] **Step 1: Teste que falha** (texto inventado)

```js
const sheet = t => [{folha: 1, texto: "CAPÍTULO 9"}, {folha: 2, texto: t}, {folha: 3, texto: "CAPÍTULO 10"}];
test("ficha quebrada em linhas, com ou e menos tipográfico", () => {
  const [c] = parseCreatures(sheet("Bicho de Teste\nUm bicho.\nCA 11, PV 7, ATQ 2 garra +1 (1d4) ou\ncuspe –1 (1d6, Longe), MV\npróximo, FOR −2, DES +1, CON +0,\nINT –3, SAB +0, CAR +0, AL O,\nNV 2.\n")).criaturas;
  assert.equal(c.nome, "Bicho de Teste"); assert.equal(c.atributos.for, -2); assert.equal(c.atributos.int, -3);
  assert.deepEqual(c.ataques.map(a => [a.nome, a.vezes, a.bonus, a.alcance[0]]), [["garra", 2, 1, "close"], ["cuspe", 1, -1, "far"]]);
  assert.equal(c.alinhamento, "lawful"); assert.equal(c.movimento, "near");
});
test("tabela de navio", () => { /* "Barco Teste\nAtributo\n\nValor\n\nCA\n\n11\n\nCasco\n\n9\n..." → tipo "navio", casco 9, crewMin/crewMax de "3 Ratos/2-8" = 2/8 */ });
test("folha sem ficha é relatada", () => assert.equal(parseCreatures(sheet("Só título")).naoLidos[0].folha, 2));
test("linha de arma", () => assert.deepEqual(
  parseWeapons([{folha: 1, texto: "Arma PO Dano Alcance Mãos Espaços\nZarabatana 3 1d4 Perto 1 1"}])[0],
  {nome: "Zarabatana", po: 3, dano: "d4", alcance: "near", maos: 1, espacos: 1, folha: 1}));
```

- [ ] **Step 2:** `npm test` — FAIL.
- [ ] **Step 3:** Implementar. A tabela de armas e a de talentos ocupam duas colunas: ler essas folhas com `-W 420` (x 0 e 420).
- [ ] **Step 4:** `npm test` — PASS. Commit `feat: parse stat blocks and tables from the PDF`.

### Task 4: `draft` e `check`

**Files:** Create `tools/lib/compare.mjs`, `tools/extract-content.mjs`; Modify `package.json` (`"draft"`, `"check"`), `README.md`; Test `tests/extract.test.mjs`.

**Interfaces — Consumes:** Task 3. **Produces:** `mergeDraft(existing, extracted): Record[]` (só acrescenta nomes novos); `compare(reviewed, extracted, {naoLidos, fontes, folhas}): {linhas: string[], falhou: boolean}`; CLI `node tools/extract-content.mjs draft|check`, PDF em `SDA_PDF`.

Regras: compara só campos presentes no extraído, exceto `descricao`, `texto`, `habilidades`, `folha` e os listados em `ignorar`. Texto corrido é coberto por `fontes.json`: folha cujo hash mudou gera `folha N mudou`. Registro revisado sem par extraído em folha não lida: informa, não falha; em folha lida: falha. Zero criaturas extraídas: falha. `draft` grava `fontes.json` só se não existir; `check --aceitar` regrava os hashes.

- [ ] **Step 1: Teste que falha**

```js
test("draft não sobrescreve revisado", () => assert.deepEqual(
  mergeDraft([{nome: "A", pv: 9}], [{nome: "A", pv: 1}, {nome: "B", pv: 2}]), [{nome: "A", pv: 9}, {nome: "B", pv: 2}]));
test("diferença é listada", () => assert.match(compare([{nome: "A", pv: 9}], [{nome: "A", pv: 1}], vazio).linhas.join(), /A.*pv.*9.*1/));
test("ignorar silencia o campo", () => assert.equal(compare([{nome: "A", pv: 9, ignorar: ["pv"]}], [{nome: "A", pv: 1}], vazio).falhou, false));
test("zero extraídos falha", () => assert.equal(compare([{nome: "A"}], [], vazio).falhou, true));
test("folha alterada falha", () => assert.match(compare([], [{nome: "A"}], {naoLidos: [], fontes: {2: "x"}, folhas: {2: "y"}}).linhas.join(), /folha 2 mudou/));
test("PDF inexistente: sai com erro e não cria content/", () => { /* spawnSync da CLI em cópia temporária com SDA_PDF=/nao/existe: status != 0, stderr cita SDA_PDF, content/ ausente */ });
```

- [ ] **Step 2:** `npm test` — FAIL.
- [ ] **Step 3:** Implementar; `ENOENT` de `pdftotext` vira mensagem "instale o poppler". README: fluxo `draft` → revisar → `check` → `build`.
- [ ] **Step 4:** `npm test` — PASS. Commit `feat: draft and check content against the PDF`.

### Task 5: Transcrever e revisar o conteúdo (local, sem commit público)

**Files:** Create `content/{criaturas,itens,classes,fontes}.json`.

- [ ] **Step 1:** `SDA_PDF="$HOME/Desktop/O Senhor dos Afogados.pdf" npm run draft`.
- [ ] **Step 2:** Conferir cada registro contra a imagem da página (ferramenta Read com `pages`), folha por folha. Completar à mão o que veio em `naoLidos`. Esperado hoje: 28 fichas de criatura (uma delas em folha de imagem), as tabelas de navio do bestiário, 3 armas, 2 classes. Contagem diferente: explicar ao André antes de seguir. Personagens que "utilizam a ficha de" outra entram com `usaFicha`.
- [ ] **Step 3:** `npm run check` e `npm test` sem falhas. Diferença intencional vai em `ignorar`. Erro do próprio livro: não corrigir, listar para o André.
- [ ] **Step 4:** `git -C content init && git -C content add -A && git -C content commit -m "content: reviewed transcription"`.
- [ ] **Step 5:** `git status --porcelain` na raiz não mostra `content/`.

### Task 6: Instalar e testar no Foundry

- [ ] **Step 1:** `npm run build && npm test`.
- [ ] **Step 2:** Com o Foundry fechado, copiar `module.json`, `scripts/`, `templates/`, `styles/`, `lang/`, `packs/` para `~/Library/Application Support/FoundryVTT/Data/modules/senhor-dos-afogados/` (guardar antes uma cópia da pasta instalada).
- [ ] **Step 3:** No mundo de Shadowdark: criar um personagem de cada classe, rolar a tabela de talentos, atacar com as três armas (conferir consumo de munição), importar uma criatura e um navio e atacar; como jogador, não ver o pacote de criaturas.
- [ ] **Step 4:** Atualizar a lista "Conteúdo e fontes" do README sem citar nomes ou números do livro. Commit `docs: playable content in 0.2.0`. Perguntar ao André sobre o `git push`.
