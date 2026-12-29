import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readdir, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { toDocuments } from "../tools/lib/documents.mjs";
import { fixture } from "./fixtures.mjs";

const docs = toDocuments(fixture());
const tail = uuid => uuid.split(".").at(-1);
const root = resolve(import.meta.dirname, "..");

test("npc leva ataques e habilidades embutidos", () => {
  const actor = docs.criaturas[0];
  assert.equal(actor.type, "NPC");
  assert.equal(actor.system.abilities.str.mod, -2);
  assert.equal(actor.system.abilities.wis.mod, 0);
  assert.equal(actor.system.attributes.ac.value, 11);
  assert.deepEqual(actor.items.map(i => i.type), ["NPC Attack", "NPC Feature"]);
  assert.equal(actor.items[0].system.attack.num, 2);
  assert.equal(actor.items[0].system.damage.value, "1d4");
  assert.equal(actor.prototypeToken.actorLink, false);
});

test("usaFicha copia estatísticas e mantém o nome", () => {
  const [original, copy] = docs.criaturas;
  assert.equal(copy.name, "Bicho Copiado");
  assert.equal(copy.system.attributes.hp.max, original.system.attributes.hp.max);
  assert.match(copy.system.notes, /Primo do outro/);
  assert.notEqual(copy._id, original._id);
  assert.notEqual(copy.items[0]._id, original.items[0]._id);
});

test("navio vira embarcação com Casco cheio", () => {
  const ship = docs.criaturas[2];
  assert.equal(ship.type, "senhor-dos-afogados.embarcacao");
  assert.equal(ship.system.hull, 9);
  assert.equal(ship.system.hullMax, 9);
  assert.equal(ship.system.sailPace, 4);
  assert.match(ship.system.description, /Sem vela reserva/);
});

test("armas de uma e duas mãos usam a mesma munição", () => {
  const [one, two] = docs.armas.filter(i => i.type === "Weapon");
  assert.equal(one.system.damage.oneHanded, "d4");
  assert.equal(two.system.handedness, "2h");
  assert.equal(two.system.damage.oneHanded, "");
  assert.equal(two.system.damage.twoHanded, "d10");
  const ammo = docs.armas.find(i => i.type === "Basic");
  assert.equal(ammo.system.isAmmunition, true);
  assert.equal(ammo.system.slots.per_slot, 8);
  // O sistema casa a munição pelo nome do item em forma de slug.
  assert.equal(one.system.ammoClass, "dardos-de-teste");
});

test("equipamento vira item comum, sem munição nem espaço", () => {
  const strap = docs.armas.find(i => i.name === "Correia de Teste");
  assert.equal(strap.type, "Basic");
  assert.equal(strap.system.isAmmunition, undefined);
  assert.equal(strap.system.cost.gp, 4);
  assert.equal(strap.system.slots.slots_used, 0);
});

test("classe aponta para documentos que existem", () => {
  const cls = docs.classes[0];
  const ids = new Set([...docs.talentos, ...docs.armas].map(i => i._id));
  assert.equal(cls.system.talents.length, 1);
  for (const uuid of cls.system.talents) assert.ok(ids.has(tail(uuid)));
  assert.equal(tail(cls.system.classTalentTable), docs["talentos-tabelas"][0]._id);
  assert.deepEqual(cls.system.weapons, [
    "Compendium.shadowdark.gear.Item.C3mc5OlKPSJNMrng",
    "Compendium.world.sda-armas.Item." + docs.armas[0]._id
  ]);
  assert.deepEqual(cls.system.titles[0], {from: 1, to: 2, lawful: "Aprendiz", chaotic: "Intrometido", neutral: "Curioso"});
});

test("tabela de talentos concede os talentos por faixa", () => {
  const table = docs["talentos-tabelas"][0];
  assert.equal(table.formula, "2d6");
  assert.deepEqual(table.results.map(r => [r.range, r.weight]),
    [[[2, 2], 1], [[3, 6], 4], [[7, 9], 3], [[10, 11], 2], [[12, 12], 1]]);
  const talents = new Set(docs.talentos.map(t => t._id));
  for (const result of table.results) assert.ok(talents.has(tail(result.documentUuid)));
});

test("deus vira item que a ficha de personagem lista", () => {
  const [deity] = docs.deuses;
  assert.equal(deity.type, "Deity");
  assert.equal(deity.name, "Deus de Teste");
  assert.deepEqual(deity.system, {alignment: "chaotic", description: "<p>Cuida dos testes.</p>"});
});

test("texto do conteúdo é escapado", () => {
  const content = fixture();
  content.criaturas[0].descricao = "Um <script> & outro.\n\nSegundo parágrafo.";
  assert.equal(toDocuments(content).criaturas[0].system.notes, "<p>Um &lt;script&gt; &amp; outro.</p><p>Segundo parágrafo.</p>");
});

test("build com conteúdo inválido falha sem tocar em dist/", async () => {
  const dir = await mkdtemp(join(tmpdir(), "sda-"));
  const bad = fixture();
  bad.criaturas.push(structuredClone(bad.criaturas[0]));
  for (const [name, data] of Object.entries(bad)) await writeFile(join(dir, name + ".json"), JSON.stringify(data));
  const stamp = async () => {
    const packs = join(root, "dist");
    const files = await readdir(packs, {recursive: true}).catch(() => []);
    return Promise.all(files.sort().map(async f => f + ":" + (await stat(join(packs, f))).mtimeMs));
  };
  const before = await stamp();
  const run = spawnSync(process.execPath, [join(root, "tools", "build-content.mjs")], {env: {...process.env, SDA_CONTENT: dir}, encoding: "utf8"});
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /repetido/);
  assert.deepEqual(await stamp(), before);
});

test("tabela de talentos tem o nome que a ficha de classe do sistema procura", () =>
  assert.match(docs["talentos-tabelas"][0].name, /^Class Talents: Testador$/));
