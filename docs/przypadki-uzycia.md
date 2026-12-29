# Agencja prasowa: przypadki użycia

Kopia dokumentu Valda. Przy rozbieżności ze zleceniem etapu obowiązuje zlecenie.

Jeden projekt: agencja i Newsroom razem, na silniku AIHOT. Dokument mówi, co kto robi na ekranie i po czym poznać, że działa. Powstał po lekturze kodu i dokumentacji AIHOT; programu jeszcze nie uruchamiano.

Oznaczenia przy przypadkach:

- **Jest**: silnik AIHOT już to robi.
- **Ekran**: silnik to umie, ale nie ma do tego ekranu.
- **Nowe**: trzeba dobudować.

## Kto korzysta

- **Właściciel**: Valdo. Ustawia działy, źródła, modele, limity i ceny.
- **Redaktor**: na start Luna. Sprawdza i zatwierdza wydania.
- **Czytelnik**: czyta stronę, RSS albo newsletter.
- **Klient z agentem**: jego program pobiera newsy i płaci za dostęp.
- **Automat**: pracuje sam, bez niczyjego kliknięcia.

## Nowości: ekran startowy

Cel na start: zapanować nad nowościami. Valdo nie musi z góry wiedzieć, co go interesuje. Działy powstają później, z tego, co sam zaznaczy.

**N1. Otwiera Nowości.** Widzi, co przybyło od jego ostatniej wizyty: każda historia raz, z polskim tytułem, dwoma zdaniami streszczenia i liczbą źródeł. *Nowe*

**N2. Nie tonie.** Na górze jest krótka lista najważniejszych, reszta czeka pod „Pokaż pozostałe”, pogrupowana tematami. Nic nie znika po cichu. Długość listy ustawia w panelu. *Nowe*

**N3. Zaznacza jednym kliknięciem.** Przy każdej historii: „Śledź”, „Mniej takich”, „Zapisz”. Program od razu uwzględnia to w kolejności i pokazuje, dlaczego coś jest wysoko. *Zapisywanie: jest; reszta: nowe*

**N4. Dostaje propozycję działu.** Gdy zaznaczenia układają się w temat, program pyta: „Śledzisz już sześć historii o robotach magazynowych. Założyć dział?”. Valdo klika tak albo nie. *Nowe*

**N5. Wraca po przerwie.** Po kilku dniach dostaje jedno podsumowanie całego okresu zamiast setek pozycji. *Nowe*

## Wpływ na naszą działalność

**D1. Widzi ocenę przy historii.** Znak: szansa, zagrożenie, do wiadomości albo nie wiadomo. Obok: której aplikacji lub firmy dotyczy, jedno zdanie dlaczego i co można z tym zrobić. *Nowe*

**D2. Filtruje.** Wybiera np. same zagrożenia albo tylko sprawy dotyczące sprzedaży na Allegro. *Nowe*

**D3. Opisuje działalność.** W panelu jest lista: nasze aplikacje, sprzedaż, produkcja, kierunki na przyszłość. Opisy aplikacji przychodzą z Pilota, resztę Valdo dopisuje lub mówi swoimi słowami. Każdą pozycję można wyłączyć z oceny. *Nowe*

**D4. Poprawia ocenę.** Klika „Trafne” albo „Nietrafne” i może dodać zdanie komentarza. Kolejne oceny to uwzględniają. *Nowe*

**D5. Robi z newsa zadanie.** Jedno kliknięcie wysyła je do CRM z odnośnikiem do źródła i uzasadnieniem. Samo nic się nie wysyła. *Nowe*

**D6. Widzi szansę poza tym, co robimy.** Ważna nowość, która nie pasuje do żadnej naszej aplikacji, dostaje znak „nowy kierunek”, a nie niską ocenę. *Nowe*

Zasady oceny:

