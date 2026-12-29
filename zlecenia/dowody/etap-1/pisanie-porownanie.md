# Porównanie modeli do pisania (29.12)

Te same 10 newsów (4 angielskie, 3 chińskie, 3 polskie), to samo polecenie z panelu. Modele przez LiteLLM.

| Model | Koszt 10 tekstów (USD) | Średni czas | Bez czytelnej odpowiedzi | Z liczbą spoza źródła |
|---|---|---|---|---|
| pressroom-luna | 0.0038 | 2.8 s | 0 | 0 |
| pressroom-haiku | 0.0075 | 4.1 s | 2 | 0 |
| pressroom-gemini-lite | 0.0072 | 1.3 s | 0 | 0 |

**Wybór: pressroom-luna (GPT-6 Luna)** do wszystkich tekstów: czytelna odpowiedź za każdym razem, poprawna polszczyzna, konkrety z materiału, najniższy koszt. Haiku pisze bogaciej, ale dwa razy z trzech chińskich nie zmieścił odpowiedzi w limicie. Gemini Flash Lite pisze ogólnikowo i kosztuje dwa razy więcej.
Podobieństwo treści: pressroom-bge-m3 (wielojęzyczny).

## 1. 10 most popular robotics stories of 2026
The Robot Report · https://www.therobotreport.com/10-most-popular-robotics-stories-of-2026/

- `pressroom-luna`: **The Robot Report wskazał 10 najpopularniejszych historii o robotyce w 2026 roku**
  The Robot Report opublikował zestawienie 10 najpopularniejszych historii o robotyce w 2026 roku. Uwagę czytelników przyciągnęły między innymi duże przejęcia, plany wejścia na giełdę twórcy humanoidów i nowe testy takich robotów.
- `pressroom-haiku`: **10 najpopularniejszych historii robotyki w 2026 roku według The Robot Report**
  The Robot Report zestawił 10 najpopularniejszych materiałów o robotyce w 2026 roku, wśród których znalazły się przejęcia firm, debiut giełdowy producenta humanoidów i nowe próby humanoidów. Na pierwszym
- `pressroom-gemini-lite`: **Najpopularniejsze historie o robotyce w serwisie The Robot Report w 2026 roku**
  Serwis The Robot Report podsumował dziesięć najchętniej czytanych artykułów dotyczących branży robotycznej w minionym roku. Wśród najpopularniejszych tematów znalazły się przejęcia firm, debiuty giełdowe oraz nowe testy robotów humanoidalnych.

## 2. AI Media in 2026: The Rise of AI Entertainment and Interactive Worlds
Latent Space · https://latent.space/p/ai-media-2026/

- `pressroom-luna`: **AI coraz mocniej wkracza do rozrywki i interaktywnych światów**
  Generatywne media rozwijają się jako samodzielny segment rozrywki, obejmujący między innymi muzykę i mikrodramaty tworzone przez AI. W trzecim kwartale 18 z 20 najchętniej oglądanych tytułów w płatnych aplikacjach z mikrodramami wygenerowano przez AI, a Netflix przejął startup InterPositive za zgłoszone 587 mln dolarów.
- `pressroom-haiku`: **Treści generowane przez AI zdominowały mikrodramaty i przyciągają inwestycje w rozrywkę**
  Do trzeciego kwartału 18 z 20 najczęściej oglądanych tytułów w płatnych aplikacjach z mikrodramatami było wygenerowanych przez AI, a udział AI w nowych premierach w 16 wiodących aplikacjach poza Chinami wzrósł z 3% w Q1 do 67% w Q3. W marcu Netflix przejął, według doniesień za $587M, startup InterPositive Bena Afflecka, rozwijający modele do produkcji filmowej trenowane na materiałach nagranych podczas zdjęć.
- `pressroom-gemini-lite`: **Rozwój mediów generowanych przez sztuczną inteligencję w 2026 roku**
  W 2026 roku treści generowane przez sztuczną inteligencję zyskały dużą popularność w branży rozrywkowej, w tym w muzyce oraz krótkich formach wideo. Wzrost znaczenia tej technologii doprowadził do przejęć startupów przez duże firmy oraz wprowadzenia przez platformy cyfrowe narzędzi do oznaczania i filtrowania treści AI.

## 3. A guide to Congress’ big plans for Big Tech
The Verge · https://www.theverge.com/policy/1062287/democrats-congress-tech-policy-ai-data-centers

