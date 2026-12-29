// Every setting the panel has: its description, default and limits. Shared by the server and the screens.

export type SettingType = "number" | "text" | "bool" | "choice" | "timezone";

export interface SettingDef {
  key: string;
  section: "ogolne" | "koszty" | "zrodla" | "newsy" | "kopie" | "opracowanie" | "laczenie" | "logowanie";
  label: string;
  help: string;
  type: SettingType;
  default: number | string | boolean;
  min?: number;
  max?: number;
  choices?: readonly { value: string; label: string }[];
  unit?: string;
  /** Shown only in the folded group „Zaawansowane”. */
  advanced?: boolean;
}

export const SECTIONS: Record<SettingDef["section"], string> = {
  ogolne: "Ogólne",
  newsy: "Ekran „Newsy”",
  zrodla: "Źródła i pobieranie",
  koszty: "Limity kosztów",
  kopie: "Kopie zapasowe",
  opracowanie: "Opracowanie przez model",
  laczenie: "Łączenie w sprawy",
  logowanie: "Logowanie",
};

export const SETTINGS: readonly SettingDef[] = [
  { key: "timezone", section: "ogolne", label: "Strefa czasowa", help: "Według niej liczymy dni, godziny na ekranach i dzienny limit.", type: "timezone", default: "Europe/Warsaw" },
  { key: "language", section: "ogolne", label: "Język opracowań", help: "W tym języku model pisze tytuły i streszczenia.", type: "text", default: "polski" },
  { key: "sourceUtcOffset", section: "ogolne", label: "Godzina bez strefy w źródle", help: "Gdy źródło podaje godzinę bez strefy, przyjmujemy to przesunięcie względem czasu uniwersalnego, np. +01:00.", type: "text", default: "+00:00" },
  { key: "topics", section: "newsy", label: "Tematy", help: "Po przecinku. Model przypisuje każdej sprawie jeden z nich; po nich grupujemy pozostałe sprawy.", type: "text", default: "Gospodarka, Firmy, Technologia, Prawo i urzędy, Polityka, Świat, Nauka, Zdrowie, Społeczeństwo, Kultura, Sport, Inne" },
  { key: "shortListSize", section: "newsy", label: "Długość krótkiej listy", help: "Ile spraw widać od razu, bez klikania.", type: "number", default: 20, min: 5, max: 100 },
  { key: "singleSourceSlots", section: "newsy", label: "Miejsca dla spraw z jednego źródła", help: "Tyle miejsc na krótkiej liście może zająć ważna sprawa, o której pisze tylko jedna redakcja.", type: "number", default: 5, min: 0, max: 50 },
  { key: "singleSourceMinScore", section: "newsy", label: "Od jakiej oceny sprawa z jednego źródła jest ważna", help: "Ocena od 0 do 100. Niżej sprawa zostaje na liście pozostałych.", type: "number", default: 70, min: 0, max: 100 },
  { key: "visitBreakHours", section: "newsy", label: "Po ilu godzinach przerwy zaczyna się nowa wizyta", help: "Nowa wizyta przesuwa granicę „od ostatniego razu”.", type: "number", default: 4, min: 1, max: 72, unit: "godz." },
  { key: "summaryAfterDays", section: "newsy", label: "Po ilu dniach nieobecności pokazać streszczenie", help: "Jedno zbiorcze streszczenie całego okresu nad listą.", type: "number", default: 3, min: 1, max: 60, unit: "dni" },
  { key: "freshnessHours", section: "newsy", label: "Po ilu godzinach wpis przestaje być nowością", help: "Starsze zaległości nie są opracowywane bez Twojego kliknięcia.", type: "number", default: 48, min: 6, max: 720, unit: "godz." },
  { key: "secondVote", section: "newsy", label: "Druga ocena przy progu", help: "Gdy ocena jest blisko progu, model ocenia drugi raz i bierzemy średnią. Kosztuje trochę więcej.", type: "bool", default: true },
  { key: "secondVoteBand", section: "newsy", label: "Jak blisko progu", help: "Ile punktów od progu oceny uruchamia drugą ocenę.", type: "number", default: 8, min: 1, max: 30 },
  { key: "scoreThreshold", section: "newsy", label: "Próg oceny", help: "Sprawy od tej oceny traktujemy jako ważne.", type: "number", default: 60, min: 0, max: 100 },
  { key: "writingMode", section: "koszty", label: "Dla których wpisów pisać streszczenie", help: "„Tylko ważne” obniża koszt: pozostałe wpisy dostają sam przetłumaczony tytuł.", type: "choice", default: "wszystkie", choices: [{ value: "wszystkie", label: "Dla wszystkich" }, { value: "wazne", label: "Tylko ważne (od progu oceny)" }] },
  { key: "backfillCount", section: "zrodla", label: "Ile starych wpisów pobrać z nowego źródła", help: "Trafiają do archiwum, nie do nowości.", type: "number", default: 5, min: 0, max: 50 },
  { key: "minIntervalMinutes", section: "zrodla", label: "Najkrótszy odstęp między pobraniami", help: "Żadne źródło nie będzie sprawdzane częściej.", type: "number", default: 30, min: 10, max: 1440, unit: "min" },
  { key: "silentFactor", section: "zrodla", label: "Kiedy źródło uznać za milczące", help: "Ile razy dłużej niż zwykle źródło nic nie publikuje.", type: "number", default: 4, min: 2, max: 30, unit: "razy" },
  { key: "silentMinDays", section: "zrodla", label: "Najkrótsze milczenie, które zgłaszamy", help: "Krótsza cisza nie jest problemem.", type: "number", default: 7, min: 1, max: 120, unit: "dni" },
  { key: "rsshubUrl", section: "zrodla", label: "Adres pomocnika dla stron bez kanału", help: "Wewnętrzna usługa RSSHub. Zmień tylko, gdy przenosisz ją gdzie indziej.", type: "text", default: "http://rsshub:1200" },
  { key: "dailyLimitPln", section: "koszty", label: "Limit dzienny", help: "Po jego osiągnięciu modele stają. Newsy nadal się zbierają.", type: "number", default: 10, min: 0, max: 10000, unit: "zł" },
  { key: "monthlyLimitPln", section: "koszty", label: "Limit miesięczny", help: "Działa obok dziennego.", type: "number", default: 200, min: 0, max: 100000, unit: "zł" },
  { key: "warnPercent", section: "koszty", label: "Ostrzegaj od", help: "Przy tym procencie limitu pojawia się ostrzeżenie.", type: "number", default: 80, min: 10, max: 100, unit: "%" },
  { key: "usdPln", section: "koszty", label: "Kurs dolara", help: "Ceny modeli są w dolarach, koszt liczymy w złotych. Popraw, gdy kurs się zmieni.", type: "number", default: 3.7, min: 0.5, max: 20, unit: "zł" },
  { key: "backupHour", section: "kopie", label: "Godzina codziennej kopii bazy", help: "Kopia zostaje na dysku serwera.", type: "number", default: 3, min: 0, max: 23, unit: "godz." },
  { key: "backupKeepDays", section: "kopie", label: "Ile dni trzymać kopie", help: "Starsze są usuwane.", type: "number", default: 14, min: 1, max: 365, unit: "dni" },
  { key: "headlineMinChars", section: "opracowanie", label: "Od ilu znaków treść to więcej niż nagłówek", help: "Krótsza treść oznacza, że znamy tylko nagłówek.", type: "number", default: 80, min: 0, max: 2000, unit: "znaków", advanced: true },
  { key: "headlineMinCharsZh", section: "opracowanie", label: "To samo dla tekstu po chińsku", help: "Chińskie zdanie mówi tyle samo w mniejszej liczbie znaków.", type: "number", default: 30, min: 0, max: 2000, unit: "znaków", advanced: true },
  { key: "inputChars", section: "opracowanie", label: "Ile znaków tekstu dostaje model", help: "Dłuższy tekst skracamy: zostaje początek i koniec.", type: "number", default: 9000, min: 1000, max: 100000, unit: "znaków", advanced: true },
  { key: "inputTailChars", section: "opracowanie", label: "Ile z tego to koniec tekstu", help: "Tyle znaków z końca długiego tekstu dostaje model.", type: "number", default: 2000, min: 0, max: 20000, unit: "znaków", advanced: true },
  { key: "numberRepairs", section: "opracowanie", label: "Ile razy pisać od nowa przy zmyślonej liczbie", help: "Potem streszczenie jest wstrzymane.", type: "number", default: 1, min: 0, max: 3, advanced: true },
  { key: "temp_ocena", section: "opracowanie", label: "Ocena ważności: swoboda modelu", help: "0 to odpowiedzi najbardziej powtarzalne, 2 najbardziej swobodne.", type: "number", default: 0.1, min: 0, max: 2, advanced: true },
  { key: "len_ocena", section: "opracowanie", label: "Ocena ważności: najdłuższa odpowiedź", help: "Liczona w tokenach, czyli kawałkach słów.", type: "number", default: 512, min: 512, max: 8000, unit: "tokenów", advanced: true },
  { key: "temp_pisanie", section: "opracowanie", label: "Pisanie po polsku: swoboda modelu", help: "0 to odpowiedzi najbardziej powtarzalne, 2 najbardziej swobodne.", type: "number", default: 0.1, min: 0, max: 2, advanced: true },
  { key: "len_pisanie", section: "opracowanie", label: "Pisanie po polsku: najdłuższa odpowiedź", help: "Liczona w tokenach, czyli kawałkach słów.", type: "number", default: 900, min: 512, max: 8000, unit: "tokenów", advanced: true },
  { key: "temp_tytul", section: "opracowanie", label: "Sam tytuł: swoboda modelu", help: "0 to odpowiedzi najbardziej powtarzalne, 2 najbardziej swobodne.", type: "number", default: 0.1, min: 0, max: 2, advanced: true },
  { key: "len_tytul", section: "opracowanie", label: "Sam tytuł: najdłuższa odpowiedź", help: "Liczona w tokenach, czyli kawałkach słów.", type: "number", default: 512, min: 512, max: 8000, unit: "tokenów", advanced: true },
  { key: "temp_porzadkowanie", section: "opracowanie", label: "Porządkowanie faktów: swoboda modelu", help: "0 to odpowiedzi najbardziej powtarzalne, 2 najbardziej swobodne.", type: "number", default: 0.1, min: 0, max: 2, advanced: true },
  { key: "len_porzadkowanie", section: "opracowanie", label: "Porządkowanie faktów: najdłuższa odpowiedź", help: "Liczona w tokenach, czyli kawałkach słów.", type: "number", default: 700, min: 512, max: 8000, unit: "tokenów", advanced: true },
  { key: "temp_laczenie", section: "opracowanie", label: "Łączenie w sprawy: swoboda modelu", help: "0 to odpowiedzi najbardziej powtarzalne, 2 najbardziej swobodne.", type: "number", default: 0, min: 0, max: 2, advanced: true },
  { key: "len_laczenie", section: "opracowanie", label: "Łączenie w sprawy: najdłuższa odpowiedź", help: "Liczona w tokenach, czyli kawałkach słów.", type: "number", default: 512, min: 512, max: 8000, unit: "tokenów", advanced: true },
  { key: "temp_podsumowanie", section: "opracowanie", label: "Streszczenie po nieobecności: swoboda modelu", help: "0 to odpowiedzi najbardziej powtarzalne, 2 najbardziej swobodne.", type: "number", default: 0.1, min: 0, max: 2, advanced: true },
  { key: "len_podsumowanie", section: "opracowanie", label: "Streszczenie po nieobecności: najdłuższa odpowiedź", help: "Liczona w tokenach, czyli kawałkach słów.", type: "number", default: 900, min: 512, max: 8000, unit: "tokenów", advanced: true },
  { key: "retryMinutes", section: "opracowanie", label: "Po ilu minutach ponawiać po błędzie", help: "Po przecinku. Ile liczb, tyle ponowień.", type: "text", default: "5, 10, 20, 40, 60, 120, 240, 360", advanced: true },
  { key: "badAnswers", section: "opracowanie", label: "Ile nieczytelnych odpowiedzi modelu znosimy", help: "Każde ponowienie kosztuje.", type: "number", default: 3, min: 1, max: 10, advanced: true },
  { key: "extractRetries", section: "opracowanie", label: "Ile prób pobrania treści strony", help: "Potem model dostaje to, co jest.", type: "number", default: 3, min: 1, max: 10, advanced: true },
  { key: "outageMinutes", section: "opracowanie", label: "Co ile minut próbować, gdy dostawca nie działa", help: "Czekające wpisy nie tracą przez to prób.", type: "number", default: 15, min: 1, max: 1440, unit: "min", advanced: true },
  { key: "providerSuggestions", section: "opracowanie", label: "Podpowiadane adresy dostawców", help: "W każdym wierszu: nazwa = adres.", type: "text", default: "LiteLLM (wspólny na tym serwerze) = http://litellm:4000/v1\nOpenRouter = https://openrouter.ai/api/v1\nOpenAI = https://api.openai.com/v1", advanced: true },
  { key: "grayOccurrence", section: "laczenie", label: "Pewność modelu: to samo wydarzenie", help: "Od tej pewności dwa wpisy się łączą.", type: "number", default: 0.78, min: 0.5, max: 1, advanced: true },
  { key: "grayStory", section: "laczenie", label: "Pewność modelu: ciąg dalszy sprawy", help: "Od tej pewności wpis dołącza do sprawy.", type: "number", default: 0.82, min: 0.5, max: 1, advanced: true },
  { key: "th_factAutoCos", section: "laczenie", label: "Łączenie bez pytania: podobieństwo", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.878, min: 0, max: 1, advanced: true },
  { key: "th_factAutoPvCos", section: "laczenie", label: "Łączenie bez pytania przy wspólnej nazwie", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.858, min: 0, max: 1, advanced: true },
  { key: "th_factAutoUltraCos", section: "laczenie", label: "Łączenie bez pytania mimo różnic", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.905, min: 0, max: 1, advanced: true },
  { key: "th_factAutoSim", section: "laczenie", label: "Łączenie bez pytania: wspólne słowa", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.24, min: 0, max: 1, advanced: true },
  { key: "th_artifactMinCos", section: "laczenie", label: "Łączenie przy tym samym odnośniku", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.6, min: 0, max: 1, advanced: true },
  { key: "th_factMaxHours", section: "laczenie", label: "Łączenie bez pytania: najwyżej godzin różnicy", help: "Próg łączenia spraw w silniku.", type: "number", default: 72, min: 1, max: 720, advanced: true },
  { key: "th_factSpanMaxDays", section: "laczenie", label: "Jedno wydarzenie trwa najwyżej dni", help: "Próg łączenia spraw w silniku.", type: "number", default: 14, min: 1, max: 90, advanced: true },
  { key: "th_factGrayCos", section: "laczenie", label: "Kiedy pytać model o to samo wydarzenie: podobieństwo", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.79, min: 0, max: 1, advanced: true },
  { key: "th_factGraySim", section: "laczenie", label: "Kiedy pytać model: wspólne słowa", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.2, min: 0, max: 1, advanced: true },
  { key: "th_factGrayUltraCos", section: "laczenie", label: "Kiedy pytać model mimo upływu czasu", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.85, min: 0, max: 1, advanced: true },
  { key: "th_factGrayMaxHours", section: "laczenie", label: "Kiedy pytać model: najwyżej godzin różnicy", help: "Próg łączenia spraw w silniku.", type: "number", default: 96, min: 1, max: 720, advanced: true },
  { key: "th_diffOccFactGrayCos", section: "laczenie", label: "Kiedy pytać model mimo różnych szczegółów", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.886, min: 0, max: 1, advanced: true },
  { key: "th_storyAutoPvCos", section: "laczenie", label: "Ciąg dalszy sprawy bez pytania", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.772, min: 0, max: 1, advanced: true },
  { key: "th_storyGrayCos", section: "laczenie", label: "Kiedy pytać model o ciąg dalszy: podobieństwo", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.754, min: 0, max: 1, advanced: true },
  { key: "th_storyGraySim", section: "laczenie", label: "Kiedy pytać model o ciąg dalszy: wspólne słowa", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.34, min: 0, max: 1, advanced: true },
  { key: "th_storyMaxDays", section: "laczenie", label: "Sprawa przyjmuje nowe wpisy przez dni", help: "Próg łączenia spraw w silniku.", type: "number", default: 60, min: 1, max: 365, advanced: true },
  { key: "th_signalMinCos", section: "laczenie", label: "Dyskusja o sprawie: najmniejsze podobieństwo", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.735, min: 0, max: 1, advanced: true },
  { key: "th_signalAutoCos", section: "laczenie", label: "Dyskusja dołącza bez pytania: podobieństwo", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.886, min: 0, max: 1, advanced: true },
  { key: "th_signalAutoMargin", section: "laczenie", label: "Dyskusja bez pytania: przewaga nad drugą sprawą", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.06, min: 0, max: 1, advanced: true },
  { key: "th_signalLaunchBoostCos", section: "laczenie", label: "Dyskusja o premierze: kiedy pytać model", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.79, min: 0, max: 1, advanced: true },
  { key: "th_selectionMinCos", section: "laczenie", label: "Ocena wartości: najmniejsze podobieństwo", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.62, min: 0, max: 1, advanced: true },
  { key: "th_selectionDeepBodyCos", section: "laczenie", label: "Ocena wartości: podobieństwo pełnej treści", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.85, min: 0, max: 1, advanced: true },
  { key: "th_independentEchoCos", section: "laczenie", label: "Niezależne potwierdzenie: podobieństwo", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.81, min: 0, max: 1, advanced: true },
  { key: "th_diffOccSim", section: "laczenie", label: "Różne szczegóły: wspólne słowa do pytania", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.45, min: 0, max: 1, advanced: true },
  { key: "th_sparseGraySim", section: "laczenie", label: "Bez porównania treści: wspólne słowa do pytania", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.3, min: 0, max: 1, advanced: true },
  { key: "th_storyPvSim", section: "laczenie", label: "Ciąg dalszy przy wspólnej nazwie: wspólne słowa", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.25, min: 0, max: 1, advanced: true },
  { key: "th_signalSparseMin", section: "laczenie", label: "Dyskusja bez porównania treści: wspólne słowa", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.34, min: 0, max: 1, advanced: true },
  { key: "th_signalPvMaxCos", section: "laczenie", label: "Dyskusja przy wspólnej nazwie: górna granica", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.8, min: 0, max: 1, advanced: true },
  { key: "th_storyWordsSim", section: "laczenie", label: "Ciąg dalszy: najmniej wspólnych słów", help: "Próg łączenia spraw w silniku.", type: "number", default: 0.22, min: 0, max: 1, advanced: true },
  { key: "tieConfidence", section: "laczenie", label: "Pewność modelu: wpis wiąże dwie sprawy", help: "Od tej pewności odpowiedź modelu się liczy.", type: "number", default: 0.8, min: 0.5, max: 1, advanced: true },
  { key: "developmentConfidence", section: "laczenie", label: "Pewność modelu: rozwinięcie sprawy", help: "Od tej pewności odpowiedź modelu się liczy.", type: "number", default: 0.82, min: 0.5, max: 1, advanced: true },
  { key: "reactionConfidence", section: "laczenie", label: "Pewność modelu: reakcja na sprawę", help: "Od tej pewności odpowiedź modelu się liczy.", type: "number", default: 0.82, min: 0.5, max: 1, advanced: true },
  { key: "sameOccurrenceConfidence", section: "laczenie", label: "Pewność modelu: dyskusja o tym samym wydarzeniu", help: "Od tej pewności odpowiedź modelu się liczy.", type: "number", default: 0.78, min: 0.5, max: 1, advanced: true },
  { key: "signalOccurrenceConfidence", section: "laczenie", label: "Dyskusja: pewność, że to to samo wydarzenie", help: "Od tej pewności odpowiedź modelu się liczy.", type: "number", default: 0.78, min: 0.5, max: 1, advanced: true },
  { key: "signalStoryConfidence", section: "laczenie", label: "Dyskusja: pewność, że to ta sama sprawa", help: "Od tej pewności odpowiedź modelu się liczy.", type: "number", default: 0.82, min: 0.5, max: 1, advanced: true },
  { key: "embedChars", section: "laczenie", label: "Ile znaków tekstu porównujemy", help: "Początek tekstu, z którego liczymy podobieństwo treści.", type: "number", default: 2000, min: 200, max: 20000, unit: "znaków", advanced: true },
  { key: "newSourceMinutes", section: "zrodla", label: "Co ile minut sprawdzać nowe źródło", help: "Nie częściej niż najkrótszy odstęp między pobraniami.", type: "number", default: 30, min: 10, max: 1440, unit: "min", advanced: true },
  { key: "staleOnDiscoveryHours", section: "zrodla", label: "Po ilu godzinach wpis znaleziony pierwszy raz to już archiwum", help: "Liczone od publikacji do chwili znalezienia.", type: "number", default: 48, min: 1, max: 720, unit: "godz.", advanced: true },
  { key: "stoppedAfterMinutes", section: "zrodla", label: "Po jakim czasie „zbieranie stoi”", help: "Tyle minut bez udanego pobrania. Nie mniej niż trzy odstępy między pobraniami.", type: "number", default: 120, min: 30, max: 1440, unit: "min", advanced: true },
  { key: "counterGapMinutes", section: "zrodla", label: "Jaka przerwa zeruje licznik dni", help: "Przerwa w zbieraniu dłuższa niż ta zeruje licznik dni bez pomocy.", type: "number", default: 120, min: 30, max: 1440, unit: "min", advanced: true },
  { key: "catchupItems", section: "newsy", label: "Streszczenie po nieobecności: z ilu spraw", help: "Tyle najważniejszych spraw dostaje model.", type: "number", default: 12, min: 3, max: 40, advanced: true },
  { key: "catchupSingleSlots", section: "newsy", label: "Streszczenie: ile z nich z jednego źródła", help: "", type: "number", default: 4, min: 0, max: 40, advanced: true },
  { key: "catchupSeconds", section: "newsy", label: "Streszczenie: najdłuższe czekanie na model", help: "Potem widać samą listę spraw.", type: "number", default: 60, min: 10, max: 120, unit: "s", advanced: true },
  { key: "sessionDays", section: "logowanie", label: "Jak długo trwa logowanie", help: "", type: "number", default: 30, min: 1, max: 365, unit: "dni", advanced: true },
  { key: "loginMaxFailures", section: "logowanie", label: "Ile błędnych haseł do blokady", help: "", type: "number", default: 10, min: 3, max: 100, advanced: true },
  { key: "loginLockMinutes", section: "logowanie", label: "Na ile minut blokada", help: "", type: "number", default: 15, min: 1, max: 1440, unit: "min", advanced: true },
];

export const SETTING_BY_KEY = new Map(SETTINGS.map((s) => [s.key, s]));

export const ACTIVITIES = [
  { key: "ocena", label: "Ocena ważności" },
  { key: "pisanie", label: "Pisanie po polsku" },
  { key: "porzadkowanie", label: "Porządkowanie faktów" },
  { key: "laczenie", label: "Łączenie w sprawy" },
  { key: "podobienstwo", label: "Podobieństwo treści" },
] as const;

export type Activity = (typeof ACTIVITIES)[number]["key"];
