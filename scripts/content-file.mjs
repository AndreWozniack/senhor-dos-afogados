// Formato do arquivo de conteúdo entregue com o suplemento. Sem dependência do Foundry.
export const ID = "senhor-dos-afogados";
export const FORMAT = 1;
const TYPES = ["Actor", "Item", "JournalEntry", "RollTable"];

// Nome do compêndio do mundo que recebe cada parte do conteúdo.
export const packName = name => "sda-" + name;

export function readContentFile(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("O arquivo não é um JSON válido. Baixe-o de novo.");
  }
  if (data?.modulo !== ID || !Array.isArray(data.packs)) throw new Error("Este não é o arquivo de conteúdo de O Senhor dos Afogados.");
  if (data.formato > FORMAT) throw new Error("Este arquivo pede uma versão mais nova do módulo. Atualize o módulo e tente de novo.");
  for (const pack of data.packs) {
    const valid = /^[a-z-]+$/.test(pack.name) && pack.label && TYPES.includes(pack.type) && Array.isArray(pack.documents)
      && pack.documents.every(d => /^[A-Za-z0-9]{16}$/.test(d?._id) && d.name);
    if (!valid) throw new Error("O arquivo de conteúdo está incompleto. Baixe-o de novo.");
  }
  return data;
}

// O que sai do compêndio antes de gravar: o que será regravado e o que veio de uma importação anterior.
export function staleIds(existing, imported = [], incoming = []) {
  const ours = new Set([...imported, ...incoming]);
  return existing.filter(id => ours.has(id));
}