- `pressroom-luna`: **Demokraci zapowiadają śledztwa i regulacje dotyczące Big Tech**
  Demokraci zapowiadają, że w nowym Kongresie będą prowadzić dochodzenia dotyczące firm technologicznych i administracji oraz pracować nad regulacjami Big Tech i AI. Wśród tematów planowanego nadzoru są działania DOGE, Nvidia, powiązania finansowe administracji z branżą technologiczną oraz zagrożenia związane ze sztuczną inteligencją.
- `pressroom-haiku`: **Demokraci w Kongresie zapowiadają śledztwa wobec Nvidii, Elona Muska i wielkich firm technologicznych**
  Demokraci, którzy zdobyli większość w obu izbach Kongresu w wyborach śródokresowych w 2026 roku, planują szereg śledztw i kontroli wobec wielkich firm technologicznych i ich powiązań z administracją Donalda Trumpa. Wśród celów są Nvidia i jej prezes Jensen Huang, działalność Elona Muska i Departamentu Efektywności Rządu (DOGE) oraz darowizny na salę balową w Białym Domu.
- `pressroom-gemini-lite`: **Plany Demokratów w Kongresie dotyczące regulacji sektora Big Tech i nadzoru nad administracją**
  Demokraci w Kongresie przygotowują się do przeprowadzenia licznych dochodzeń oraz prac legislacyjnych wymierzonych w sektor technologiczny i działania administracji prezydenta Donalda Trumpa. Planowane kontrole obejmują między innymi działalność Elona Muska, relacje z firmą Nvidia oraz powiązania finansowe urzędników z przedstawicielami branży technologicznej.

## 4. Introducing Autonomous WAF: The attack is in the pattern
Cloudflare Blog · https://blog.cloudflare.com/autonomous-waf/

- `pressroom-luna`: **Cloudflare ogłasza Autonomous WAF do wykrywania ataków na podstawie wzorców ruchu**
  Cloudflare ogłosiło Autonomous WAF, funkcję analizującą ruch w strefie w czasie, by wykrywać anomalie, ataki sekwencyjne i skanowanie podatności. W pierwszej wersji, dostępnej w zamkniętej becie, funkcja powiadamia o wykrytej aktywności i rekomenduje regułę WAF, ale domyślnie nie blokuje ani nie weryfikuje ruchu.
- `pressroom-haiku`: **Autonomous WAF: nowa funkcja Cloudflare wykrywa ataki widoczne we wzorcach ruchu w czasie**
  Cloudflare zapowiedziało Autonomous WAF, opcjonalną funkcję Cloudflare WAF w zamkniętej becie, która analizuje ruch strony w czasie i wykrywa stanowe ataki oraz agentowe skanowanie, niewidoczne w pojedynczych żądaniach. Funkcja nie blokuje ruchu domyślnie, lecz alarmuje właściciela aplikacji i rekomenduje regułę WAF, a decyzję o jej wdrożeniu podejmuje zespół użytkownika.
- `pressroom-gemini-lite`: **Cloudflare wprowadza Autonomous WAF do wykrywania złożonych ataków sieciowych**
  Firma Cloudflare ogłosiła stworzenie narzędzia Autonomous WAF, które analizuje ruch sieciowy w czasie w celu identyfikacji anomalii oraz ataków typu stateful. Nowa funkcja w fazie zamkniętych testów beta wykrywa podejrzane wzorce aktywności i rekomenduje użytkownikom odpowiednie reguły blokujące.

## 5. 社区速递 172｜徕卡 Q2 Monochrom、国行 Apple 智能与派友 AI 账单
Sspai · https://sspai.com/post/121846

- `pressroom-luna`: **Społeczność Sspai o Leica Q2 Monochrom, Apple Intelligence i wydatkach na AI**
  Autor relacji kupił na rynku wtórnym aparat Leica Q2 Monochrom za 23 800 juanów i wykorzystuje go do fotografii ulicznej. W dyskusji o wydatkach na AI wzięło udział 373 użytkowników, a w głosowaniu o Apple Intelligence w Chinach kontynentalnych — 304.
