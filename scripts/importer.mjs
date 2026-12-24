import { ID, packName, readContentFile, staleIds } from "./content-file.mjs";

const {DialogV2} = foundry.applications.api;
const {CompendiumCollection} = foundry.documents.collections;
const HIDDEN = {GAMEMASTER: "OWNER", ASSISTANT: "OWNER", TRUSTED: "NONE", PLAYER: "NONE"};

async function contentFolder() {
  return game.folders.find(f => f.type === "Compendium" && f.getFlag(ID, "conteudo"))
    ?? getDocumentClass("Folder").create({name: "O Senhor dos Afogados", type: "Compendium", flags: {[ID]: {conteudo: true}}});
}

async function openPack({name, label, type, hidden}) {
  const existing = game.packs.get("world." + packName(name));
  if (existing) return existing;
  const pack = await CompendiumCollection.createCompendium({name: packName(name), label, type});
  if (hidden) await pack.configure({ownership: HIDDEN});
  await pack.setFolder(await contentFolder());
  return pack;
}

// Confere todos os registros antes de mexer em qualquer compêndio.
function validate(packs) {
  for (const {label, type, documents} of packs) {
    const cls = getDocumentClass(type);
    for (const data of documents) {
      try {
        new cls(foundry.utils.deepClone(data), {strict: true});
      } catch (error) {
        throw new Error(`${label}: "${data.name}" não é aceito por esta versão do Foundry ou do sistema. Nada foi alterado.`, {cause: error});
      }
    }
  }
}

export async function importContent(text) {
  const {packs} = readContentFile(text);
  validate(packs);

  const progress = ui.notifications.info("Importando conteúdo…", {progress: true});
  try {
    for (const [i, entry] of packs.entries()) {
      progress.update({pct: i / packs.length, message: "Importando " + entry.label + "…"});
      const pack = await openPack(entry);
      const cls = getDocumentClass(entry.type);
      const ids = entry.documents.map(d => d._id);
      const imported = game.settings.get(ID, "conteudoImportado");
      await pack.configure({locked: false});
      try {
        const index = await pack.getIndex();
        const stale = staleIds([...index.keys()], imported[entry.name], ids);
        if (stale.length) await cls.deleteDocuments(stale, {pack: pack.collection});
        await cls.createDocuments(entry.documents, {pack: pack.collection, keepId: true, keepEmbeddedIds: true});
        await game.settings.set(ID, "conteudoImportado", {...imported, [entry.name]: ids});
      } finally {
        await pack.configure({locked: true});
      }
    }
    progress.update({pct: 1, message: "Conteúdo importado. Veja a aba Compêndios."});
  } catch (error) {
    progress.remove();
    throw error;
  }
}

class ContentImporter extends DialogV2 {
  static DEFAULT_OPTIONS = {
    window: {title: "Importar conteúdo — O Senhor dos Afogados"},
    position: {width: 480},
    content: `<p>Escolha o arquivo <strong>conteudo.json</strong> que veio com o suplemento.</p>
      <input type="file" name="arquivo" accept=".json,application/json" required>
      <p class="hint">Os compêndios são criados neste mundo. Ao importar de novo, os registros importados antes são
      substituídos, inclusive os que você alterou no compêndio. Fichas já levadas para o mundo não mudam.</p>`,
    buttons: [{
      action: "importar", label: "Importar", icon: "fa-solid fa-file-import", default: true,
      callback: async (event, button) => {
        const file = button.form.elements.arquivo.files[0];
        if (!file) return;
        try {
          await importContent(await file.text());
        } catch (error) {
          console.error(error);
          ui.notifications.error(error.message, {permanent: true});
        }
      }
    }]
  };
}

export function registerImporter() {
  game.settings.register(ID, "conteudoImportado", {scope: "world", config: false, type: Object, default: {}});
  game.settings.registerMenu(ID, "importarConteudo", {
    name: "Conteúdo do suplemento",
    label: "Importar conteúdo",
    hint: "Classes, armas, criaturas, embarcações, tabelas e texto do livro, a partir do arquivo que acompanha o suplemento.",
    icon: "fa-solid fa-file-import", type: ContentImporter, restricted: true
  });
}
