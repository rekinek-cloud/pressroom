// Settings: general values, model providers, costs, instructions for the models, "less like this", password.
import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Formularz, Pole } from "@/components/kit/formularz";
import { Przycisk } from "@/components/kit/przycisk";
import { Tabela } from "@/components/kit/tabela";
import { api } from "../api";
import { Czekam, Komunikat, kiedy, Strona, ustawStrefe, useDane, useDzialanie, Zakladki, zl } from "../pomocne";

const ZAKLADKI: [string, string][] = [
  ["/ustawienia", "Ogólne"],
  ["/ustawienia/modele", "Modele"],
  ["/ustawienia/koszty", "Koszty"],
  ["/ustawienia/polecenia", "Polecenia dla modeli"],
  ["/ustawienia/mniej", "Mniej takich"],
  ["/ustawienia/haslo", "Hasło"],
];

export function Ustawienia({ czesc, haslo }: { czesc: string; haslo: boolean }) {
  const sciezka = czesc ? `/ustawienia/${czesc}` : "/ustawienia";
  return (
    <Strona tytul="Ustawienia">
      <Zakladki aktywna={sciezka} pozycje={haslo ? ZAKLADKI : ZAKLADKI.filter(([href]) => href !== "/ustawienia/haslo")} />
      {czesc === "modele" ? <Modele /> : czesc === "koszty" ? <Koszty /> : czesc === "polecenia" ? <Polecenia /> : czesc === "mniej" ? <Mniej /> : czesc === "haslo" ? <Haslo /> : <Ogolne />}
    </Strona>
  );
}

const Naglowek = ({ children }: { children: React.ReactNode }) => <h2 className="text-xl [font-weight:var(--pismo-h3-waga)]">{children}</h2>;

interface Def {
  key: string;
  section: string;
  label: string;
  help: string;
  type: string;
  default: number | string | boolean;
  min?: number;
  max?: number;
  unit?: string;
  choices?: { value: string; label: string }[];
}

function Ogolne() {
  const { dane, blad, odswiez } = useDane<{ sections: Record<string, string>; defs: Def[]; values: Record<string, unknown> }>("/settings");
  if (!dane) return <Czekam blad={blad} />;
  ustawStrefe(String(dane.values.timezone));
  return (
    <>
      {Object.entries(dane.sections).map(([klucz, nazwa]) => (
        <section key={klucz} className="flex flex-col gap-3">
          <Naglowek>{nazwa}</Naglowek>
          {dane.defs.filter((d) => d.section === klucz).map((d) => (
            <Ustawienie key={`${d.key}:${String(dane.values[d.key])}`} d={d} wartosc={dane.values[d.key]} odswiez={odswiez} />
          ))}
        </section>
      ))}
    </>
  );
}

const pokaz = (d: Def, v: unknown) =>
  d.type === "bool" ? (v ? "włączone" : "wyłączone") : d.choices?.find((c) => c.value === v)?.label ?? `${String(v)}${d.unit ? ` ${d.unit}` : ""}`;

function Ustawienie({ d, wartosc, odswiez }: { d: Def; wartosc: unknown; odswiez: () => Promise<void> }) {
  const [zapisane, ustawZapisane] = useState(false);
  const a = useDzialanie();
  const podpowiedz = `${d.help} Domyślnie: ${pokaz(d, d.default)}.`;
  const etykieta = d.unit ? `${d.label} (${d.unit})` : d.label;
  return (
    <Card className="py-4">
      <CardContent className="px-4">
        <Formularz
          etykieta={d.label}
          bladZapisu={a.blad}
          onZapisz={async (f) => {
            ustawZapisane(false);
            await api("PUT", `/settings/${d.key}`, { value: d.type === "bool" ? f.get("v") === "on" : f.get("v") });
            ustawZapisane(true);
            await odswiez();
          }}
          akcje={wartosc !== d.default ? (
            <Przycisk wariant="tekstowy" disabled={a.trwa} onClick={() => a.wykonaj(async () => { await api("DELETE", `/settings/${d.key}`); await odswiez(); })}>Przywróć domyślną</Przycisk>
          ) : undefined}
        >
          {d.type === "bool" ? <Pole typ="przelacznik" name="v" etykieta={etykieta} podpowiedz={podpowiedz} defaultChecked={!!wartosc} />
            : d.type === "choice" ? <Pole typ="wybor" name="v" etykieta={etykieta} podpowiedz={podpowiedz} defaultValue={String(wartosc)} opcje={d.choices!.map((c) => ({ wartosc: c.value, etykieta: c.label }))} />
            : d.type === "number" ? <Pole typ="tekst" name="v" inputMode="decimal" etykieta={etykieta} podpowiedz={podpowiedz} defaultValue={String(wartosc)} />
            : d.key === "topics" ? <Pole typ="wielowierszowe" name="v" etykieta={etykieta} podpowiedz={podpowiedz} defaultValue={String(wartosc)} />
            : <Pole typ="tekst" name="v" etykieta={etykieta} podpowiedz={podpowiedz} defaultValue={String(wartosc)} />}
        </Formularz>
        {zapisane ? <p className="text-sm text-muted-foreground" role="status">Zapisane.</p> : null}
      </CardContent>
    </Card>
  );
}