- `pressroom-haiku`: _Brak czytelnej odpowiedzi (200): "length"_
- `pressroom-gemini-lite`: **Podsumowanie społeczności Sspai: Leica Q2 Monochrom, Apple Intelligence i wydatki użytkowników na AI**
  Serwis Sspai opublikował przegląd treści społecznościowych, w tym recenzję aparatu Leica Q2 Monochrom oraz dyskusje użytkowników na temat kosztów subskrypcji narzędzi sztucznej inteligencji. W materiale przedstawiono również opinie na temat działania funkcji Apple Intelligence w Chinach oraz zestawienie najciekawszych projektów i narzędzi stworzonych przez członków społeczności.

## 6. 刚刚，Codex 要颠覆 iPhone 应用开发，实测发现苹果还留了一手
爱范儿 · https://www.ifanr.com/1705161?utm_source=rss&utm_medium=rss&utm_campaign

- `pressroom-luna`: **Codex Cloud umożliwia podgląd aplikacji na iPhonie, ale nie zastępuje Xcode**
  OpenAI ogłosiło, że Codex Cloud obsługuje interaktywny podgląd aplikacji na iPhone’a i iPada. Podgląd w przeglądarce obsługuje tylko część funkcji SwiftUI, a instalacja natywnej aplikacji na iPhonie nadal wymaga Maca i Xcode.
- `pressroom-haiku`: **OpenAI: Codex Cloud daje podgląd aplikacji na iPhone bez konfiguracji Xcode, ale instalacja nadal wymaga Maca**
  OpenAI ogłosiło, że Codex Cloud obsługuje podgląd aplikacji na iPhone i iPad w czasie rzeczywistym, co pozwala tworzyć je bez konfiguracji Xcode. Funkcja jest dostępna dla użytkowników ChatGPT Plus, Pro i Business z uprawnieniami Codex Cloud, a przeniesienie gotowej aplikacji na iPhone nadal wymaga Maca i Xcode, a podgląd obsługuje tylko część SwiftUI.
- `pressroom-gemini-lite`: **OpenAI wprowadza funkcję podglądu aplikacji iOS w Codex Cloud bez konieczności używania Xcode**
  OpenAI udostępniło użytkownikom ChatGPT możliwość tworzenia i podglądu aplikacji na iPhone'a oraz iPada bezpośrednio w chmurze. Rozwiązanie to pozwala na generowanie kodu za pomocą sztucznej inteligencji, jednak pełne wdrożenie natywnych aplikacji na urządzenia nadal wymaga komputera Mac i oprogramowania Xcode.

## 7. 重构增长价值链，雅迪给出了穿越周期的方法论
钛媒体 · https://www.tmtpost.com/8255028.html

- `pressroom-luna`: **Yadea przedstawiła strategię wzrostu opartą na potrzebach użytkowników**
  Podczas szczytu poświęconego zmianom w sprzedaży detalicznej i wzrostowi Yadea zaprezentowała podejście, w którym potrzeby użytkowników wyznaczają kierunek rozwoju produktów i technologii. Firma chce połączyć innowacje produktowe, badania i rozwój, sprzedaż detaliczną oraz obsługę w jeden łańcuch wartości, a jej metodyka produktowa obejmuje inteligentne funkcje, osiągi i dopasowanie do użytkownika.
- `pressroom-haiku`: _Brak czytelnej odpowiedzi (200): "length"_
- `pressroom-gemini-lite`: **Yadea prezentuje strategię wzrostu opartą na potrzebach użytkowników**
  Firma Yadea zorganizowała szczyt poświęcony zmianom w handlu detalicznym oraz strategii rozwoju w nowym cyklu rynkowym. Przedsiębiorstwo stawia na personalizację produktów oraz integrację technologii, aby lepiej odpowiadać na zmieniające się oczekiwania konsumentów.

## 8. Jak uniknąć demograficznej katastrofy
GUS · https://cbs.new.stat.gov.pl/zbiory/jak-uniknac-demograficznej-katastrofy

- `pressroom-luna`: **Książka przedstawia propozycje odpowiedzi na kryzys demograficzny w Polsce**
  Publikacja Bartosza Marczuka i Michała Kota omawia problemy, szanse i wyzwania związane z kryzysem demograficznym w Polsce. Autorzy proponują między innymi zmiany w systemie wsparcia rodzin, bony mieszkaniowe dla rodzin z dziećmi oraz działania na rzecz imigracji i powrotu rodaków.
