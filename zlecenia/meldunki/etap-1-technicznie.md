# Etap 1 — technicznie

## Gdzie co jest
- Moduł: `modules/pressroom/` (`backend/`, `api/`, `panel/`, `deploy/`, `tests/`). Zmiany w silniku: `docs/zmiany-w-silniku.md`.
- Wdrożenie na dev: `bash modules/pressroom/deploy/deploy.sh` (czyta `.env` z głównego katalogu). Kopie bazy: `/home/dev/backups/pressroom`.
- Próby z udawanym modelem: druga, prywatna kopia `modules/pressroom/deploy/proba.yml`.
- Dowody: `zlecenia/dowody/etap-1/`. Odbiór: `recenzja-runda-1.md`; rzeczy odłożone: `zlecenia/na-pozniej.md`.

## Sprawdzenia
- Przed zmianami: testy silnika 1546 zdanych, 0 błędów, 39 pominiętych z 1585; osobne 452 z 459.
- Po zmianach: testy 1567 zdanych, 0 błędów, 39 pominiętych z 1606; osobne 454 z 461; sprawdzenie typów bez błędów. Testów w przeglądarce silnika (`test:web`) nie uruchamiałem.
- Dostęp: bez logowania z internetu każdy adres odpowiada 401.
- Ekran Newsy przy 10 000 historii: 0,2–0,85 s.
- 26 ustawień ma dowód „przed, zmiana, skutek” (`ustawienia.txt`).

## Niezmierzone i szacunki
- 30 par do łączenia, 40 historii na zmyślone liczby i nazwy, prawdziwy koszt: czekają na klucz. Nazw własnych program w ogóle nie sprawdza automatycznie.
- Koszt: około 0,23 zł za 100 pozycji przy cenach 0,10/0,40 USD za milion tokenów, przy około 380 nowych pozycjach na dobę. To szacunek z udawanym modelem. Rezerwacja przed wywołaniem jest teraz liczona ostrożniej (1 znak = 1 token).
- Poprawki B3, B5, B6, B7 i B10 sprawdziłem tylko w kodzie, bez osobnego testu.

## Rozstrzygnięte bez pytania
- Logowanie jak w innych panelach dev (Traefik) i dodatkowy nagłówek z sekretem, którego pilnuje sam program.
- Ekrany w `panel/`, nie w `web/`, bo ten folder silnik uznaje za strony czytelników.
- Słowniki nazw o AI w łączeniu spraw są podmienione na puste; `industry/` bez zmian, bo stoją na nim testy silnika.
- Komponenty z `rekinek-cloud/kit` skopiowane z repozytorium, nie przez instalator. Skryptu zgodności z motywem nie uruchomiłem (nie znalazłem go na stanowisku).
- Przy szerokości poniżej 1198 px menu jest w jednym–dwóch rzędach nad treścią.
- Token GitHuba nie ma prawa `workflow`, więc plik sprawdzeń leży w `docs/silnik/`.
- Sekret bramy pojawił się raz w wyjściu polecenia podczas pracy; został od razu wymieniony.

## Codex
Skrypt odmawia startu, gdy logowanie ma ponad 7 dni; samo odświeża się po około 8. Zaplanowane na 30.12 6:50 z tej sesji. Gdyby sesja została zamknięta:

    codex exec "ok"
    bash scripts/codex/uruchom-codex.sh zlecenia/od-claude/etap-1-odbior-codex.txt zlecenia/dowody/etap-1/codex-runda-1.txt

To będzie druga i ostatnia runda odbioru (zasada 7).
