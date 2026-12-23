# Conteúdo jogável: classes, armas e criaturas

## Intenção
Transformar o que hoje é só texto de diário em documentos jogáveis do Shadowdark, para
fazer playtest de uma sessão inteira (a aventura inicial).

## Objetivos
- Classes Mosqueteiro e Oráculo: item Class, talentos (Talent), tabela de talentos 2d6 e títulos.
- Armas de fogo pessoais (Weapon) e munição.
- Todas as criaturas do capítulo Bestiário como atores NPC, com ataques e habilidades.
- Detectar quando o livro muda e o módulo ficou desatualizado.

## Fora do escopo
- Automação de regras de classe e de arma (recarga, habilidades, bônus de talento como
  efeito ativo). O texto fica no item e a mesa aplica.
- Combate naval, ficha do Figma, cenas, mapas e tokens com arte.
- Navios-criatura que já existam como Embarcação não são duplicados.

## Anti-objetivos
- Publicar texto, fichas ou números do livro no repositório público.
- Extração automática sobrescrever um dado revisado.

## Abordagens consideradas
1. Arquivos de dados transcritos e revisados: confiável, atualização manual.
2. Extração automática do livro: acompanha mudanças, frágil com várias colunas.
3. Criar à mão no Foundry: sem código, difícil de versionar.

Escolhida: **1 + 2**. A extração gera o primeiro rascunho e depois serve de conferência.
Os arquivos revisados mandam.

## Desenho
- `content/` (ignorado pelo git público): `classes.json`, `itens.json`, `criaturas.json`.
  Tem um git local próprio, sem remoto, para haver histórico.
- `tools/extract-content.mjs`: lê o PDF da edição (`SDA_PDF`), separa as colunas
  (`pdftotext` com recorte; cada folha tem duas páginas de duas colunas) e grava o
  resultado em `.build/extraido/`.
- `npm run draft`: cria em `content/` só o que ainda não existe.
- `npm run check`: extrai de novo e lista, por criatura/item e campo, o que difere de
  `content/`, além do que sumiu ou apareceu. Nunca altera `content/`. Diferença
  intencional é marcada no registro com `"ignorar": ["campo"]`. Bloco que o extrator
  não conseguir ler é listado como não lido, nunca descartado em silêncio.
- `npm run build`: passa a gerar também os compêndios de classes, itens, tabelas de
  talentos e criaturas a partir de `content/`. IDs estáveis por nome, como os atuais.
- Jogadores veem classes, talentos e armas. Criaturas são só do Mestre.
- Armas e armaduras que já existem no sistema são referenciadas, não copiadas.

## Restrições
Foundry V14, Shadowdark 4.1.3, Node 24. `pdftotext` (poppler) só para `draft` e `check`.

## Pronto quando
- `npm test` passa com exemplos inventados (sem dados do livro) e, se `content/` existir,
  valida campos obrigatórios e referências entre documentos.
- Toda ficha foi conferida contra a página do PDF.
- `npm run check` termina sem diferenças não marcadas.
- No Foundry: criar um personagem de cada classe, rolar na tabela de talentos, atacar
  com cada arma e com uma criatura.
- Versão do módulo 0.2.0.

## A cargo de quem implementa
Formato exato dos JSON, divisão do código e mapeamento de campos para o sistema.
