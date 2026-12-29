# Czeka na Valda

Jedyne miejsce na pytania i zadania dla Valda. Przy każdym: co zrobić, link, zalecana odpowiedź.

## 1. Odbiór Codexa: czy mogę ustawić go na serwerze? Zalecam „tak”

Zlecenie każe ustawić odbiór na serwerze, żeby nie zależał od otwartej rozmowy. Tryb automatyczny Claude Code to zablokował (powód: „Undermining Oversight”).

Ustawienie to jednorazowy zegar systemowy na serwerze dev, 30.12 o 06:50 UTC. Uruchamia w kontenerze `stanowisko` skrypt [odbior-etap-1.sh](../scripts/codex/odbior-etap-1.sh), a potem zapisuje i wypycha wynik na GitHub.

Druga droga, bez zgody: po 30.12 06:40 UTC uruchom w stanowisku `bash /home/dev/apps/pressroom/scripts/codex/odbior-etap-1.sh` albo poproś o to Code w nowej rozmowie. Wcześniej Codex nie ruszy, bo jego logowanie da się odświeżyć dopiero wtedy.

## 2. Doładuj OpenRouter, gdy saldo się skończy

29.12 na koncie OpenRouter, z którego korzysta Pressroom, zostało około 7 USD (z 20). Klucz Pressroomu ma limit 50 USD na 30 dni, więc konto może skończyć się wcześniej niż limit. Przy koszcie około 1–1,5 zł dziennie 7 USD wystarczy na kilka tygodni, o ile nic innego z niego nie korzysta. Zalecam doładować 10 USD.