interface Dostawca {
  id: number;
  name: string;
  base_url: string;
  last4: string | null;
  status: string;
  checked_at: string | null;
  models: string[];
  hasKey: boolean;
}
interface DaneModeli {
  providers: Dostawca[];
  activities: { key: string; label: string }[];
  chosen: Record<string, { providerId: number; model: string } | undefined>;
  prices: { provider_id: number; model: string; input_usd: number; output_usd: number; source: string }[];
  suggestions: { name: string; baseUrl: string }[];
}

const STANY: Record<string, string> = {
  dziala: "Działa.",
  "zly-klucz": "Zły klucz — dostawca go nie przyjmuje.",
  "brak-srodkow": "Brak środków na koncie u dostawcy.",
  "nie-odpowiada": "Adres nie odpowiada. Sprawdź, czy jest dobrze wpisany.",
  "bez-listy": "Adres odpowiada, ale nie podaje listy modeli. Wpisz nazwę modelu ręcznie.",
  niesprawdzony: "Jeszcze niesprawdzony.",
};

function Modele() {
  const { dane, blad, odswiez } = useDane<DaneModeli>("/models");
  const [nazwa, ustawNazwe] = useState("");
  const [adres, ustawAdres] = useState("");
  if (!dane) return <Czekam blad={blad} />;
  return (
    <>
      <Naglowek>Dostawcy modeli</Naglowek>
      {!dane.providers.length ? <p className="text-muted-foreground">Dodaj dostawcę, czyli adres usługi z modelami i klucz do niej.</p> : null}
      {dane.providers.map((p) => <KartaDostawcy key={p.id} p={p} odswiez={odswiez} />)}
      <Card className="py-4">
        <CardContent className="flex flex-col gap-3 px-4">
          <h3 className="[font-weight:var(--pismo-h3-waga)]">Nowy dostawca</h3>
          <div className="flex flex-wrap gap-2">
            {dane.suggestions.map((s) => (
              <Przycisk key={s.baseUrl} rozmiar="maly" wariant="drugorzedny" onClick={() => { ustawNazwe(s.name.split(" ")[0]!); ustawAdres(s.baseUrl); }}>{s.name}</Przycisk>
            ))}
          </div>
          <Formularz
            etykieta="Nowy dostawca"
            napisZapisz="Dodaj i sprawdź"
            napisZapisuje="Sprawdzam…"
            onZapisz={async (f) => {
              await api("POST", "/providers", { name: nazwa, baseUrl: adres, key: f.get("key") });
              ustawNazwe("");
              ustawAdres("");
              await odswiez();
            }}
          >
            <Pole typ="tekst" etykieta="Nazwa" value={nazwa} onChange={(e) => ustawNazwe(e.target.value)} />
            <Pole typ="tekst" etykieta="Adres" inputMode="url" value={adres} onChange={(e) => ustawAdres(e.target.value)} />
            <Pole key={dane.providers.length} typ="haslo" name="key" etykieta="Klucz" autoComplete="off" podpowiedz="Zapisujemy go zaszyfrowany. Potem widać tylko 4 ostatnie znaki." />
          </Formularz>
        </CardContent>
      </Card>
      <Naglowek>Model dla każdej czynności</Naglowek>
      <p className="text-sm text-muted-foreground">Ceny są w dolarach za milion tokenów (kawałków tekstu) — takie podają dostawcy. Model bez ceny nie pracuje.</p>
      {dane.activities.map((a) => <Czynnosc key={`${a.key}:${dane.chosen[a.key]?.providerId}:${dane.chosen[a.key]?.model}`} a={a} dane={dane} odswiez={odswiez} />)}
    </>
  );
}