- Ocena wpływu nie ukrywa newsów i nie zmienia ich ważności. To osobna informacja obok.
- Ocena jest oznaczona jako wniosek programu, oddzielnie od faktów ze źródeł.
- Oceniane są tylko historie z krótkiej listy, a pozostałe po kliknięciu „Oceń”. Dzięki temu koszt jest pod kontrolą.
- Oceny widzi tylko Valdo i osoby, którym da dostęp. Nie trafiają na stronę publiczną, do RSS, newslettera ani do klientów.

## Właściciel

**W1. Loguje się do panelu.** Wchodzi na adres aplikacji i od pierwszego ekranu widzi logowanie. Działa, gdy bez logowania nie da się otworzyć żadnego ekranu panelu. *Nowe*

**W2. Zakłada dział.** Dział to dowolny wycinek świata: temat, branża, kraj, firma, klient albo ich połączenie. Valdo pisze jednym zdaniem, co chce śledzić, np. „opakowania kartonowe w Europie” albo „nowe modele AI”. Program proponuje nazwę, źródła i słowa kluczowe, a Valdo je poprawia i zatwierdza. Osobno wybiera języki wydania, godzinę i strefę czasową. Jedno źródło może zasilać wiele działów. Program nie ma żadnych działów wpisanych na stałe. Działa, gdy nowy dział wydaje brief bez zmiany w kodzie. *Nowe: AIHOT zna tylko jedną tematykę na całą stronę i liczy czas według Pekinu*

**W3. Dodaje źródło.** Wkleja adres strony, a program sam szuka kanału RSS i pokazuje ostatnie pozycje z tytułem i datą. Valdo klika „Dodaj”. Działa, gdy przed zapisaniem widać prawdziwe nagłówki. *Ekran*

**W4. Dodaje źródło bez RSS.** Program proponuje gotową trasę z RSSHub albo odczyt listy ze strony. Gdy żadna droga nie działa, mówi to wprost i podaje powód. *Ekran; podpowiadanie trasy: nowe*

**W5. Ustala wagę źródła.** Wybiera: źródło pierwotne, oficjalne konto albo media. Od tego zależy, jak łatwo news wchodzi do wydania. *Ekran*

**W6. Wstrzymuje albo przywraca źródło.** Jedno kliknięcie. Archiwum tego źródła zostaje. *Ekran*

**W7. Sprawdza, które źródła nie działają.** Lista pokazuje na górze te, które przestały odpowiadać albo zamilkły, z powodem i datą ostatniej pozycji. *Ekran*

**W8. Widzi, co które źródło wnosi.** Przy każdym: ile historii dało w tygodniu i ile było tylko w nim. Na tej podstawie decyduje, co wyrzucić. *Nowe*

**W9. Ustawia modele i klucze.** Wpisuje klucz, klika „Sprawdź” i wybiera model osobno do odsiewu, oceny, pisania i tłumaczenia. Po zapisaniu klucza nikt już nie zobaczy go w całości. *Wybór modelu: ekran; klucze w panelu: nowe*

**W10. Ustawia limit wydatków.** Podaje kwotę na dzień i na miesiąc. Przy 80% dostaje ostrzeżenie, przy 100% model przestaje pracować, a zbieranie trwa dalej. *Limit liczby wywołań: ekran; limit w złotych: nowe*

**W11. Sprawdza koszt.** Widzi dziś i ten miesiąc, z podziałem na działy i czynności. *Ekran; podział na działy: nowe*

**W12. Zmienia polecenia dla modelu.** Otwiera polecenie, poprawia je, próbuje na wczorajszych newsach i zapisuje. Może wrócić do poprzedniej wersji. *Nowe: dziś polecenia są w plikach*

**W13. Ustawia, co jest ważne.** Suwakami ustala próg wejścia do wydania, liczbę depesz i proporcję między „Temat dnia” a „Tylko u nas”. Od razu widzi, jak zmieniłoby to wczorajsze wydanie. *Nowe*

**W14. Zmienia nazwę, logo i kolory.** W panelu, bez przebudowy programu. *Nowe*

**W15. Dodaje redaktora.** Podaje adres e-mail i działy, które ta osoba może zatwierdzać. *Nowe*

## Redaktor

