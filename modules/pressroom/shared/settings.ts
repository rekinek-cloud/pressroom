// Every setting the panel has: its description, default and limits. Shared by the server and the screens.

export type SettingType = "number" | "text" | "bool" | "choice" | "timezone";

export interface SettingDef {
  key: string;
  section: "ogolne" | "koszty" | "zrodla" | "newsy" | "kopie";
  label: string;
  help: string;
  type: SettingType;
  default: number | string | boolean;
  min?: number;
  max?: number;
  choices?: readonly { value: string; label: string }[];
  unit?: string;
}

export const SECTIONS: Record<SettingDef["section"], string> = {
  ogolne: "Ogólne",
  newsy: "Ekran „Newsy”",
  zrodla: "Źródła i pobieranie",
  koszty: "Limity kosztów",
  kopie: "Kopie zapasowe",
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