function KartaDostawcy({ p, odswiez }: { p: Dostawca; odswiez: () => Promise<void> }) {
  const a = useDzialanie();
  const [zmiana, ustawZmiane] = useState(false);
  const [usun, ustawUsun] = useState(false);
  return (
    <Card className="gap-2 py-4">
      <CardContent className="flex flex-col gap-2 px-4">
        <h3 className="[font-weight:var(--pismo-h3-waga)]">{p.name}</h3>
        <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{p.base_url} · klucz kończy się na {p.last4} · {p.models.length} modeli na liście</p>
        <Komunikat rodzaj={p.status === "dziala" ? "dobrze" : p.status === "niesprawdzony" || p.status === "bez-listy" ? "uwaga" : "blad"}>
          {STANY[p.status] ?? p.status}{p.checked_at ? ` (sprawdzone ${kiedy(p.checked_at)})` : ""}
        </Komunikat>
        {a.blad ? <Komunikat rodzaj="blad">{a.blad}</Komunikat> : null}
        <div className="flex flex-wrap gap-2">
          <Przycisk rozmiar="maly" laduje={a.trwa} onClick={() => a.wykonaj(async () => { await api("POST", `/providers/${p.id}/check`); await odswiez(); })}>Sprawdź</Przycisk>
          <Przycisk rozmiar="maly" wariant="drugorzedny" onClick={() => ustawZmiane(!zmiana)}>Zmień klucz lub adres</Przycisk>
          <Przycisk rozmiar="maly" wariant="tekstowy" onClick={() => ustawUsun(true)}>Usuń</Przycisk>
        </div>
        {usun ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span>Usunąć dostawcę razem z kluczem?</span>
            <Przycisk rozmiar="maly" wariant="niebezpieczny" onClick={() => a.wykonaj(async () => { await api("DELETE", `/providers/${p.id}`); await odswiez(); })}>Tak, usuń</Przycisk>
            <Przycisk rozmiar="maly" wariant="drugorzedny" onClick={() => ustawUsun(false)}>Nie</Przycisk>
          </div>
        ) : null}
        {zmiana ? (
          <Formularz
            etykieta={`Zmiana dostawcy ${p.name}`}
            onAnuluj={() => ustawZmiane(false)}
            onZapisz={async (f) => {
              await api("PATCH", `/providers/${p.id}`, Object.fromEntries(f));
              await api("POST", `/providers/${p.id}/check`);
              ustawZmiane(false);
              await odswiez();
            }}
          >
            <Pole typ="tekst" name="baseUrl" etykieta="Adres" defaultValue={p.base_url} />
            <Pole typ="haslo" name="key" etykieta="Nowy klucz" autoComplete="off" podpowiedz="Zostaw puste, żeby nie zmieniać." />
          </Formularz>
        ) : null}
      </CardContent>
    </Card>
  );
}

