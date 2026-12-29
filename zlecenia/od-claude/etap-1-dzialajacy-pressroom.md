# Etap 1: działający pressroom

## Cel

Valdo chce zapanować nad nowościami. Rano otwiera jeden ekran i widzi po polsku wszystko, co przybyło od ostatniej wizyty, bez powtórek. Nie wie jeszcze, co go będzie interesowało, więc program niczego nie zakłada o tematach.

**Etap jest skończony, gdy** pressroom działa 7 dni z rzędu bez ręcznej pomocy, a panel pokazuje prawdziwy koszt dnia.

Pełny opis przypadków: `docs/przypadki-uzycia.md`. W tym etapie: N1–N3, N5, W1, W3–W7, W9–W11, M1–M6, M11.

## Poza zakresem

Nie budujesz: działów (W2, N4), wydań i zatwierdzania (R1–R10), ocen wpływu na naszą działalność (D1–D6), stron dla czytelników, wersji angielskiej, newslettera, płatnego dostępu. Baza nie może ich utrudniać: źródło będzie kiedyś zasilać wiele działów.

## Podstawa

- Silnik: `KKKKhazix/AIHOT`, licencja MIT, commit `bdccb1ad078d7f775fbf6de3e4a68de7262726b4`. Wgrywasz jego kod do tego repozytorium, zachowując nasze pliki `README.md`, `CLAUDE.md`, `docs/` i `zlecenia/`. Dokumentację silnika przenosisz do `docs/silnik/`, jego `README*`, `CLAUDE.md` i `AGENTS.md` też tam. Popraw testy, które wskazują stare ścieżki.
- Przed pracą przeczytaj dokumenty silnika: `architecture.md`, `customize.md`, `sources.md`, `grouping.md`, `selection.md`, `deploy.md`.
- Nasz kod: moduł `modules/pressroom/` (opis modułów jest w `architecture.md`). Dzięki temu da się później pobierać poprawki silnika.
- Silnik ma gotowe funkcje panelu w `packages/backend/src/admin/` (źródła, modele, limity, przebiegi), ale **nie ma do nich ekranów ani adresów API**. Dokumentacja mówi o stronach panelu, których w tym kodzie brak. Budujesz ekrany na tych funkcjach, nie piszesz ich od nowa.
- Uruchomienie: dev, `/home/dev/apps/pressroom`, adres `pressroom.dev.sorto.ai`, Docker i Traefik jak w innych aplikacjach dev.

## Kroki

### Krok 1. Silnik działa u nas

Wgraj silnik, uruchom go na dev za logowaniem, z wyłączonym zbieraniem i modelami (`COLLECT_ENABLED`, `MODEL_CALLS_ENABLED`). Uruchom testy silnika i zapisz wynik wyjściowy: ile przechodzi przed naszymi zmianami.

**Miara:** adres odpowiada, bez logowania nie otwiera się żadna strona, API, RSS, MCP, mapa strony ani obraz.

### Krok 2. Logowanie i ustawienia

**W1. Logowanie.** Taki sam sposób logowania właściciela jak w pozostałych panelach dev. Pierwszy ekran to logowanie. Strony silnika dla czytelników i jego publiczne wyjścia są w tym etapie wyłączone, więc nie tłumaczysz ich.

**W9. Modele i klucze.**
- Valdo dodaje dostawcę: nazwa, adres, klucz. Klika „Sprawdź” i widzi: działa, zły klucz, brak środków albo adres nie odpowiada. Lista modeli pobiera się sama, a gdy dostawca jej nie podaje, nazwę wpisuje ręcznie.
- Wybiera model osobno dla czynności: ocena, pisanie po polsku, porządkowanie faktów, łączenie historii, podobieństwo treści (embeddings).
- Klucz po zapisaniu jest zaszyfrowany w bazie, a na ekranie widać tylko 4 ostatnie znaki. Podmiana i usunięcie działają bez restartu.
- Sprawdź, czy na dev działa wspólny LiteLLM. Jeśli tak, podpowiedz jego adres jako pierwszy wybór.
- Bez klucza program zbiera newsy, a na górze ekranu stoi: „Brak klucza do modelu. Newsy się zbierają, ale nie są opracowane” z przyciskiem do ustawień.

