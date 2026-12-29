#!/usr/bin/env bash
# Publica a versão de module.json como release do GitHub. É ela que o botão Update do Foundry baixa.
#   npm run release                 publica
#   npm run release -- --so-zip     só gera dist/module.zip, para conferir
set -euo pipefail
cd "$(dirname "$0")/.."

VERSAO=$(node -p 'require("./module.json").version')
node -e '
  const m = require("./module.json");
  if (m.packs?.map(p => p.path).join() !== "compendios/npcs") throw new Error("O módulo público só pode levar o compêndio de NPCs genéricos.");
  if (!m.download.includes(`/v${m.version}/`)) throw new Error("download não aponta para a versão " + m.version);
'
node --preserve-symlinks tools/build-npcs.mjs
mkdir -p dist
rm -f dist/module.zip
# Lista fechada: o conteúdo do livro nunca entra no zip público.
zip -qr dist/module.zip module.json README.md scripts templates styles lang assets compendios/npcs -x '*.DS_Store' '*/LOCK' '*/LOG' '*/LOG.old'
echo "dist/module.zip pronto (v$VERSAO)."
[ "${1:-}" = "--so-zip" ] && exit 0

[ -z "$(git status --porcelain)" ] || { echo "Há mudanças sem commit." >&2; exit 1; }
git fetch -q origin
[ "$(git rev-parse HEAD)" = "$(git rev-parse '@{u}')" ] || { echo "Envie os commits antes (git push)." >&2; exit 1; }
gh release create "v$VERSAO" dist/module.zip module.json --target "$(git rev-parse HEAD)" --title "v$VERSAO" --generate-notes