- `pressroom-haiku`: **Autorzy proponują recepty na kryzys demograficzny w Polsce, m.in. reformę 800+ i bony mieszkaniowe**
  Książka Bartosza Marczuka i Michała Kota „Jak uniknąć demograficznej katastrofy” przedstawia problemy, szanse i wyzwania związane z kryzysem demograficznym w Polsce. Autorzy proponują m.in. reformę programu 800+, bony mieszkaniowe dla rodzin z dziećmi, przyznanie rodzicom prawa głosu w imieniu niepełnoletnich dzieci oraz ramy dla mądrej imigracji.
- `pressroom-gemini-lite`: **Jak uniknąć demograficznej katastrofy: o ludnościowym PEGAZ-ie, równaniu rodzinnym i dobrym miejscu do życia**
  Autorzy Bartosz Marczuk i Michał Kot przedstawili w swojej publikacji analizę kryzysu demograficznego w Polsce oraz propozycje rozwiązań tego problemu. Książka zawiera koncepcje zmian systemowych, w tym reformę wsparcia rodzin, bony mieszkaniowe oraz przyznanie rodzicom prawa głosu w imieniu dzieci.

## 9. Rząd przyjął reformę Funduszu Kolejowego. Będzie 24 mld zł na inwestycje, ale są też zastrzeżenia kolejarzy i drogowców
Puls Biznesu · https://www.pb.pl/rzad-przyjal-reforme-funduszu-kolejowego-bedzie-24-mld-zl-na-inwestycje-ale-sa-tez-zastrzezenia-kolejarzy-i-drogowcow-1272826

- `pressroom-luna`: **Rząd przyjął reformę Funduszu Kolejowego z 24 mld zł na inwestycje**
  Rada Ministrów przyjęła projekt ustawy reformującej Fundusz Kolejowy. Reforma ma zapewnić stabilne, wieloletnie finansowanie inwestycji, ale szczegółowe zapisy projektu budzą zastrzeżenia kolejarzy i drogowców.
- `pressroom-haiku`: **Rząd przyjął reformę Funduszu Kolejowego: 24 mld zł na inwestycje, zastrzeżenia kolejarzy i drogowców**
  Rada Ministrów przyjęła projekt ustawy o Funduszu Kolejowym, który ma zapewnić stabilne, wieloletnie finansowanie inwestycji PKP Polskich Linii Kolejowych. Zgodnie z nagłówkiem na inwestycje ma być przeznaczone 24 mld zł, a kolejarze i drogowcy zgłaszają zastrzeżenia do projektu.
- `pressroom-gemini-lite`: **Rząd przyjął reformę Funduszu Kolejowego**
  Rada Ministrów przyjęła projekt ustawy dotyczący reformy Funduszu Kolejowego. Nowe przepisy mają zapewnić stabilne finansowanie inwestycji PKP Polskich Linii Kolejowych, choć budzą zastrzeżenia przedstawicieli branży kolejowej oraz drogowej.

## 10. "Amerykańska technologia to ryzyko". Europejskie firmy przenoszą zadania AI z USA do Europy
Business Insider Polska · https://businessinsider.com.pl/technologie/nowe-technologie/europejskie-firmy-odchodza-od-amerykanskich-modeli-ai-wybieraja-francje/ncvp534

- `pressroom-luna`: **Europejskie firmy przenoszą część zadań AI od amerykańskich dostawców**
  Część europejskich firm przenosi zadania AI z amerykańskich modeli do Mistrala i innych rozwiązań spoza USA. Decyzje wynikają m.in. z obaw o dostęp do usług i kontrolę nad danymi, a niektóre firmy wskazują też na koszty lub lepszą wydajność alternatywnych modeli.
- `pressroom-haiku`: **Europejskie firmy przenoszą zadania AI z USA do Europy po ograniczeniach dla modeli Anthropic**
  Po czerwcowym ograniczeniu przez USA dostępu cudzoziemców do modeli Fable 5 i Mythos 5 firmy Anthropic część europejskich firm przenosi zadania AI do modeli spoza USA, m.in. do Mistrala. Firmy wskazują na ryzyko uzależnienia od amerykańskich dostawców, a dla części z nich ważniejsze były koszt, elastyczność lub wydajność.
- `pressroom-gemini-lite`: **Europejskie firmy przenoszą zadania AI z USA do Europy w obawie przed ograniczeniami dostępu**
  Europejskie przedsiębiorstwa zaczęły rezygnować z amerykańskich narzędzi sztucznej inteligencji na rzecz rozwiązań europejskich. Decyzja ta wynika z obaw o bezpieczeństwo danych oraz ryzyka nagłego odcięcia dostępu do technologii przez rząd USA.

