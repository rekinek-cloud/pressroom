#!/usr/bin/env bash
# Sprawdzenie Codexa w osobnym kontenerze (decyzja Waldemara W6, 2026-12-06). Ten sam skrypt dla każdego etapu.
#
#   bash scripts/codex/uruchom-codex.sh <plik z poleceniem dla Codexa> <plik wyniku (nowy)>
#
# Zasady (W6):
# - repozytorium podpięte tylko do odczytu (:ro) jako /repo; Codex czyta kod, dowody i zrzuty sam,
#   na wejście dostaje tylko polecenie (żadnego wklejonego materiału);
# - pliki ignorowane przez git (m.in. .env, SUPERADMIN_INFO.md, archiwa) są zasłonięte pustymi;
# - logowanie Codexa: KOPIA auth.json wgrana do kontenera przed startem (oryginał nie jest podpięty);
#   kopia znika razem z kontenerem (--rm);
# - bez gniazda Dockera, bez innych katalogów stanowiska, bez uprawnień jądra (cap-drop ALL);
# - w kontenerze Codex działa bez własnej piaskownicy (bwrap i tak nie działa na stanowisku);
# - werdykt (ostatnia wiadomość Codexa, stdout) zapisywany do pliku wyniku bez zmian; przebieg (stderr) obok,
#   w <plik wyniku>.przebieg.txt.
set -euo pipefail
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
POLECENIE="${1:?Uzycie: uruchom-codex.sh <plik z poleceniem> <plik wyniku>}"
WYNIK="${2:?brak pliku wyniku}"
WERSJA=0.172.0
OBRAZ="pressroom-codex:$WERSJA"
AUTH="${CODEX_HOME:-$HOME/.codex}/auth.json"

[ -f "$POLECENIE" ] || { echo "Brak pliku polecenia: $POLECENIE" >&2; exit 2; }
[ ! -e "$WYNIK" ] || { echo "Plik wyniku $WYNIK już istnieje - podaj nowy." >&2; exit 2; }
[ -f "$AUTH" ] || { echo "Brak logowania Codexa ($AUTH)." >&2; exit 2; }
case "$REPO" in /home/dev/apps/*) ;; *) echo "Repozytorium musi leżeć pod /home/dev/apps (Docker nie widzi innych ścieżek stanowiska)." >&2; exit 2;; esac

# Kopia logowania nie może się odświeżyć w kontenerze: nowy token zostałby tylko tam, a oryginał przestałby działać.
# Codex odświeża logowanie po ~8 dniach - przy starszym niż 7 dni najpierw odśwież je na stanowisku.
python3 - "$AUTH" <<'PY'
import json, sys, datetime
a = json.load(open(sys.argv[1]))
lr = a.get("last_refresh")
if lr:
    t = datetime.datetime.strptime(lr[:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=datetime.timezone.utc)
    dni = (datetime.datetime.now(datetime.timezone.utc) - t).days
    if dni >= 7:
        sys.exit(f"Logowanie Codexa odświeżone {dni} dni temu - odśwież je najpierw na stanowisku (dowolne 'codex exec'), "
                 "żeby kopia w kontenerze go nie odświeżała.")
PY

docker image inspect "$OBRAZ" >/dev/null 2>&1 || docker build -q -t "$OBRAZ" --build-arg CODEX_VERSION="$WERSJA" "$REPO/scripts/codex" >/dev/null

# Zasłony na pliki ignorowane przez git (sekrety, archiwa, logi); katalogi -> pusty tmpfs, pliki -> /dev/null
ZASLONY=()
while IFS= read -r -d '' p; do
  p="${p%/}"
  case "$p" in *__pycache__*) continue;; esac
  if [ -L "$REPO/$p" ]; then continue
  elif [ -d "$REPO/$p" ]; then ZASLONY+=(--mount "type=tmpfs,destination=/repo/$p,tmpfs-size=1k,readonly")
  else ZASLONY+=(-v "/dev/null:/repo/$p:ro"); fi
done < <(git -C "$REPO" ls-files -z --others --ignored --exclude-standard --directory)

NAZWA="codex-sprawdzenie-$(date +%Y%m%d%H%M%S)-$$"
docker create --name "$NAZWA" -i \
  --cap-drop ALL --security-opt no-new-privileges --pids-limit 512 --memory 2g \
  -v "$REPO:/repo:ro" "${ZASLONY[@]}" \
  "$OBRAZ" codex exec --sandbox danger-full-access --skip-git-repo-check -C /repo - >/dev/null
trap 'docker rm -f "$NAZWA" >/dev/null 2>&1 || true' EXIT
# Kopia jako archiwum z właścicielem node (1000), żeby Codex w kontenerze mógł ją przeczytać (0600)
tar -C "$(dirname "$AUTH")" --owner=1000 --group=1000 --mode=0600 -cf - auth.json | docker cp -a - "$NAZWA:/home/node/.codex"

docker start -a -i "$NAZWA" < "$POLECENIE" > "$WYNIK" 2> "$WYNIK.przebieg.txt" && kod=0 || kod=$?
echo "Codex skończył (kod $kod). Werdykt: $WYNIK; przebieg: $WYNIK.przebieg.txt" >&2
exit "$kod"
