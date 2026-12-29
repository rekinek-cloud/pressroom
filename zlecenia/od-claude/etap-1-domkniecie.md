# Domknięcie etapu 1

Podstawa: przegląd kodu na commicie `fa6d39c`. Kroki 1–6 są zbudowane. To zlecenie zamyka etap, nie dodaje nowych funkcji. Etapu 2 nie zaczynasz.

Pozycje 1, 4, 6, 7 i 8 z `zlecenia/na-pozniej.md` wracają do etapu 1, bo łamią jego przypadki albo zasadę 2.

## A. Klucz i modele (wykonujesz po słowie „załóż” od Valda)

1. W LiteLLM na dev załóż osobny klucz `pressroom` z własnym limitem 50 USD na 30 dni i dostępem tylko do wybranych modeli. To drugi bezpiecznik obok limitu w panelu.
2. Wpisz go **przez panel** (dostawca „LiteLLM”), nie do pliku ani skryptu. Klucza nie pokazuj w wyjściu poleceń ani na zrzutach.
3. Modele wybierz z listy dostępnej w LiteLLM: tani do oceny i porządkowania, do pisania taki, który pisze poprawną polszczyzną, wielojęzyczny do podobieństwa treści. Porównaj 2–3 modele do pisania na tych samych 10 newsach (4 angielskie, 3 chińskie, 3 polskie) i zapisz teksty obok siebie w `zlecenia/dowody/etap-1/pisanie-porownanie.md`. Koszt porównania do 5 zł.
4. Przewidywany koszt dnia ma być poniżej 7 zł, żeby limit 10 zł nie zatrzymywał pracy w ruchliwy dzień.
5. Na 659 czekających wpisach pilnuj limitu. Jeśli nie wystarczy, zostaw resztę na następny dzień; limitu nie podnosisz.

## B. Poprawki, które muszą wejść

**B1. „Śledź” i „Zapisz” nie mogą ginąć.** Dziś znak jest przypięty do klucza `a<wpis>` albo `s<sprawa>`. Gdy pojedynczy wpis dostanie sprawę albo sprawy się scalą, klucz się zmienia: sprawa znika ze Śledzonych i Zapisanych i nie wraca na górę. To dzieje się właśnie wtedy, gdy przychodzą nowe fakty. Przypnij znak trwale do wpisu i wyliczaj sprawę przy odczycie. Po rozdzieleniu znak zostaje przy wpisie, który Valdo zaznaczył. Test: zaznacz wpis, dołącz do niego drugi, scal z inną sprawą, rozdziel.

**B2. Łączenie wraca po awarii i po limicie.** Dziś po braku modelu lub limicie sprawy łączy prosta reguła i tak już zostaje, więc zostają powtórki. Oznacz takie wpisy i połącz je ponownie, gdy model wróci. Ręcznych rozdzieleń nie ruszaj.

**B3. Krótka lista ma być pełna.** Gdy spraw z wieloma źródłami jest mało, lista ma 5 pozycji zamiast 20. Limit miejsc dla jednego źródła działa tylko wtedy, gdy wypiera sprawy z wieloma źródłami. Wolne miejsca zapełniają najwyżej ocenione sprawy z jednego źródła.

**B4. Klucz nie idzie pod nowy adres.** Zmiana adresu dostawcy wymaga ponownego wpisania klucza.

**B5. „Dlaczego tu?” mówi prawdę.** Dziś przy śledzonej sprawie zawsze stoi „jest na górze”, a na górę idzie tylko ta z nowymi faktami.

**B6. Zero wartości na stałe.** Do panelu, do zwiniętej grupy „Zaawansowane”, przenieś: granicę „tylko nagłówek” (osobno dla chińskiego), ile znaków tekstu dostaje model, temperaturę i długość odpowiedzi każdej czynności, liczbę ponowień, po jakim czasie „zbieranie stoi”, przerwę zerującą licznik dni, wielkość i czas streszczenia po nieobecności, długość sesji, liczbę błędnych logowań i czas blokady, progi łączenia spraw oraz podpowiadane adresy dostawców. W kodzie zostają tylko stałe techniczne bez wpływu na wynik; wypisz je z uzasadnieniem w meldunku technicznym.

