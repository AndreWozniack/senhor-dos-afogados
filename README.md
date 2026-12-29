# O Senhor dos Afogados — Foundry VTT

Módulo para Foundry VTT V14 / Shadowdark RPG 4.1.3: ficha de embarcação, navegação e navios que viram pela proa.
O conteúdo do suplemento (classes, armas, criaturas, tabelas e texto) vem num arquivo à parte, entregue com ele.

O Senhor dos Afogados is an independent product published under the Shadowdark RPG Third-Party License and is not affiliated with The Arcane Library, LLC. Shadowdark RPG © 2023 The Arcane Library, LLC.

## Instalar

1. No Setup do Foundry: **Add-on Modules → Install Module**. Cole em **Manifest URL**:
   `https://github.com/AndreWozniack/senhor-dos-afogados/releases/latest/download/module.json`
2. Abra seu mundo de Shadowdark e ative **O Senhor dos Afogados** em Gerenciar módulos.
3. Em **Configurações → O Senhor dos Afogados → Importar conteúdo**, escolha o `conteudo.json` que veio com o suplemento.
   Os compêndios são criados nesse mundo; repita em cada mundo que for usar.

O módulo se atualiza pelo botão Update do Setup. Quando sair um `conteudo.json` novo, importe de novo: os registros
anteriores são trocados, o que você acrescentou aos compêndios fica, e as fichas já levadas para o mundo não mudam.

## Usar

1. Abra **Compêndios → O Senhor dos Afogados → Embarcações de Barlavento**.
2. Importe um modelo para o mundo. Ele poderá ser renomeado e terá sua própria ficha.
3. Na aba **Ficha**, preencha tripulação, provisões, artilharia, postos e porão; na aba **Navegação**, rumo, risco e destino. Cada campo salva sozinho. A aba **Combate** traz a ficha de combate naval do navio.
4. Inicie uma incursão. Determine o vento e a condição marítima quando necessário. Informe os hexágonos efetivamente percorridos e avance um dia. O relatório é enviado ao Mestre no chat.

Para criar um casco sem partir do catálogo, crie um Ator do tipo Embarcação.
Compartilhe a ficha usando as permissões do Ator. O Mestre executa as ações de navegação.
Os dias são abstratos e independentes do relógio global de jogo; a posição do token no mapa deve ser movimentada pelo Mestre.

## Conteúdo e fontes

- 15 modelos de embarcação, catálogo do capítulo 2.
- 14 diários para o Mestre: os capítulos do livro v0.3 (27/12/2026), os apêndices e a Consulta Rápida do Mestre.
- 1 diário com a Consulta Rápida dos jogadores, em compêndio visível para eles.
- 8 diários de cenário e Atlas do backup Obsidian, privados para o Mestre.
- 25 tabelas, incluindo três faixas de Fama para Contratos e Trabalhos e os encontros das aventuras, com o texto do livro (`content/tabelas.json`). `npm run check` compara cada linha com o PDF; Encontros Diurnos, Encontros Noturnos, Canções Lendárias e Contratos e Trabalhos são conferidas à mão.
- Compatível com Dice So Nice: as rolagens da ficha naval vão ao chat como rolagens de verdade. O módulo não altera funções do sistema (não usa libWrapper).

- Os deuses do livro, na lista de divindades da ficha de personagem.
- Classes jogáveis com tabelas de talentos, armas pessoais com munição e fichas de criaturas e embarcações (privadas para o Mestre). Os efeitos de talentos e habilidades são aplicados à mão.

As criaturas já vêm com token próprio (ilustrações em domínio público; veja `assets/tokens`). Para os NPCs do Mestre há 61 tokens genéricos de humanos, elfos, anões, halflings, goblins e meio-orcs: guardas, mercadores, taverneiros e outros. Eles vêm prontos no compêndio **NPCs genéricos**, só para o Mestre: abra a aba Compêndios e arraste para o mapa. As imagens também estão no seletor de arquivos, em `modules/senhor-dos-afogados/assets/tokens/npcs`. As cenas prontas com os mapas das aventuras não fazem parte do módulo.

## Regras implementadas

Ritmo efetivo à vela e a remo, vento, calmaria, modificadores de velame, penalidades de avaria e tripulação reduzida, ancoragem, consumo diário, autonomia, carga ocupada por provisões e materiais, escassez e Moral, contador de encontros e sorteio de encontros diurnos/noturnos. O avanço é limitado ao Ritmo efetivo e pode percorrer menos hexágonos.

O Mestre resolve orientação, rotas, perigos de águas rasas, consequências imediatas de tempestades e correntezas, fome/sede de PJs e motins. Reparos, instalações e regras sobrenaturais ainda exigem operação manual. As melhorias de velame têm campos próprios; os outros valores da ficha podem ser ajustados manualmente.

Na aba **Combate**, os dados do navio são os mesmos da ficha. Dano e alcance de cada bateria saem da tabela de Armas Navais, e o que for escrito por cima prevalece (apague para voltar à conta). A iniciativa rolada no rastreador de combate é 1d20 + Manobra e vai para a ficha. **Novo combate** zera iniciativa, Moral usada e abordagem e recarrega as baterias. Ataques, dano e disputas de abordagem são rolados e anotados à mão.

No grid quadrado, o token de navio (ficha de Embarcação, ou outra ficha marcada com a âncora no menu do token) aponta a proa para onde anda (teclado ou arrasto) em quatro rumos, e as casas ocupadas viram junto: um navio 1×2 rumo leste ocupa 2×1. Ao virar, a proa fica no lugar e o casco segue atrás. A roda do mouse vira 90° por toque. A imagem precisa ter a proa para cima; o token, o comprimento e a largura do navio (ex.: 1×2). A opção **Embarcações giram pela proa** desliga o comportamento.