function Czynnosc({ a, dane, odswiez }: { a: { key: string; label: string }; dane: DaneModeli; odswiez: () => Promise<void> }) {
  const wybrany = dane.chosen[a.key];
  const [dostawca, ustawDostawce] = useState(String(wybrany?.providerId ?? ""));
  const [model, ustawModel] = useState(wybrany?.model ?? "");
  const [zapisane, ustawZapisane] = useState(false);
  const p = dane.providers.find((x) => String(x.id) === dostawca);
  const cena = dane.prices.find((c) => String(c.provider_id) === dostawca && c.model === model);
  return (
    <Card className="py-4">
      <CardContent className="flex flex-col gap-2 px-4">
        <h3 className="[font-weight:var(--pismo-h3-waga)]">{a.label}</h3>
        {wybrany && !cena ? <Komunikat rodzaj="uwaga">Podaj cenę tego modelu, inaczej nie policzę kosztu.</Komunikat> : null}
        <Formularz
          key={`${dostawca}:${model}:${cena?.input_usd}`}
          kolumny={2}
          etykieta={a.label}
          onZapisz={async (f) => {
            ustawZapisane(false);
            const we = String(f.get("input") ?? "");
            const wy = String(f.get("output") ?? "");
            if (dostawca && model && (we || wy)) await api("PUT", "/prices", { providerId: dostawca, model, input: we, output: wy });
            await api("PUT", `/activities/${a.key}`, { providerId: dostawca, model });
            ustawZapisane(true);
            await odswiez();
          }}
        >
          <Pole typ="wybor" etykieta="Dostawca" value={dostawca} onChange={(e) => { ustawDostawce(e.target.value); ustawModel(""); }} pusta="Nie wybrano"
            opcje={dane.providers.map((x) => ({ wartosc: String(x.id), etykieta: x.name }))} />
          {p?.models.length ? (
            <Pole typ="wybor" etykieta="Model" value={model} onChange={(e) => ustawModel(e.target.value)} pusta="Nie wybrano"
              opcje={[...new Set([...p.models, ...(model ? [model] : [])])].map((m) => ({ wartosc: m, etykieta: m }))} />
          ) : (
            <Pole typ="tekst" etykieta="Model (wpisz nazwę)" defaultValue={model} onBlur={(e) => ustawModel(e.target.value.trim())} />
          )}
          <Pole typ="tekst" name="input" inputMode="decimal" etykieta="Cena wejścia (USD za milion)" defaultValue={cena ? String(cena.input_usd) : ""}
            podpowiedz={cena ? (cena.source === "dostawca" ? "Cena podana przez dostawcę. Możesz ją poprawić." : "Cena wpisana ręcznie.") : "Dostawca jej nie podał."} />
          <Pole typ="tekst" name="output" inputMode="decimal" etykieta="Cena wyjścia (USD za milion)" defaultValue={cena ? String(cena.output_usd) : ""} />
        </Formularz>
        {zapisane ? <p className="text-sm text-muted-foreground" role="status">Zapisane.</p> : null}
      </CardContent>
    </Card>
  );
}

interface Wiersz {
  key: string;
  label: string;
  today: number;
  yesterday: number;
  month: number;
}

function Koszty() {
  const { dane, blad } = useDane<{ today: number; yesterday: number; month: number; dayLimit: number; monthLimit: number; estimated: boolean; activities: Wiersz[] }>("/costs", 30_000);
  if (!dane) return <Czekam blad={blad} />;
  const kolumna = (klucz: "today" | "yesterday" | "month", naglowek: string) => ({ klucz, naglowek, liczbowa: true, wyrownanie: "prawo" as const, komorka: (w: Wiersz) => zl(w[klucz]) });
  return (
    <>
      <Naglowek>Ile kosztowało</Naglowek>
      <p>Dziś {zl(dane.today)} z {zl(dane.dayLimit)}. Wczoraj {zl(dane.yesterday)}. W tym miesiącu {zl(dane.month)} z {zl(dane.monthLimit)}.</p>
      <Tabela<Wiersz>
        wiersze={[...dane.activities, { key: "razem", label: "Razem", today: dane.today, yesterday: dane.yesterday, month: dane.month }]}
        kluczWiersza={(w) => w.key}
        kolumny={[{ klucz: "label", naglowek: "Czynność", komorka: (w) => w.label }, kolumna("today", "Dziś"), kolumna("yesterday", "Wczoraj"), kolumna("month", "Ten miesiąc")]}
      />
      <p className="text-sm text-muted-foreground">
        {dane.estimated ? "Część kwot to szacunek z cen modeli, bo dostawca nie podał kosztu." : "Kwoty podane przez dostawcę, przeliczone po kursie z ustawień."} Limity zmienisz w zakładce „Ogólne”.
      </p>
    </>
  );
}

interface Polecenie {
  name: string;
  label: string;
  help: string;
  text: string;
  version: number;
  original: string;
  history: { version: number; text: string; created_at: string }[];
}