**W10. Limit wydatków.**
- Kwota w złotych na dzień i na miesiąc, ceny modeli za milion znaków wejścia i wyjścia w rozumieniu dostawcy (tokenów) oraz kurs waluty. Ceny pobierasz od dostawcy, gdy je podaje, i można je poprawić ręcznie.
- Wartości startowe: 10 zł dziennie, 200 zł miesięcznie, ostrzeżenie przy 80%.
- Przed każdym wywołaniem program sprawdza, czy szacowany koszt mieści się w limicie, licząc też wywołania w toku. Przy 100% modele stają, zbieranie trwa, a na górze stoi pasek z przyciskiem „Zwiększ limit na dziś”.
- Model bez ceny nie rusza. Komunikat: „Podaj cenę tego modelu, inaczej nie policzę kosztu”.

**W11. Koszt.** Dziś, wczoraj, ten miesiąc i podział na czynności. Kwoty z rozliczeń dostawcy, gdy je podaje, inaczej szacunek z takim dopiskiem.

**Pozostałe ustawienia w panelu:** strefa czasowa (start: Europe/Warsaw; silnik ma czas pekiński w około 8 plikach), język opracowania (start: polski), długość krótkiej listy (start: 20), ile starych pozycji wziąć przy nowym źródle (start: 5; silnik bierze 30, co przy 99 źródłach dałoby około 3000 tekstów do opłacenia), po ilu godzinach pozycja przestaje być nowa, najkrótszy odstęp między pobraniami, po ilu dniach przerwy pokazać podsumowanie (start: 3), polecenia dla modeli z historią wersji i powrotem do poprzedniej. Pełny warsztat prób poleceń (W12) jest w etapie 2.

Każde pole ma krótki opis, wartość domyślną i „Przywróć domyślną”.

**Miara:** zmiana każdego ustawienia z listy działa bez zmiany pliku i bez restartu. Dowód: dla każdego pola zapis „przed, zmiana, skutek”.

### Krok 3. Źródła

Lista startowa: `docs/zrodla-startowe.json`, 99 źródeł. Import jednorazowy przez ekran „Wczytaj listę startową”; potem jedynym miejscem zmian jest panel. **Adresy nie były sprawdzane na żywo**: 71 ma kanał, dla 28 program ma go znaleźć ze strony głównej. Każde źródło przechodzi próbę pobrania. Działające włączasz, pozostałe zostają wstrzymane z podanym powodem. Nie wymyślasz adresów i nie zastępujesz źródeł innymi.

**W3. Dodaje źródło.**
- Wkleja adres strony lub kanału. Program szuka kanału w kodzie strony i pod typowymi adresami, a potem pokazuje 5 ostatnich pozycji z tytułem i datą. Dopiero wtedy działa „Dodaj”.
- Kilka kanałów na stronie: wybór z listy z podglądem.
- Źródło już jest: „Masz już to źródło” z linkiem.
- Pozycje bez dat: ostrzeżenie, że nie da się rozpoznać, co jest nowe.
- Adres wewnętrzny lub nieprawidłowy: odmowa z wyjaśnieniem.

**W4. Strona bez kanału.** Program sprawdza po kolei trasy RSSHub i odczyt listy ze strony (silnik: `web_list`), i pokazuje podgląd. Gdy nic nie działa, mówi dlaczego: strona blokuje programy, wymaga logowania, treść buduje się dopiero w przeglądarce. RSSHub to osobny, niezmieniany kontener z przypiętą wersją, dostępny tylko w sieci wewnętrznej (silnik ma na to `PRIVATE_FEED_HOSTS`). Blokad stron nie obchodzisz.

**W5. Waga.** „Źródło pierwotne”, „Oficjalne konto”, „Media”. Zmiana działa na nowe pozycje.

