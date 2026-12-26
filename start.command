#!/bin/zsh
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  osascript -e 'display alert "Node.js non trovato" message "Installa Node.js 18 o superiore, poi riapri start.command."'
  exit 1
fi
node server.js
