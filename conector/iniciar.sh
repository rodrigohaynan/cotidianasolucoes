#!/bin/sh
# Conector de WhatsApp da Cotidiana - deixe este terminal aberto.
cd "$(dirname "$0")"
[ -d node_modules ] || npm install --omit=dev
while true; do node index.mjs; echo "O conector parou. Reiniciando em 5 s..."; sleep 5; done