**W6. Wstrzymaj, przywróć.** Jedno kliknięcie, archiwum zostaje. Po przywróceniu stare pozycje idą do archiwum, nie do nowości.

**W7. Co nie działa.** Na górze źródła z błędem i te, które zamilkły dłużej niż zwykle, z prostym powodem, datą ostatniej pozycji i przyciskiem „Spróbuj teraz”.

Lista źródeł ma wyszukiwarkę, filtr po grupie i stanie, i działa wygodnie na telefonie. Grupy są tylko porządkiem na liście, nie działami. Przy źródle jest pole „Warunki korzystania”. Cudze zdjęcia i pełne teksty są wyłączone.

**Miara:** co najmniej 80 źródeł działa, a każde niedziałające ma zrozumiały powód.

### Krok 4. Opracowanie

- **M1** zbieranie według rytmu źródła. **M2** powtórki odpadają przed modelem. **M3** stare pozycje po dodaniu źródła nie trafiają do nowości.
- **Koniec z „czy to o AI”.** Silnik odsiewa teksty spoza AI i ocenia je pod tym kątem. Wyłącz odsiew tematyczny i zastąp skalę ogólną: czy to naprawdę nowe, jak duży ma zasięg, czy jest konkret, czy to źródło pierwotne. Reklamy i teksty promocyjne dostają niską ocenę, ale nie znikają. Kategorie, znaczniki i słowniki nazw w `industry/` przerób na ogólne. Rankingi i zestawienia sprzedaży nie są szumem.
- **Polski tytuł i dwa zdania streszczenia** dla każdej historii, z oryginalnym tytułem i linkiem. Tylko fakty z tekstu. Liczba, której nie ma w źródle, blokuje tekst (silnik ma kontrolę liczb). Nazw własnych nie tłumaczysz.
- Gdy dostępny jest sam nagłówek, opracowanie powstaje z nagłówka i ma dopisek „Znany jest tylko nagłówek”.
- **M4** łączenie relacji w historię, także między językami. Sprawdź na 30 parach: 10 polsko-angielskich, 10 chińsko-angielskich i 10 par podobnych, ale o różnych sprawach. Próg: co najmniej 16 z 20 połączonych poprawnie i najwyżej 1 błędne połączenie w dziesiątce kontrolnej.
- **M5** kolejność według liczby niezależnych redakcji. Kilka tekstów jednej redakcji i kanały jednego wydawcy liczą się raz.
- **M6** „Tylko jedno źródło”: ważna historia podana przez jedną redakcję ma szansę wejść na krótką listę i nosi ten znak. Ile miejsc na liście dostają takie historie, ustawia się w panelu (start: 5 z 20).
- **M11** awaria modelu: zbieranie trwa, zaległości opracowują się po powrocie, za to samo nie płacimy dwa razy. Zaległości starsze niż okres nowości nie są opracowywane bez kliknięcia.
- Drugiego głosu oceny silnik używa tylko przy wyniku blisko progu. Zostaw to, z wyłącznikiem w panelu.

**Miara:** 40 losowych historii sprawdzonych ze źródłem: zero zmyślonych liczb i nazw. Zapisz koszt na 100 pozycji i przewidywany koszt dnia. Jeśli przekracza limit, najpierw ogranicz pisanie do krótkiej listy, a pozostałym daj sam przetłumaczony tytuł.

### Krok 5. Ekran Nowości

Strona główna po zalogowaniu.

