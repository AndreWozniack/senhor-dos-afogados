# O Senhor dos Afogados — Foundry VTT

Módulo em desenvolvimento para Foundry VTT V14 / Shadowdark RPG 4.1.3.

## Playtest local

1. Encerre o Foundry se estiver aberto e copie `module.json`, `scripts/`, `templates/`, `styles/`, `lang/` e `packs/` para `Data/modules/senhor-dos-afogados/` do seu diretório de dados.
2. Abra seu mundo de Shadowdark e ative **O Senhor dos Afogados** em Gerenciar módulos.
3. Abra **Compêndios → O Senhor dos Afogados → Embarcações de Barlavento**.
4. Importe um modelo para o mundo. Ele poderá ser renomeado e terá sua própria ficha.
5. Na ficha provisória, preencha a tripulação, provisões, rumo, risco e destino. Salve as alterações.
6. Inicie uma incursão. Determine o vento e a condição marítima quando necessário. Informe os hexágonos efetivamente percorridos e avance um dia. O relatório é enviado ao Mestre no chat.

Para criar um casco sem partir do catálogo, crie um Ator do tipo Embarcação.
Compartilhe a ficha usando as permissões do Ator. O Mestre executa as ações de navegação.
Os dias são abstratos e independentes do relógio global de jogo; a posição do token no mapa deve ser movimentada pelo Mestre.

## Conteúdo e fontes

- 15 modelos de embarcação, catálogo do capítulo 2.
- 12 diários com os capítulos da edição diagramada de 23/12/2026, preservando o texto extraído para consulta.
- 8 diários de cenário e Atlas do backup Obsidian, privados para o Mestre.
- 17 tabelas, incluindo três faixas de Fama para Contratos e Trabalhos, com o texto do livro (`content/tabelas.json`). `npm run check` compara cada linha com o PDF; Encontros Diurnos, Encontros Noturnos e Canções Lendárias são conferidas à mão.
- Compatível com Dice So Nice: as rolagens da ficha naval vão ao chat como rolagens de verdade. O módulo não altera funções do sistema (não usa libWrapper).

- Classes jogáveis com tabelas de talentos, armas pessoais com munição e fichas de criaturas e embarcações (privadas para o Mestre). Os efeitos de talentos e habilidades são aplicados à mão.

Mapas e aventuras ainda estão representados no conteúdo de referência do manuscrito. Cenas e tokens ocorrerão em versões posteriores.

## Regras implementadas

Ritmo efetivo à vela e a remo, vento, calmaria, modificadores de velame, penalidades de avaria e tripulação reduzida, ancoragem, consumo diário, autonomia, carga ocupada por provisões e materiais, escassez e Moral, contador de encontros e sorteio de encontros diurnos/noturnos. O avanço é limitado ao Ritmo efetivo e pode percorrer menos hexágonos.

O Mestre resolve orientação, rotas, perigos de águas rasas, consequências imediatas de tempestades e correntezas, fome/sede de PJs e motins. Reparos, instalações, combate naval e regras sobrenaturais ainda exigem operação manual. As melhorias de velame têm campos próprios; os outros valores da ficha podem ser ajustados manualmente.

## Desenvolvimento

- `scripts/ship-model.mjs` — modelo de dados do subtipo de Ator `senhor-dos-afogados.embarcacao`.
- `scripts/navigation.mjs` — regras puras de navegação, sem dependência do Foundry.
- `scripts/ship-sheet.mjs` — ações e integração da ficha com o Foundry.
- `templates/ship.hbs` e `styles/ship.css` — interface funcional provisória, a ser substituída pela ficha do Figma.
- `tools/build-content.mjs` — conversor dos backups em documentos LevelDB nativos.
- `packs/` — compêndios instaláveis.

Execute `npm ci`, `npm run build` e `npm test` na raiz do módulo. Node.js 24 ou posterior.
O conversor encontra os backups adjacentes mais recentes pelo nome; use variáveis de ambiente `SDA_OBSIDIAN` e `SDA_EDITION` para selecionar outros diretórios de backup com a mesma estrutura.
A automação de atualização dos compêndios recompila os respectivos documentos de origem; fichas já importadas para a campanha mantêm seu próprio estado.

## Classes, armas e criaturas

Os dados revisados ficam em `content/` (fora deste repositório) e viram compêndios no `npm run build`.
Com `SDA_PDF` apontando para o PDF da edição (requer `pdftotext`, do poppler):

1. `npm run draft` acrescenta a `content/` o que ainda não existe. Nada já revisado é alterado.
2. Revise cada registro contra a página.
3. `npm run check` lista o que o livro tem de diferente. `npm run check -- --aceitar` registra a versão atual das folhas.
4. `npm run build`.

Marque com `"manual": true` o que o extrator não lê (folhas em imagem), com `"ignorar": ["campo"]` uma
diferença intencional e com `"chave"` o nome impresso quando o nome revisado for outro.

## Integração do Figma

A ficha definitiva consumirá o mesmo modelo de dados e ações. Para a composição, os grupos disponíveis são:
Embarcação (CA, Casco, Manobra, Ritmo, Montagens, porte); tripulação (mínimo, capacidade, pessoas vivas, pessoas aptas, marujos, Moral); abastecimento e carga (provisões, materiais, carga, autonomia); navegação (incursão, destino, rumo, vento, condição, perigo, dia e contador de encontros).

## Compêndios

`packs/` não é versionado: contém o texto do livro. É gerado localmente com `npm run build` a partir dos backups.
