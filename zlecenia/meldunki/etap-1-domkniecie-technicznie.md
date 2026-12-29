# Domknięcie etapu 1 — technicznie

## Modele
Dostawca „LiteLLM” (klucz `pressroom`, dostęp tylko do `pressroom-luna` i `pressroom-bge-m3`). Teksty: `pressroom-luna`; podobieństwo: `pressroom-bge-m3`. Porównanie trzech modeli: `dowody/etap-1/pisanie-porownanie.md`.

## Miary
`pary.md`, `historie.md`, `koszt.md`, `zrodla-niedzialajace.md`, `ustawienia.txt` (dowód dla każdego ustawienia), zrzuty w `zrzuty/` (w tym `bankier-w-newsach.png`).

## Testy
Testy silnika 1581 zdanych, 0 błędów, 39 pominiętych z 1620; osobne 454 z 461; typy bez błędów. Po ostatniej zmianie (jedno zdanie w poleceniu o pisaniu) puściłem tylko testy modułu: 35 z 35.

## B9: płatne wywołania, które ruszają
Ocena (`pr_ocena`), pisanie (`pr_pisanie`), porządkowanie (`structure_article`), podobieństwo, pytanie o łączenie (`group_gray`, polecenie w panelu, treść po polsku), streszczenie po nieobecności (`pr_podsumowanie`). Nie ruszają: `signal_gray` (wszystkie źródła to redakcje), ocena wartości i „echo” (nic nie jest wyróżniane), streszczenia spraw (wyłączone), tłumaczenia i raporty (harmonogramy wyłączone).

## Stałe, które zostały w kodzie
Techniczne: rezerwacja 1 znak = 1 token, czas oczekiwania przy limicie, limity czasu, limity listy archiwum (100) i oznaczonych (200), podgląd 5 pozycji, dolna granica 512 tokenów w silniku, 48 godz. dla źródeł z dyskusjami (nieużywane).

Wpływają na wynik, więc nie spełniają zasady 2 (`na-pozniej.md`, pozycja 15): `TIE_MIN_CONFIDENCE`, progi w `events/signals.ts` i `events/graph.ts`, 30 minut przy nowym źródle, długość tytułu 8/25 znaków przy czytaniu listy ze strony, 2000 znaków do podobieństwa.

## Po sprawdzeniu przez agenta
Poprawione: łączenie po odmowie dostawcy i przy braku modelu (`groupingWaits`), nowy wpis bez daty nie czeka za zaległościami (`undatedIsNews`), test pytania o łączenie, dwa chińskie fragmenty. Reszta: `na-pozniej.md` 11–16.

## Codex
Nie jest zaplanowany. Skrypt: `scripts/codex/odbior-etap-1.sh` (najwcześniej 30.12 o 06:40 UTC, bo wtedy da się odświeżyć logowanie). Polecenie dla Codexa obejmuje zlecenie domknięcia. To pierwsza z dwóch jego rund.
