# Zasady pracy w repozytorium pressroom

1. **Zakres wyznacza zlecenie** z `zlecenia/od-claude/`. Etapów nie zmieniasz i nie zaczynasz następnego bez polecenia Valda.
2. **Zero wartości na stałe.** Klucze, modele, ceny, limity, progi, godziny, strefa czasowa, języki, źródła i polecenia dla modelu mają pole w panelu i zapis w bazie. W środowisku kontenera wolno trzymać tylko to, bez czego program nie wstanie: adres publiczny, dostęp do bazy, klucz szyfrujący sekrety.
3. **Silnik AIHOT zmieniasz jak najmniej.** Nasze ekrany i tabele idą do modułu `modules/pressroom/`. Każdą zmianę poza modułem i folderami `site/`, `industry/` dopisujesz do `docs/zmiany-w-silniku.md`: plik, co, dlaczego.
4. **Bez nazwy i logo AIHOT** na ekranach. Pliki `LICENSE` i `NOTICE` silnika zostają.
5. **Ekrany po polsku, zwykłym językiem.** Żadnych kodów błędów i nazw technicznych bez wyjaśnienia. Układ na telefon (390 px), iPada i komputer. Komponenty z rejestru `rekinek-cloud/kit`, kolory z motywu.
6. **Najpierw przechodzisz sam.** Zanim cokolwiek oddasz, przechodzisz każdy przypadek przez ekran, od logowania do celu, na telefonie i komputerze, ze zrzutami.
7. **Codex odbiera etap, najwyżej dwie rundy.** Po drugiej rundzie rzeczy nieblokujące trafiają do `zlecenia/na-pozniej.md`, nie do kolejnej poprawki.
8. **Pytania do Valda** wpisujesz tylko do `zlecenia/czeka-na-valda.md`: krótko, z linkiem i zalecaną odpowiedzią. Nie zostawiasz ich w terminalu. Pytasz wyłącznie o to, co zmienia to, co Valdo zobaczy lub zapłaci. Resztę rozstrzygasz i zapisujesz w meldunku.
9. **Meldunek** ma dwie części: `zlecenia/meldunki/<nazwa>.md` (do 10 zdań, prosto, dla Valda) i `<nazwa>-technicznie.md`.
10. **Sekretów nie ma** w repozytorium, dziennikach ani na zrzutach. Sekret, który pojawił się w wyjściu polecenia, wymieniasz.
11. Commity i scalanie robisz Ty. Każdy krok zlecenia kończy się wypchnięciem na GitHub.
