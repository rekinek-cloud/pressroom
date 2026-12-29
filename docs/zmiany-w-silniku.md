# Zmiany w silniku

Silnik: KKKKhazix/AIHOT, commit `bdccb1ad078d7f775fbf6de3e4a68de7262726b4`. Poza `modules/pressroom/` zmienione są tylko poniższe pliki.

| Plik | Co | Dlaczego |
|---|---|---|
| `packages/backend/src/modules.ts` | `ServerModule.overrides`: bramka HTTP, własne opracowanie wpisu, rezerwacja i rozliczenie płatnego zapytania, podmiana polecenia, wyłączone zadania, wyłączone streszczenia spraw; tylko jeden moduł może to podać | Jedno miejsce, przez które moduł zmienia zachowanie silnika |
| `packages/backend/src/providers/receipts.ts` | przed wysłaniem zapytania `reservePaid` (w tej samej transakcji), po odpowiedzi `settlePaid`; rozmiar zapytania w `estimate` | Twardy limit kosztów nie do ominięcia równoległymi wywołaniami, ponowieniami i restartem |
| `packages/backend/src/providers/llm.ts` | polecenie z panelu przed wysłaniem; koszt z odpowiedzi dostawcy zamiast `null` | Polecenia edytowane w panelu; prawdziwy koszt |
| `packages/backend/src/providers/embeddings.ts` | model i wymiar embeddingów można przeładować bez restartu; koszt dostawcy | Zmiana modelu w panelu działa od razu |
| `packages/backend/src/jobs/content.ts` | opracowanie wpisu może dać moduł | Polskie opracowanie i ogólna skala ważności |
| `packages/backend/src/jobs/events.ts` | streszczenia spraw można wyłączyć | Nie płacimy za teksty, których nie pokazujemy |
| `apps/api/src/http/server.ts` | bramka jako pierwszy krok każdego żądania | Bez logowania nic się nie otwiera |
| `apps/api/src/main.ts` | przy bramce nie startują strony czytelników, ich pamięć podręczna i kopie strony głównej | Etap 1 nie ma stron publicznych |
| `apps/worker/src/schedules.ts` | pomija wyłączone zadania | Raporty, tłumaczenia na angielski, IndexNow, Baidu, powiadomienia i ikony nie działają |
| `packages/backend/src/sources/dates.ts` | domyślną strefę dat bez strefy można ustawić (było +08:00) | Strefa nie jest wpisana na stałe |
| `packages/backend/src/events/signature.ts` | słownik nazw do łączenia spraw można podmienić (`setGroupingPack`) | Moduł podaje pusty: pressroom nie zakłada żadnej dziedziny. `industry/` zostaje bez zmian, bo na nim stoją testy silnika; kategorie i tagi branżowe nie są u nas używane |
| `scripts/codex/` | skrypt odbioru z verbaminda (nazwa obrazu zmieniona) | Zlecenie |
| `site/modules/server.ts`, `site/package.json` | włączony moduł `pressroom` | Tak silnik podłącza moduły |
| `Dockerfile` | kopiuje `package.json` modułu i buduje jego ekrany | Obraz z modułem |
| `.env.example` | zmienne `PRESSROOM_*` | Wymaga tego test silnika |
| `package-lock.json` | zależności ekranów modułu | — |
| `packages/backend/src/modules.ts`, `jobs/content.ts` | dwa nowe przełączniki modułu: `judgesHeadlines` (pozycja z samym nagłówkiem idzie do opracowania, nie w błąd) i `waitsOut` (awaria dostawcy, zły klucz i brak środków nie zużywają prób) | N1, M11: nic nie ginie |
| `.github/workflows/check.yml` → `docs/silnik/github-check.yml` | przeniesiony bez zmian | Token GitHuba nie ma prawa `workflow` |
| `events/group.ts`, `modules.ts` | przełącznik `groupingWaits`: bez modelu łączenia lub podobieństwa wpis czeka jako niepołączony, zamiast łączyć się prostą regułą; progi pewności w `GRAY_MIN_CONF` | Po awarii i limicie nie zostają powtórki; progi ustawiane w panelu |
| `providers/llm.ts`, `modules.ts` | podmiana polecenia może też podać wiadomość, temperaturę i długość odpowiedzi | Zapytanie o łączenie idzie po polsku, z ustawieniami z panelu |
| `jobs/content.ts` | liczby ponowień w obiekcie `RETRY` | Ustawiane w panelu |
| `content/materials.ts` | `setStaleOnDiscoveryHours` | Próg 48 godz. przy pierwszym znalezieniu ustawiany w panelu |

Ekrany modułu leżą w `modules/pressroom/panel/`, nie w `web/`: folder `web` silnik traktuje jako część stron czytelników.

## Po sprawdzeniu domknięcia etapu 1

- `packages/backend/src/events/grouping-state.ts`: przy `groupingWaits` odmowa dostawcy (poza filtrem treści) i brak modelu zostawiają łączenie jako czekające. Dlaczego: wpisy zostawały niepołączone na stałe po złym kluczu lub braku pieniędzy.
- `packages/backend/src/content/materials.ts`, `modules.ts`: `undatedIsNews` — wpis bez daty nie dostaje znacznika archiwum przy przyjęciu. Dlaczego: nowe wpisy (Bankier.pl) stawały w kolejce za całymi zaległościami.

## Uzupełnienie domknięcia (E1, E2)

- `sources/collect.ts`, `modules.ts`: `remembersFirstListing` — to, co było na liście przy pierwszym pobraniu i nie weszło, zostaje zapamiętane w kursorze źródła. Dlaczego: listy bez dat wracały jako nowości.
- `events/graph.ts`, `events/relate.ts`, `events/signals.ts`, `providers/embeddings.ts`: progi i długość tekstu do podobieństwa w obiektach, które ustawia moduł (wartości domyślne bez zmian). Dlaczego: zasada „zero wartości na stałe”.
