# Etap 1 — technicznie

## Gdzie co jest
Moduł: `modules/pressroom/`. Zmiany w silniku: `docs/zmiany-w-silniku.md`. Wdrożenie na dev: `bash modules/pressroom/deploy/deploy.sh`. Dowody: `zlecenia/dowody/etap-1/`.

## Modele
Dostawca „LiteLLM” (klucz `pressroom`, dostęp tylko do `pressroom-luna` i `pressroom-bge-m3`). Teksty: `pressroom-luna`; podobieństwo: `pressroom-bge-m3`. Porównanie trzech modeli: `dowody/etap-1/pisanie-porownanie.md`.

## Miary
`pary.md`, `historie.md`, `koszt.md`, `zrodla-niedzialajace.md`, `ustawienia.txt` (dowód dla każdego ustawienia), zrzuty w `zrzuty/` (w tym `bankier-w-newsach.png`).

## Testy
Po E1 i E2: testy 1582 zdanych, 0 błędów, 39 pominiętych z 1621; osobne 454 z 461; typy bez błędów; testy modułu 36 z 36. Testów w przeglądarce silnika (`test:web`) nie uruchamiałem.

## B9: płatne wywołania, które ruszają
Ocena (`pr_ocena`), pisanie (`pr_pisanie`), porządkowanie (`structure_article`), podobieństwo, pytanie o łączenie (`group_gray`, polecenie w panelu, treść po polsku), streszczenie po nieobecności (`pr_podsumowanie`). Nie ruszają: `signal_gray` (wszystkie źródła to redakcje), ocena wartości i „echo” (nic nie jest wyróżniane), streszczenia spraw (wyłączone), tłumaczenia i raporty (harmonogramy wyłączone).

## Stałe, które zostały w kodzie
Techniczne: rezerwacja 1 znak = 1 token, czas oczekiwania przy limicie, limity czasu, limity listy archiwum (100) i oznaczonych (200), podgląd 5 pozycji, dolna granica 512 tokenów w silniku, 48 godz. dla źródeł z dyskusjami (nieużywane).

E2 przeniosło do panelu progi z `events/relate.ts`, `events/signals.ts`, `events/graph.ts`, odstęp nowego źródła i długość tekstu do podobieństwa. W kodzie zostały jeszcze, choć wpływają na wynik: wagi w rankingu kandydatów (`events/graph.ts`, 0,65/0,35 i 0,7/0,3), pewność 0,75 przy przeglądzie spraw (`STORY_REVIEW_MIN_CONFIDENCE`) i długość tytułu 8/25 znaków przy czytaniu listy ze strony.

## E1
Wpisy z pierwszej listy ponad limit są zapamiętane w kursorze źródła (`leftOut`). Test: 75 wpisów bez dat, limit 5, dwa pobrania i jedna nowa pozycja dają w Newsach dokładnie jedną. Źródła dodane wcześniej (w tym Bankier.pl) mają te stare wpisy już pobrane.

## Po sprawdzeniu przez agenta
Poprawione: łączenie po odmowie dostawcy i przy braku modelu (`groupingWaits`), nowy wpis bez daty nie czeka za zaległościami (`undatedIsNews`), test pytania o łączenie, dwa chińskie fragmenty. Reszta: `na-pozniej.md`.

## Codex i co zostało
Wstrzymane decyzją Valda (29.12) do końca testów na Claude (dostawca „Claude (most, testy)”). Potem, w tej kolejności:
1. Ustawienia → Modele: `pressroom-luna` dla czterech czynności; usunąć dostawcę z mostem (jego klucz pozwala uruchamiać Claude z narzędziami na serwerze).
2. Po pełnej dobie koszt do `dowody/etap-1/koszt.md`.
3. Trzy brakujące pary chińsko-angielskie do `dowody/etap-1/pary.md`.
4. Na końcu `bash scripts/codex/odbior-etap-1.sh` (pierwsza z dwóch rund, bez zegara na serwerze).
