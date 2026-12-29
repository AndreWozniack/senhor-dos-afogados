import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { npcDocuments, packEntries } from "../tools/lib/npcs.mjs";

const {folders, actors} = npcDocuments();

test("há uma ficha para cada imagem de NPC, e nenhuma sem imagem", () => {
  const images = readdirSync(resolve(import.meta.dirname, "../assets/tokens/npcs")).filter(n => n.endsWith(".webp")).sort();
  assert.deepEqual(actors.map(a => a.img.split("/").at(-1)).sort(), images);
  for (const a of actors) assert.equal(a.prototypeToken.texture.src, a.img);
});

test("cada NPC tem nome próprio, pasta e ataque", () => {
  assert.equal(new Set(actors.map(a => a.name)).size, actors.length);
  for (const a of actors) {
    assert.ok(folders.some(f => f._id === a.folder), a.name);
    assert.ok(a.items.length && a.system.attributes.hp.max > 0, a.name);
  }
});

test("o compêndio não repete chaves e guarda os ataques à parte", () => {
  const entries = packEntries({folders, actors});
  assert.equal(new Set(entries.map(([key]) => key)).size, entries.length);
  const keys = new Set(entries.map(([key]) => key));
  for (const a of actors) for (const i of a.items) assert.ok(keys.has(`!actors.items!${a._id}.${i._id}`));
});
