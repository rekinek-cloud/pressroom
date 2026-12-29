# Na później

Rzeczy, które nie blokują odbioru etapu 1. Z pierwszego odbioru (29.12). Pozycje 1, 4, 6, 7, 8 i 10 weszły w domknięciu etapu 1; numery pozostałych zostają.

2. Przy ręcznym dodaniu źródła redakcja jest brana z adresu kanału, więc liczba redakcji może być zawyżona.
3. Historia pobrań ma 30 dni, co może przyciąć licznik dni bez pomocy, gdy nie było żadnego zdarzenia.
5. Sekret bramy logowania jest w etykietach kontenera.
9. Brak środków jest rozpoznawany z listy modeli lub stanu konta, nie z każdej odpowiedzi.

Poza listą recenzenta: odpowiedź odrzucona przez filtr treści dostawcy jest liczona jako koszt 0.

## Ze sprawdzenia domknięcia przez agenta (29.12)

11. Drugie pobranie nowego źródła bez dat (Bankier.pl, „start: 5”) przyjmuje resztę listy (około 70 starych wpisów) jako nowości i za nie płaci.
12. Przenoszenie starych znaków gubi znak na sprawie scalonej przed domknięciem (na dev nie było żadnego).
13. Znak przypina się do głównego wpisu sprawy, nie do wskazanego; po rozdzieleniu właśnie tego wpisu odchodzi razem z nim.
14. „Dlaczego tu?” może napisać „jest na górze” o śledzonej sprawie, która wypadła poza krótką listę.
15. Kilka progów silnika nadal jest w kodzie: `TIE_MIN_CONFIDENCE`, progi w `events/signals.ts` i `events/graph.ts`, 30 minut przy nowym źródle, 2000 znaków do podobieństwa.
16. Nowy dostawca wymaga dwóch zapisów (dostawca, potem modele), a nie jednego.
17. Gdy wywołanie modelu jest w toku, ekran Koszty pisze, że „dostawca nie podał kosztu”.
18. Atak na Kubę (29.12) rozpadł się na około 30 spraw (51 wpisów). Progi łączenia były dobrane do innego modelu podobieństwa.
