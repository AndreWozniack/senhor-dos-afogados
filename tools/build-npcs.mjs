// Gera compendios/npcs, o único compêndio que vai no módulo público.
import { rm, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { ClassicLevel } from "classic-level";
import { npcDocuments, packEntries } from "./lib/npcs.mjs";

const folder = resolve(import.meta.dirname, "../compendios/npcs");
await rm(folder, {recursive: true, force: true});
await mkdir(folder, {recursive: true});
const documents = npcDocuments();
const db = new ClassicLevel(folder, {keyEncoding: "utf8", valueEncoding: "json"});
await db.batch(packEntries(documents).map(([key, value]) => ({type: "put", key, value})));
await db.compactRange("\x00", "\xff");
await db.close();
console.log(`compendios/npcs: ${documents.actors.length} NPCs em ${documents.folders.length} pastas.`);