No mapa de navegação (grid hexagonal ou escala em km), todo navio ocupa um hexágono só, seja qual for o porte. A opção **Embarcações ocupam um hexágono** desliga isso.

A borda da visão e da névoa de guerra é desfocada em todas as cenas. A opção **Borda suave da visão** muda a força (24 por padrão; 0 volta ao padrão do Foundry). O desfoque só existe com o **Modo de Desempenho** de cada jogador em Alto ou Máximo.

## Publicar uma versão

1. Mude `version` e `download` em `module.json` (e `version` em `package.json`), faça o commit e o push.
2. `npm run release` roda os testes e publica a release. Os mestres recebem pelo botão Update.

`npm run release -- --so-zip` só gera `dist/module.zip`, para conferir.

Para testar no servidor antes de publicar, na rede de casa: `npm run deploy` envia o código (depois, F5);
`npm run deploy -- --completo` envia também `module.json` e reinicia o Foundry. O endereço vem de `SDA_HOST=usuario@endereco`, no ambiente ou em `.deploy.env`.

## Desenvolvimento

- `scripts/ship-turn.mjs` — rumos e casas do giro pela proa, sem dependência do Foundry.
- `scripts/ship-model.mjs` — modelo de dados do subtipo de Ator `senhor-dos-afogados.embarcacao`.
- `scripts/navigation.mjs` — regras puras de navegação, sem dependência do Foundry.
- `scripts/ship-sheet.mjs` — ações e integração da ficha com o Foundry.
- `scripts/naval-combat.mjs` e `scripts/naval-layout.mjs` — contas da ficha de combate e posição dos campos sobre `assets/ficha-combate-naval.svg`.
- `templates/ship.hbs`, `templates/field.hbs` e `styles/ship.css` — ficha da embarcação: o desenho em `assets/ficha-embarcacao.svg` com os campos por cima, nas posições de `scripts/ship-layout.mjs`.
- `scripts/importer.mjs` e `scripts/content-file.mjs` — importação e formato do arquivo de conteúdo.
- `tools/build-content.mjs` — converte os backups e `content/` nos arquivos de conteúdo em `dist/`.

Execute `npm ci`, `npm run build` e `npm test` na raiz do módulo. Node.js 24 ou posterior.
O conversor encontra os backups mais recentes pelo nome em `../05 - Backups/Foundry` ou, se ela não existir, na pasta ao lado do módulo (`SDA_BACKUP` aponta outra); use variáveis de ambiente `SDA_OBSIDIAN` e `SDA_EDITION` para selecionar outros diretórios de backup com a mesma estrutura.

## Classes, armas e criaturas

Os dados revisados ficam em `content/` (fora deste repositório) e vão para `dist/conteudo.json` no `npm run build`.
Com `SDA_PDF` apontando para o PDF da edição (requer `pdftotext`, do poppler):

1. `npm run draft` acrescenta a `content/` o que ainda não existe. Nada já revisado é alterado.
2. Revise cada registro contra a página.
3. `npm run check` lista o que o livro tem de diferente. `npm run check -- --aceitar` registra a versão atual das folhas.
4. `npm run build`.

Marque com `"manual": true` o que o extrator não lê (folhas em imagem), com `"ignorar": ["campo"]` uma
diferença intencional e com `"chave"` o nome impresso quando o nome revisado for outro.

## Ficha de embarcação

O desenho (`assets/ficha-embarcacao.svg`) foi gerado do PDF da ficha, com as letras em curvas:

    pdftocairo -svg "Ficha de Embarcacao.pdf" assets/ficha-embarcacao.svg

`assets/ficha-combate-naval.svg` é o quadro "Embarcação 1" do PDF de combate naval, recortado e sem o número.

Se o desenho mudar de lugar algum quadro ou linha, ajuste as medidas em `scripts/ship-layout.mjs` ou `scripts/naval-layout.mjs`. O que não está no desenho (propulsão, velame, tripulação apta, capacidade de carga e navegação) fica na aba **Navegação**.

## Vistas de cima

`assets/topo/*.svg` são os tokens dos navios vistos de cima, proa para cima, desenhados por `node tools/draw-topo.mjs`.

## Tokens das criaturas

`assets/tokens/*.webp` são os retratos e tokens das criaturas, com o nome da ficha sem acento (`capitao-pirata.webp`). O build liga cada ficha à imagem de mesmo nome; sem imagem, fica o ícone do Foundry. Casas ocupadas e o desenho dos navios com nome próprio ficam em `tools/lib/images.mjs`.

As imagens vão no módulo, não no `conteudo.json`: publique a versão do módulo antes de entregar um conteúdo que use imagens novas.

## Tokens genéricos de NPC

`assets/tokens/npcs/<ancestralidade>-<função>.webp` são as imagens do compêndio **NPCs genéricos**. Nomes, pastas e fichas ficam em `tools/lib/npcs.mjs`; `npm run build:npcs` gera `compendios/npcs` (fora do repositório), e `npm run release` faz isso sozinho. É o único compêndio do módulo público: o conteúdo do livro continua no `conteudo.json`. A origem de cada imagem está em `assets/tokens/npcs/creditos.txt`.

## Arquivos de conteúdo

`npm run build` gera, fora do repositório:

- `dist/conteudo.json`: vai com o suplemento.
- `dist/conteudo-mestre.json`: notas pessoais do autor (Obsidian). Não distribuir.