**R1. Przegląda wydanie przed publikacją.** Widzi temat dnia, depesze działów i sygnały do obserwacji. Przy każdym zdaniu z liczbą jest odnośnik do źródła. *Nowe*

**R2. Zatwierdza.** Jedno kliknięcie i wydanie idzie na stronę i do RSS. *Nowe: AIHOT publikuje sam*

**R3. Poprawia tekst.** Zmienia tytuł albo zdanie. Program nie nadpisuje potem tej poprawki. *Poprawki: ekran; całe wydanie: nowe*

**R4. Usuwa albo przesuwa depeszę.** Może też wskazać inny temat dnia. *Nowe*

**R5. Rozdziela lub łączy historie.** Gdy program skleił dwie różne sprawy albo rozbił jedną. *Ekran*

**R6. Rozstrzyga rozjazd.** Gdy źródła podają różne liczby, widzi je obok siebie z odnośnikami. Wybiera właściwą albo zostawia obie z adnotacją. *Nowe*

**R7. Nie zdążył zatwierdzić.** Dostaje przypomnienie. Wydanie czeka i samo nie wychodzi. *Nowe*

**R8. Prostuje błąd po publikacji.** Poprawia wydanie, a na stronie pojawia się informacja, co i kiedy zmieniono. *Nowe*

**R9. Wycofuje depeszę.** Znika ze strony, RSS i dostępu dla agentów. *Ekran*

**R10. Porównuje z ręcznym briefem.** Wkleja swój brief z tego dnia i zaznacza przy każdym temacie: jest, brakuje, błędna liczba. Program liczy wynik bramki jakości: co najmniej 4 dobre dni z 5. *Nowe*

## Czytelnik

**C1. Czyta dzisiejsze wydanie** na telefonie, po polsku lub angielsku, bez zakładania konta. *Strona: jest; polski i angielski: nowe*

**C2. Wybiera dział,** który go interesuje, albo kilka naraz. *Nowe*

**C3. Otwiera historię.** Widzi, kto o niej pisał, kiedy i czym relacje się różnią. Przechodzi do oryginału. *Lista relacji: jest; różnice: nowe*

**C4. Szuka w archiwum** po słowie i dacie. *Jest*

**C5. Czyta przez RSS,** całość albo jeden dział. *Jest; RSS działu: nowe*

**C6. Zapisuje się na newsletter.** Wybiera działy i język, potwierdza adres kliknięciem w mailu. Wypisuje się jednym kliknięciem. *Nowe, przez listmonk*

**C7. Zgłasza błąd** przy historii. Zgłoszenie trafia do redaktora. *Jest; ekran zgłoszeń: nowy*

## Klient z agentem

**A1. Zakłada dostęp.** Rejestruje się, dostaje klucz i darmową pulę na próbę. *Nowe*

**A2. Podłącza agenta.** Kopiuje gotowy adres do swojego asystenta i pyta np. „co nowego w opakowaniach?”. *Podłączenie: jest, ale bez kluczy*

**A3. Pobiera dane.** Każda historia ma tytuł, streszczenie, dział, datę i listę źródeł. *Jest; dział: nowy*

**A4. Płaci za zużycie.** Widzi liczbę pobrań i kwotę. Ceny ustawia właściciel w panelu. *Nowe, przez Lago*

**A5. Kończy mu się pula.** Agent dostaje jasny komunikat i odnośnik do doładowania. *Nowe*

**A6. Traci klucz.** Unieważnia stary i tworzy nowy. *Nowe*

**A7. Klient zakłada własny dział.** Opisuje jednym zdaniem, co chce śledzić, i codziennie dostaje swój brief mailem lub przez agenta. Inni klienci tego działu nie widzą. *Nowe*

## Automat

**M1. Zbiera nowe pozycje.** Częściej tam, gdzie dużo się dzieje. *Jest: najczęściej co 15 minut*

**M2. Odrzuca dokładne powtórki,** zanim cokolwiek trafi do modelu. *Jest*

**M3. Nie zalewa strony starymi newsami.** Po dodaniu źródła starsze pozycje idą do archiwum, nie do dzisiejszego wydania. *Jest*

