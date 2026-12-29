# Koszt z rozliczenia dostawcy (29.12)

Model działa od 29.12 od 14:39, więc pełnej doby jeszcze nie ma. Poniżej koszt do 17:00: zaległości z dnia i bieżące newsy, razem około 1440 wpisów.

| Czynność | Koszt |
|---|---|
| Pisanie po polsku | 1,12 zł |
| Porządkowanie faktów | 1,04 zł |
| Ocena ważności | 0,82 zł |
| Łączenie w sprawy | 0,05 zł |
| Podobieństwo treści | 0,003 zł |
| Razem | 3,02 zł |

- Kontrola: klucz Pressroomu w LiteLLM pokazywał 0,79 USD, czyli około 2,93 zł po kursie 3,70 (odczyt chwilę wcześniej).
- Koszt 100 wpisów: około 0,21 zł.
- Przewidywany koszt doby: około 2 zł (w ostatnich 24 godzinach źródła opublikowały około 880 wpisów). To poniżej progu 7 zł i limitu 10 zł.
- Pełna doba z rozliczenia: do odczytania 30.12 po 14:40 na ekranie Ustawienia → Koszty („Wczoraj” i „Dziś”).

## Od 29.12 17:31: teksty robi Claude przez most (na czas testów)

Na polecenie Valda ocenę, pisanie, porządkowanie i łączenie robi `claude-sonnet-5-5` przez claude-bridge (dostawca „Claude (most, testy)”, cena 0, subskrypcja). Podobieństwo zostaje na `pressroom-bge-m3`. Koszt pełnej doby z rozliczenia dostawcy nie powstanie, dopóki teksty idą przez most. Pary i historie zmierzono na `pressroom-luna`.

Powrót: Ustawienia → Modele, `pressroom-luna` dla czterech czynności.
