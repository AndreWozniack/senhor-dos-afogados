import { FORMAT, ID } from "../../scripts/content-file.mjs";

// Compêndios criados no mundo pelo importador. "hidden" esconde dos jogadores.
const PACKS = {
  embarcacoes: {label: "Embarcações de Barlavento", type: "Actor"},
  regras: {label: "O Senhor dos Afogados — Manuscrito", type: "JournalEntry", hidden: true},
  consulta: {label: "Barlavento — Consulta dos Jogadores", type: "JournalEntry"},
  tabelas: {label: "Barlavento — Tabelas", type: "RollTable", hidden: true},
  criaturas: {label: "Barlavento — Criaturas", type: "Actor", hidden: true},
  classes: {label: "Barlavento — Classes", type: "Item"},
  talentos: {label: "Barlavento — Talentos", type: "Item"},
  "talentos-tabelas": {label: "Barlavento — Tabelas de Talento", type: "RollTable"},
  deuses: {label: "Barlavento — Deuses", type: "Item"},
  armas: {label: "Barlavento — Armas de Fogo", type: "Item"},
  // Notas pessoais do autor: nunca entram no arquivo dos compradores.
  atlas: {label: "Barlavento — Notas do Mestre", type: "JournalEntry", hidden: true, personal: true}
};

export function contentFiles(collections, edition) {
  const file = personal => ({
    modulo: ID, formato: FORMAT, edicao: edition,
    packs: Object.entries(collections).filter(([name]) => !!PACKS[name].personal === personal)
      .map(([name, documents]) => ({name, label: PACKS[name].label, type: PACKS[name].type, hidden: !!PACKS[name].hidden, documents}))
  });
  return {"conteudo.json": file(false), "conteudo-mestre.json": file(true)};
}
