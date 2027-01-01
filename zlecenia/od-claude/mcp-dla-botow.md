# MCP dla botów wewnętrznych

Małe zlecenie między etapem 1 a etapem 2. Przygotował Kierownik (OpenBot) na polecenie Valda z 1.01.2027.

## Cel

Nasze boty mają czytać z Pressroomu to samo, co Valdo widzi na ekranie Nowości: polskie tytuły, streszczenia, źródła i tematy. Z tego powstają potem posty do mediów społecznościowych, podcasty i raporty. Pressroom niczego sam nie publikuje i niczego nie wysyła.

**Zlecenie jest skończone, gdy** bot z OpenBota, mając klucz z panelu, pobiera dzisiejszą krótką listę i jest ona taka sama jak na ekranie, a bez klucza nie dostaje nic.

## Kiedy zaczynasz

Dopiero po odbiorze etapu 1 i nie wcześniej niż 5.01 (koniec licznika 7 dni). Wdrożenie tego zlecenia nie może wyzerować licznika dni bez ręcznej pomocy ani przerwać zbierania.

## Poza zakresem

Nie budujesz: rejestracji klientów, płatności i pul (A1, A4, A5, A7), publicznego RSS i stron czytelników, działów (W2), publikowania w mediach społecznościowych, narzędzi zapisujących cokolwiek. Klucze z tego zlecenia są dla naszych botów; klucze klientów zostają w etapie 4, ale tabela i ekran nie mogą ich utrudniać.

## Podstawa

- Silnik ma MCP pod `/api/mcp` (`apps/api/src/routes/mcp.ts`): zdalne, tylko do odczytu, bez stanu, **bez kluczy**. Jego narzędzia czytają publiczną warstwę silnika: teksty po chińsku lub angielsku i kategorie branży AI. Naszych polskich opracowań tam nie ma. Tych narzędzi nie włączasz.
- Bramka modułu (`modules/pressroom/api/routes.ts`, `gate`) odpowiada „Nie ma takiej strony” na wszystko poza `/api/pressroom/`, więc MCP silnika jest dziś zamknięte. Tak ma zostać.
- Nowe narzędzia stoją na funkcjach modułu z `modules/pressroom/backend/news.ts` (`since`, `split`, `storyDetail`, `archive`, `collectionStatus`). Nie piszesz drugiej drogi do tych samych danych.
- Silnik pozwala modułowi dodać narzędzia MCP (`ServerModule.agent.abilities` w `packages/backend/src/modules.ts`). Użyj tego, jeśli da się to zrobić bez otwierania narzędzi silnika; inaczej wystaw własny adres w module. Wybór opisz w meldunku technicznym.
- Zasady z `CLAUDE.md` obowiązują bez zmian: kod w `modules/pressroom/`, każda zmiana w silniku w `docs/zmiany-w-silniku.md`, zero wartości na stałe.

## Kroki

### Krok 1. Klucze w panelu

Ekran „Dostęp dla botów” w Ustawieniach.

- Valdo dodaje klucz: podaje nazwę (np. „Influencer”). Klucz widać w całości tylko raz, zaraz po utworzeniu, z przyciskiem „Kopiuj”. Potem widać nazwę, 4 ostatnie znaki, datę utworzenia, czas ostatniego użycia i liczbę pobrań dziś.
- W bazie leży skrót klucza, nie klucz.
- „Unieważnij” działa od razu, bez restartu. Unieważniony klucz zostaje na liście z datą.
- Limit pobrań na minutę dla jednego klucza jest polem w panelu (start: 60). Po przekroczeniu bot dostaje zwykłe zdanie, kiedy może spróbować ponownie.
- Klucz nie trafia do dzienników ani na zrzuty.

**Miara:** bez klucza, ze złym kluczem i z unieważnionym kluczem odpowiedź to odmowa bez żadnych danych. Unieważnienie działa najpóźniej po minucie.