function Polecenia() {
  const { dane, blad, odswiez } = useDane<{ prompts: Polecenie[] }>("/prompts");
  if (!dane) return <Czekam blad={blad} />;
  return (
    <>
      <p className="text-sm text-muted-foreground">Słowa w klamrach, np. {"{jezyk}"}, program podmienia na wartości z ustawień.</p>
      {dane.prompts.map((p) => <KartaPolecenia key={`${p.name}:${p.version}`} p={p} odswiez={odswiez} />)}
    </>
  );
}

function KartaPolecenia({ p, odswiez }: { p: Polecenie; odswiez: () => Promise<void> }) {
  const [otwarte, ustawOtwarte] = useState(false);
  const [wersja, ustawWersje] = useState("");
  const a = useDzialanie();
  return (
    <Card className="gap-2 py-4">
      <CardContent className="flex flex-col gap-2 px-4">
        <h3 className="[font-weight:var(--pismo-h3-waga)]">{p.label}</h3>
        <p className="text-sm text-muted-foreground">{p.help} {p.version ? `Wersja ${p.version}.` : "Wersja początkowa."}</p>
        <Przycisk rozmiar="maly" wariant="drugorzedny" className="self-start" aria-expanded={otwarte} onClick={() => ustawOtwarte(!otwarte)}>{otwarte ? "Zwiń" : "Pokaż i zmień"}</Przycisk>
        {otwarte ? (
          <>
            <Formularz etykieta={p.label} onZapisz={async (f) => { await api("PUT", `/prompts/${p.name}`, { text: f.get("text") }); await odswiez(); }}>
              <Pole typ="wielowierszowe" name="text" etykieta="Treść polecenia" defaultValue={p.text} rows={14} />
            </Formularz>
            {p.history.length ? (
              <div className="flex flex-wrap items-end gap-2">
                <Pole typ="wybor" etykieta="Wróć do wersji" value={wersja} onChange={(e) => ustawWersje(e.target.value)} pusta="Wybierz"
                  opcje={[{ wartosc: "0", etykieta: "Początkowa" }, ...p.history.filter((h) => h.version !== p.version).map((h) => ({ wartosc: String(h.version), etykieta: `${h.version} z ${kiedy(h.created_at)}` }))]} />
                <Przycisk rozmiar="maly" wariant="drugorzedny" disabled={!wersja} laduje={a.trwa}
                  onClick={() => a.wykonaj(async () => { await api("POST", `/prompts/${p.name}/revert`, { version: Number(wersja) }); await odswiez(); })}>Przywróć</Przycisk>
              </div>
            ) : null}
            {a.blad ? <Komunikat rodzaj="blad">{a.blad}</Komunikat> : null}
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}

function Mniej() {
  const { dane, blad, odswiez } = useDane<{ less: { kind: string; key: string; label: string }[] }>("/less");
  const a = useDzialanie();
  if (!dane) return <Czekam blad={blad} />;
  if (!dane.less.length) return <p className="text-muted-foreground">Niczego nie przesunąłeś niżej.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {a.blad ? <Komunikat rodzaj="blad">{a.blad}</Komunikat> : null}
      {dane.less.map((m) => (
        <li key={`${m.kind}:${m.key}`} className="flex flex-wrap items-center justify-between gap-2">
          <span>Mniej {m.label}</span>
          <Przycisk rozmiar="maly" wariant="drugorzedny" disabled={a.trwa}
            onClick={() => a.wykonaj(async () => { await api("POST", "/mark", { kind: m.kind, key: m.key, on: false }); await odswiez(); })}>Cofnij</Przycisk>
        </li>
      ))}
    </ul>
  );
}

function Haslo() {
  const [zmienione, ustawZmienione] = useState(0);
  return (
    <>
      {zmienione ? <Komunikat rodzaj="dobrze">Hasło zmienione. Na innych urządzeniach trzeba zalogować się od nowa.</Komunikat> : null}
      <Formularz key={zmienione} etykieta="Zmiana hasła" napisZapisz="Zmień hasło" onZapisz={async (f) => { await api("POST", "/password", Object.fromEntries(f)); ustawZmienione((n) => n + 1); }}>
        <Pole typ="haslo" name="current" etykieta="Obecne hasło" autoComplete="current-password" />
        <Pole typ="haslo" name="next" etykieta="Nowe hasło" autoComplete="new-password" podpowiedz="Co najmniej 10 znaków." />
      </Formularz>
    </>
  );
}
