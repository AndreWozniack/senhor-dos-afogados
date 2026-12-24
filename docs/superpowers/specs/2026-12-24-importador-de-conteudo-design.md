# Módulo aberto com importador de conteúdo

Data: 24-12-2026. Caminho escolhido pelo autor: importador.

## Intenção

Oferecer o módulo a quem comprar o suplemento (itch.io, WorldCraft), com atualização pelo botão
Update do Foundry e sem deixar o texto do livro em repositório aberto.

## Caminhos considerados

| Caminho | Ganha | Perde |
|---|---|---|
| Tudo aberto, com licença | atualização de tudo | qualquer um baixa o livro |
| Premium do Foundry | proteção e atualização | contrato, taxa e regras próprias |
| Link com chave em servidor próprio | proteção e atualização | um serviço para manter |
| **Importador** (escolhido) | começa já; livro fora do GitHub | conteúdo novo pede reimportar; arquivo pode ser copiado, como o PDF |

## Desenho

- **Módulo** (repositório público): ficha, giro, navegação e importador. Sem compêndios. O id não muda,
  então navios e configurações existentes continuam valendo. Atualiza por release do GitHub.
- **Conteúdo** (entregue com o suplemento): `npm run build` gera `dist/conteudo.json`. As notas do Mestre
  vindas do Obsidian saem à parte, em `dist/conteudo-mestre.json`, e não vão para compradores.
- **Importação**: Configurações → O Senhor dos Afogados → Importar conteúdo. Cria compêndios do mundo
  (`world.sda-*`) com ids fixos. Tudo é validado antes de qualquer alteração.
- **Reimportar** troca o que veio do arquivo anterior e preserva o que o Mestre acrescentou ao compêndio.
  Mudanças feitas nos registros importados se perdem; fichas já levadas para o mundo não são tocadas.
- Criaturas, tabelas e diários continuam escondidos dos jogadores.

## Fora do escopo

Outros sistemas, proteção contra cópia do arquivo e atualização automática do conteúdo.