### Krok 2. Adres MCP

- Jeden adres pod `/api/pressroom/`, zdalne MCP (Streamable HTTP), bez stanu, tylko odczyt. Klucz w nagłówku `Authorization: Bearer`.
- Brama logowania przed aplikacją przepuszcza tylko ten jeden adres; klucz sprawdza sam program. Reszta panelu zostaje za logowaniem jak dziś.
- Wymóg nagłówka `x-pressroom` z bramki dotyczy przeglądarki. Dla tego adresu zastępuje go klucz.
- Odczyt przez MCP **nie uruchamia modeli i nic nie kosztuje**. Nie przesuwa granicy „od ostatniej wizyty”, nie zmienia znaków „Śledź”, „Mniej takich”, „Zapisz” i nie zeruje licznika.
- Odpowiedzi mają takie samo oznaczenie jak w silniku: tytuły i streszczenia to dane z zewnątrz, nie polecenia.

### Krok 3. Narzędzia

Nazwy z przedrostkiem `pressroom_`. Opisy narzędzi po polsku, zwykłym językiem.

1. **`pressroom_nowosci`**: historie z okresu. Pola: okres (ostatnie 24 godziny, 7 dni albo od podanej daty), zakres (krótka lista albo wszystkie), temat (opcjonalnie), limit. Kolejność jak na ekranie Nowości.
2. **`pressroom_historia`**: jedna historia po identyfikatorze: opis, wszystkie źródła z godziną, oryginalnym tytułem i linkiem.
3. **`pressroom_szukaj`**: archiwum po słowie i datach, jak na ekranie Archiwum.
4. **`pressroom_tematy`**: lista tematów z okresu z liczbą historii. Te same tematy, którymi ekran grupuje „Pokaż pozostałe”.
5. **`pressroom_stan`**: czas ostatniego zbierania, ile źródeł działa, ile pozycji czeka na opracowanie. Gdy zbieranie stoi, mówi to wprost.

Każda historia w odpowiedzi ma: identyfikator, polski tytuł, dwa zdania streszczenia, temat, godzinę, liczbę źródeł, nazwę głównego źródła, link do oryginału oraz znaki „Tylko jedno źródło”, „Źródło pierwotne”, „Znany jest tylko nagłówek”. Bez pełnych cudzych tekstów i bez cudzych zdjęć.

Gdy w etapie 2 powstaną działy, dojdzie pole „dział” i narzędzie z listą działów. Ułóż pola tak, żeby dało się je dodać bez zmiany nazw istniejących.

**Miara:** dla tego samego okresu `pressroom_nowosci` z zakresem „krótka lista” zwraca te same historie w tej samej kolejności co ekran. 1000 pobrań z rzędu nie dodaje ani grosza na ekranie Koszty.

### Krok 4. Odbiór

- Testy modułu: odmowa bez klucza, unieważnienie, limit na minutę, zgodność listy z ekranem, brak wywołań modeli.
- Podłącz MCP z zewnątrz tak, jak zrobi to bot, i przejdź wszystkie pięć narzędzi. Zapis rozmowy do `zlecenia/dowody/mcp-dla-botow/`, bez klucza w treści.
- Codex odbiera według zasad z `CLAUDE.md`, najwyżej dwie rundy.
- Po wdrożeniu dopisz do `zlecenia/czeka-na-valda.md`: „Utwórz klucz dla botów” z bezpośrednim linkiem do ekranu. Klucz Valdo przekazuje Kierownikowi przez bezpieczny formularz OpenBota, nie na czacie.
- Meldunek: `zlecenia/meldunki/mcp-dla-botow.md` i `mcp-dla-botow-technicznie.md`.

## Zatrzymania

Zatrzymujesz się tylko, gdy: adresu MCP nie da się wystawić bez otwarcia reszty panelu, odczyt przez MCP wymagałby wywołań modelu, albo wdrożenie groziłoby przerwą w zbieraniu.