**M4. Skleja relacje w historię,** także między językami: chińska i polska o tym samym to jedna historia. *Jest; działanie między językami: do sprawdzenia w próbie*

**M5. Wybiera temat dnia** według liczby niezależnych redakcji. Dziesięć tekstów z jednej liczy się raz. *Jest*

**M6. Wybiera „Tylko u nas”:** ważne newsy, które podało jedno źródło. Są oznaczone jako niepotwierdzone gdzie indziej. *Nowe*

**M7. Wykrywa rozjazdy w liczbach** i oddaje je redaktorowi. Nigdy nie uśrednia. *Nowe*

**M8. Pisze wydanie** wyłącznie z zebranych tekstów. Zdanie z liczbą bez źródła nie przechodzi. *Kontrola liczb: częściowo jest; wydanie z tematem dnia i sygnałami: nowe*

**M9. Tłumaczy wydanie.** Najpierw powstaje angielskie, z niego polskie. Liczby i nazwy muszą się zgadzać w obu. *Nowe*

**M10. Mało newsów.** Wydanie jest krótsze, bez dopychania słabymi pozycjami. Pusty dział ma jedno zdanie, że nic ważnego się nie wydarzyło. *Nowe*

**M11. Awaria modelu.** Zbieranie trwa, zaległości nadrabia po powrocie i nie płaci drugi raz za to samo. *Jest*

**M12. Awaria w dniu wydania.** Właściciel i redaktor dostają powiadomienie z przyczyną i tym, co można kliknąć. *Alarmy: są, tylko do chińskich komunikatorów; Telegram i e-mail: nowe*

**M13. Robi kopię bazy** co noc do Hetzner Object Storage. *Jest; ustawienie w panelu: nowe*

## Zasady prawne widoczne w programie

- Strona pokazuje własny tekst i odnośnik, nigdy cały cudzy artykuł. AIHOT ma tak ustawione domyślnie.
- Cudze zdjęcia są wyłączone, dopóki właściciel nie zaznaczy przy źródle, że ma do nich prawo. *Nowe*
- Przy źródle jest pole na warunki korzystania, a źródło zabraniające automatycznego pobierania można oznaczyć i pominąć. *Nowe*
- RSSHub i listmonk stoją jako osobne, niezmieniane usługi, bo mają licencję AGPL.
- Przed płatnym dostępem dla agentów model sprzedaży streszczeń powinien obejrzeć prawnik od prawa autorskiego.

## Co odpada z przepisu Luny

- **opentrends**: zastępuje go AIHOT.
- **FreshRSS**: AIHOT sam czyta kanały, więc byłby drugim programem do tego samego.
- **Trafilatura**: AIHOT sam wyciąga tekst artykułu. Wraca, jeśli próba pokaże, że polskie lub chińskie strony czyta źle.
- **Superdesk**: zgodnie z przepisem dopiero przy większej redakcji.

Zostają RSSHub i listmonk.

## Kolejność

**Etap 1. Działający pressroom.** N1–N3, N5, W1, W3–W7, W9–W11, M1–M6 i M11, a także polskie tytuły i streszczenia. Wynik: Valdo rano otwiera jeden ekran i widzi wszystko, co nowe, bez powtórek, przez 7 dni z rzędu bez ręcznej pomocy. Znany jest prawdziwy koszt jednego dnia.

**Etap 2. Działy, redakcja i bramka jakości.** N4, W2, W8, W12, W13, W15, R1–R10, M7–M10, M12 i M13. Wynik: 5 dni porównań z ręcznym briefem.

**Etap 3. Czytelnicy.** W14 i C1–C7. Wynik: publiczna strona i pierwszy wysłany newsletter.

**Etap 4. Płatny dostęp.** A1–A7. Wynik: pierwszy obcy agent pobiera newsy, a zużycie jest policzone.

**Odłożone: wpływ na naszą działalność.** D1–D6. Ruszają dopiero na polecenie Valda, gdy pressroom działa.

Do końca etapu 2 strona jest dostępna tylko po zalogowaniu.
