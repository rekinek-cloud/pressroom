#!/usr/bin/env bash
# Pierwsza runda odbioru etapu 1 jednym poleceniem: odświeża logowanie Codexa i uruchamia odbiór.
set -uo pipefail
cd "$(dirname "$0")/../.."
WYNIK=zlecenia/dowody/etap-1/codex-runda-1.txt
[ ! -e "$WYNIK" ] || { echo "Wynik już jest: $WYNIK"; exit 0; }
(cd /tmp && timeout 180 codex exec --skip-git-repo-check "Odpowiedz: ok" </dev/null >/dev/null 2>&1)
bash scripts/codex/uruchom-codex.sh zlecenia/od-claude/etap-1-odbior-codex.txt "$WYNIK" || { echo "Codex nie ruszył (kod $?)"; rm -f "$WYNIK"; exit 1; }
