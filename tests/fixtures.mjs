// Dados inventados: nada aqui vem do livro.
const bicho = {
  tipo: "npc", nome: "Bicho de Teste", folha: 2, descricao: "Um bicho.", ca: 11, pv: 7,
  ataques: [{nome: "garra", vezes: 2, bonus: 1, dano: "1d4", alcance: ["close"], especial: ""}],
  movimento: "near", notaMovimento: "", atributos: {for: -2, des: 1, con: 0, int: -3, sab: 0, car: 0},
  alinhamento: "lawful", nivel: 2, habilidades: [{nome: "Teimoso", texto: "Não recua."}]
};

export function fixture() {
  return structuredClone({
    criaturas: [
      bicho,
      {tipo: "npc", nome: "Bicho Copiado", folha: 2, descricao: "Primo do outro.", usaFicha: "Bicho de Teste"},
      {tipo: "navio", nome: "Barco Teste", folha: 3, descricao: "Um barco.", ca: 11, casco: 9, manobra: -1,
        ritmo: 4, crewMin: 2, crewMax: 8, carga: 3, montagens: 1, porte: "Menor", notas: "Sem vela reserva."}
    ],
    itens: {
      armas: [
        {nome: "Zarabatana", po: 3, dano: "d4", alcance: "near", maos: 1, espacos: 1, descricao: "Sopra.", folha: 1},
        {nome: "Trabuco de Teste", po: 9, dano: "d10", alcance: "far", maos: 2, espacos: 2, descricao: "Atira.", folha: 1}
      ],
      municao: {nome: "Dardos de Teste", quantidade: 8, espacos: 1, po: 2, descricao: "Pontudos."},
      equipamentos: [{nome: "Correia de Teste", po: 4, espacos: 0, folha: 1, descricao: "Segura coisas."}]
    },
    tabelas: [],
    deuses: [{nome: "Deus de Teste", alinhamento: "chaotic", folha: 4, descricao: "Cuida dos testes."}],
    classes: [{
      nome: "Testador", folha: 1, descricao: "Testa coisas.", pv: "d6",
      armas: ["sistema:dagger", "modulo:Zarabatana"], armaduras: ["sistema:leather"],
      habilidades: [{nome: "Olho Vivo", texto: "Vê defeitos."}],
      talentos: [{de: 2, ate: 2, texto: "Sorte grande"}, {de: 3, ate: 6, texto: "Sorte pequena"},
        {de: 7, ate: 9, texto: "Fôlego"}, {de: 10, ate: 11, texto: "Pontaria de teste"}, {de: 12, ate: 12, texto: "Escolha um"}],
      titulos: [{de: 1, ate: 2, ordeiro: "Aprendiz", caotico: "Intrometido", neutro: "Curioso"}]
    }]
  });
}
