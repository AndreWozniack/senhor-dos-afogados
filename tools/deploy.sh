#!/usr/bin/env bash
# Envia o módulo para o servidor Foundry da rede de casa.
#   npm run deploy                 só código (scripts, telas, estilos, textos, imagens). Depois: F5.
#   npm run deploy -- --completo   também module.json e o compêndio de NPCs; reinicia o Foundry.
# O servidor vem de SDA_HOST (usuario@endereco), do ambiente ou de .deploy.env. A pasta, de SDA_DIR.
set -euo pipefail
cd "$(dirname "$0")/.."

[ -f .deploy.env ] && [ -z "${SDA_HOST:-}" ] && . ./.deploy.env
HOST="${SDA_HOST:?Defina SDA_HOST=usuario@endereco (ou crie .deploy.env com essa linha).}"
DIR="${SDA_DIR:-foundrydata/Data/modules/senhor-dos-afogados}"
STAGE=".cache/senhor-dos-afogados-deploy"
CODIGO=(scripts templates styles lang assets)

case "${1:-}" in
  "")
    rsync -az --delete --exclude .DS_Store "${CODIGO[@]}" "$HOST:$DIR/"
    echo "Código enviado. No Foundry: F5."
    ;;
  --completo)
    node --preserve-symlinks tools/build-npcs.mjs
    # Sobe para uma pasta de passagem e só troca com o Foundry parado.
    ssh "$HOST" "mkdir -p $STAGE $DIR"
    rsync -az --delete --exclude .DS_Store module.json "${CODIGO[@]}" compendios "$HOST:$STAGE/"
    echo "Reiniciando o Foundry (quem estiver jogando cai)."
    ssh -t "$HOST" "sudo systemctl stop foundry && { rsync -a --delete $STAGE/ $DIR/; r=\$?; sudo systemctl start foundry; exit \$r; }"
    echo "Tudo enviado. Abra o mundo de novo no Setup."
    ;;
  *)
    echo "Uso: npm run deploy [-- --completo]" >&2
    exit 1
    ;;
esac
