# Odbiór etapu 1, runda 1 (29.12)

Recenzent: niezależny agent Claude z poleceniem `etap-1-odbior-codex.txt` (Codex nie mógł jeszcze ruszyć: jego logowanie miało ponad 7 dni i skrypt odmawia startu). Werdykt: DO POPRAWY, commit bf9a128.

| Nr | Uwaga blokująca | Co zrobiono | Sprawdzone przez |
|---|---|---|---|
| B1 | wpisy bez daty nie pojawiały się w Newsach | są nowością, z czasem pobrania; pierwsze pobranie zostaje w archiwum | test, kopia próbna |
| B2 | sam nagłówek kończył się błędem | idzie do opracowania z adnotacją | test, kopia próbna |
| B3 | po przekroczeniu czasu pozycja zostawała w błędzie | nasze kroki są na liście wznawianych | tylko z kodu |
| B4 | zły klucz i długa awaria traciły zaległości | pozycja czeka bez zużywania prób; udane „Sprawdź” budzi czekające | test |
| B5 | „Opracuj zaległości” nie pokazywało wyników | czas pojawienia liczony bez zaślepki | tylko z kodu |
| B6 | awaria pobierania wyglądała jak spokojny dzień | liczy się ostatnie udane pobranie | tylko z kodu |
| B7 | streszczenie bez końca | kończy się także, gdy puste; przerwane jest pisane od nowa | tylko z kodu |
| B8 | otwarta karta nie kończyła wizyty | odświeżanie w tle nie przedłuża wizyty | test |
| B9 | cena 0 i za niski szacunek omijały limit | cena 0 od dostawcy to brak ceny; 1 znak = 1 token przy rezerwacji | test (cena) |
| B10 | zmiana wagi działała wstecz | waga zapisana przy opracowaniu | tylko z kodu |
| B11 | brak dowodu trzech ustawień | dowody w `ustawienia.txt` (26 pozycji) | test |

Czekają na klucz (brak dowodu): 30 par przy łączeniu (M4), 40 historii bez zmyślonych liczb i nazw, prawdziwy koszt, odpowiedzi prawdziwego dostawcy, 7 dni bez pomocy.