**N1. Co przybyło.**
- Nagłówek: „Od wczoraj, 8:10: 214 historii”, a pod nim krótka lista. Każda pozycja: polski tytuł, dwa zdania, liczba źródeł i nazwa głównego, godzina, znak „Tylko jedno źródło” albo „Źródło pierwotne”.
- Granica „od ostatniej wizyty” należy do konta, nie do urządzenia: telefon, iPad i komputer pokazują to samo. Odświeżenie strony jej nie przesuwa. Przesuwa ją „Przejrzane” albo nowa wizyta po przerwie ustawionej w panelu (start: 4 godziny). „Cofnij” przywraca poprzednią.
- Historia widziana wcześniej wraca tylko wtedy, gdy ma nowe fakty, z dopiskiem „Nowe w tej sprawie”.
- Pierwsza wizyta: ostatnie 24 godziny. Brak nowości: „Nic nowego od 8:10” i czas ostatniego zbierania. Zbieranie stoi: powiedz to wyraźnie, nie pokazuj pustej listy jako spokojnego dnia.

**N2. Nie tonie.** Pod listą „Pokaż pozostałe (194)”, pogrupowane tematami. Pozycje niskiej wagi są na końcu, ale są. Liczby na ekranie zgadzają się z bazą.

**N3. Zaznacza.**
- „Śledź”: kolejne fakty w tej sprawie idą na górę. Jest widok „Śledzone”.
- „Mniej takich”: pyta jednym wyborem, czego mniej: tego źródła czy tego tematu. Pozycje spadają niżej, nie znikają. Lista tych wyborów z „Cofnij” jest w ustawieniach.
- „Zapisz”: widok „Zapisane”.
- „Dlaczego tu?” pokazuje powód zwykłym zdaniem, np. „Pisze o tym 7 redakcji, a sprawa ma 3 godziny”. Kolejność liczy się regułami, bez dodatkowego wywołania modelu.

**N5. Po przerwie.** Po 3 dniach nieobecności na górze jest jedno podsumowanie okresu: najważniejsze sprawy w kilku zdaniach z linkami, a pod nim zwykła lista. Powstaje raz, przy wejściu, i mieści się w limicie wydatków. Bez środków pokazuje listę najważniejszych bez tekstu.

**Historia.** Po kliknięciu: opis, wszystkie źródła z godziną i oryginalnym tytułem, linki do oryginałów. Oraz „Rozdziel”, gdy sklejono różne sprawy.

**Archiwum.** Wyszukiwanie po słowie i dacie.

**Miara:** od otwarcia strony do przeczytania krótkiej listy bez żadnego kliknięcia. Ekran pokazuje się w mniej niż 2 sekundy przy 10 000 historii.

### Krok 6. Stan i odbiór

- Ekran „Stan”: ostatnie zbieranie, ile źródeł działa, ile czeka na opracowanie, koszt dziś i **licznik dni bez ręcznej pomocy**. Licznik zeruje restart ręczny, ręczna naprawa danych albo przerwa w zbieraniu dłuższa niż 2 godziny. Zwykłe wdrożenie nowej wersji nie zeruje.
- Program sam wstaje po restarcie serwera i sam wraca do pracy.
- Kopia bazy raz na dobę na dysku dev. Kopia zewnętrzna z ustawieniami jest w etapie 2 (M13).
- Przejdź jako Valdo wszystkie przypadki tego etapu, na telefonie i komputerze. Zrzuty do `zlecenia/dowody/etap-1/`.
- Codex odbiera według `zlecenia/od-claude/etap-1-odbior-codex.txt`. Skrypt uruchamiający weź z `rekinek-cloud/verbamind`, `scripts/codex/`, i zmień nazwę obrazu.
- Po odbiorze scal, wdróż i napisz meldunek. Klucz do modelu wpisuje Valdo w panelu: dodaj to do `zlecenia/czeka-na-valda.md` z bezpośrednim linkiem, gdy tylko ekran z kroku 2 działa. Na klucz nie czekaj z krokiem 3.

## Kolejność i zatrzymania

Idziesz od kroku 1 do 6 bez czekania na zgodę między krokami. Po każdym kroku wypychasz zmiany i dopisujesz jedno zdanie do `zlecenia/meldunki/etap-1.md`: co już widać na ekranie.

Zatrzymujesz się tylko, gdy: silnika nie da się uruchomić, koszt dnia nie mieści się w limicie mimo ograniczenia pisania, albo potrzebne są prawa lub środki, których nie masz.