**B7. Ekran modeli w jednym kroku.** Dziś to pięć osobnych formularzy z 15 polami i pięcioma przyciskami „Zapisz”. Zrób: dostawca, jeden model do tekstów, jeden do podobieństwa treści, jeden przycisk „Zapisz i sprawdź”. Osobny wybór dla każdej czynności jest pod „Ustaw osobno”. Ceny widać jako tekst (`0,10`, nie `0.09999999999999999`), a pole ceny pojawia się tylko wtedy, gdy dostawca jej nie podał. Ekran ostrzega o braku modelu do łączenia lub podobieństwa.

**B8. Testy dla B3, B5, B6, B7 i B10 z pierwszego odbioru,** które były sprawdzone tylko w kodzie. Bankier.pl: pokaż na działającej aplikacji, że jego nowy wpis jest w Newsach.

**B9. Chińskie polecenia silnika.** Panel podmienia tylko `group_gray`. Wypisz, które inne płatne wywołania silnika naprawdę ruszają. Zbędne wyłącz, potrzebnym daj polskie polecenie w panelu.

## C. Miary z prawdziwym modelem

1. **30 par** według zlecenia etapu 1, na prawdziwych newsach. Próg: 16 z 20 połączonych i najwyżej 1 błąd w dziesiątce kontrolnej. Lista par z linkami do `dowody/etap-1/pary.md`.
2. **40 losowych historii** ze źródłem obok: liczby, także zapisane słownie, i nazwy własne. Zero zmyślonych. Tabela do `dowody/etap-1/historie.md`.
3. **Koszt** pełnej doby z rozliczenia dostawcy, w podziale na czynności.
4. **15 niedziałających źródeł**: nazwa, adres, powód i co można zrobić, do `dowody/etap-1/zrodla-niedzialajace.md`. Zamienników nie wybierasz.

Gdy miara nie wychodzi, najpierw popraw polecenie lub model, najwyżej 3 próby. Potem opisz wynik i idź dalej.

## D. Odbiór i 7 dni

- Odbiór przez agenta Claude nie zastępuje Codexa i nie zużywa jego rund. Codex ma do dwóch: pierwszą po częściach A–C, drugą tylko dla pozycji, które zablokował. Do jego polecenia dopisz to zlecenie.
- Codex rusza dopiero, gdy części A–C mają dowody w repozytorium, w tym koszt pełnej doby. Wcześniejszy start zużyłby rundę na „BRAK DOWODU”. Zegara na serwerze nie ustawiasz i blokady trybu automatycznego nie obchodzisz. Uruchamiasz skrypt `scripts/codex/odbior-etap-1.sh` sam, jako ostatni krok.
- Licznik 7 dni liczy się od chwili, gdy działa model, a część B jest wdrożona. Wcześniejsze dni się nie liczą.
- Popraw `zlecenia/na-pozniej.md` i `zlecenia/czeka-na-valda.md`, napisz meldunek w dwóch częściach.

## E. Uzupełnienie po przeglądzie commita `7e8fbcd`

Z `zlecenia/na-pozniej.md` wracają dwie pozycje. Reszta zostaje na później.

**E1. Pozycja 11: stare wpisy nie są nowością.** Nowe źródło bez dat przy drugim pobraniu wpuszcza do Newsów około 70 starych wpisów i za nie płaci. Wszystko, co było na liście przy pierwszym pobraniu, zapamiętaj jako znane, także pozycje ponad limit „ile starych wpisów pobrać”. Nowością jest tylko to, czego na tej liście nie było. Test: źródło bez dat z 75 pozycjami, limit 5, dwa pobrania, potem jedna naprawdę nowa pozycja. W Newsach ma być dokładnie jedna.

**E2. Pozycja 15: progi do panelu.** `TIE_MIN_CONFIDENCE`, progi z `events/signals.ts` i `events/graph.ts`, 30 minut przy nowym źródle i 2000 znaków do podobieństwa przenieś do „Zaawansowane”. To zasada 2.

**E3. Przed Codexem** zaktualizuj oba meldunki (nadal opisują stan sprzed domknięcia) i dodaj zrzuty nowego ekranu modeli i Newsów z prawdziwymi polskimi tekstami, na telefonie i komputerze.

Kolejność: E1 i E2 teraz, w czasie gdy kolejka się opracowuje. Potem część C, E3 i Codex.
