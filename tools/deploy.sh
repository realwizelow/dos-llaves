#!/usr/bin/env bash
# Publicar DOS-LLAVES en https://dosllaves.surge.sh
# Uso:  bash tools/deploy.sh
# Credenciales (login + token) en %LOCALAPPDATA%\hermes\correo\surge-dosllaves.txt
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STAGE="$ROOT/.deploy-tmp"
CRED="${LOCALAPPDATA}/hermes/correo/surge-dosllaves.txt"
export SURGE_LOGIN="$(grep '^login=' "$CRED" | cut -d= -f2)"
export SURGE_TOKEN="$(grep '^token=' "$CRED" | cut -d= -f2)"
rm -rf "$STAGE" && mkdir -p "$STAGE"
cp "$ROOT/index.html" "$STAGE/"
cp -r "$ROOT/css" "$ROOT/js" "$ROOT/vendor" "$ROOT/assets" "$STAGE/"
rm -f "$STAGE/js/game3d.js"        # el navegador usa el bundle
cd "$STAGE"
npx --yes surge@0.23.1 . dosllaves.surge.sh
cd "$ROOT" && rm -rf "$STAGE"
