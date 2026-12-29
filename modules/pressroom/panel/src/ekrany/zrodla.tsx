// Sources: the list with problems on top, adding with a preview, the start list.
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Formularz, Pole } from "@/components/kit/formularz";
import { Przycisk } from "@/components/kit/przycisk";
import { Tabela } from "@/components/kit/tabela";
import { api, go } from "../api";
import { Czekam, Komunikat, kiedy, odmiana, Odnosnik, Strona, useDane, useDzialanie } from "../pomocne";

interface Zrodlo {
  id: string;
  name: string;
  group: string;
  weight: string;
  terms: string;
  address: string;
  enabled: boolean;
  problem: string | null;
  silent: string | null;
  lastItemAt: string | null;
}

const WAGI = [
  { wartosc: "pierwotne", etykieta: "Źródło pierwotne" },
  { wartosc: "oficjalne", etykieta: "Oficjalne konto" },
  { wartosc: "media", etykieta: "Media" },
];
const nazwaWagi = (w: string) => WAGI.find((x) => x.wartosc === w)?.etykieta ?? w;

export function Zrodla() {
  const { dane, blad, odswiez } = useDane<{ sources: Zrodlo[]; import: { running: boolean; done: number; total: number; working: number; paused: number } | null; startCount: number }>("/sources", 5000);
  const d = useDzialanie();
  const [szukaj, ustawSzukaj] = useState("");
  const [grupa, ustawGrupe] = useState("");
  const [stan, ustawStan] = useState("");
  const [edycja, ustawEdycje] = useState<string | null>(null);
  const [wynik, ustawWynik] = useState<Record<string, string>>({});
  if (!dane) return <Strona tytul="Źródła"><Czekam blad={blad} /></Strona>;
  const wszystkie = dane.sources;
  const dziala = wszystkie.filter((z) => z.enabled && !z.problem).length;
  const imp = dane.import;
  const kolejnosc = (z: Zrodlo) => (z.enabled && z.problem ? 0 : z.silent ? 1 : z.problem ? 2 : 3);
  const widoczne = wszystkie
    .filter((z) => !szukaj || `${z.name} ${z.address}`.toLowerCase().includes(szukaj.toLowerCase()))
    .filter((z) => !grupa || z.group === grupa)
    .filter((z) => !stan || (stan === "dziala" ? z.enabled && !z.problem : stan === "problem" ? (z.enabled && !!z.problem) || !!z.silent : !z.enabled))
    .sort((a, b) => kolejnosc(a) - kolejnosc(b));
  const grupy = [...new Set(wszystkie.map((z) => z.group).filter(Boolean))].sort();

  const dzialaj = (id: string, f: () => Promise<unknown>) =>
    d.wykonaj(async () => {
      const r = (await f()) as { message?: string } | undefined;
      if (r?.message) ustawWynik((w) => ({ ...w, [id]: r.message! }));
      await odswiez();
    });

  return (
    <Strona tytul="Źródła" obok={<Przycisk rozmiar="maly" onClick={() => go("/zrodla/dodaj")}>Dodaj źródło</Przycisk>}>
      {d.blad ? <Komunikat rodzaj="blad">{d.blad}</Komunikat> : null}
      {imp?.running ? (
        <Komunikat>Sprawdzam listę startową: {imp.done} z {imp.total}. Działa {imp.working}, nie działa {imp.paused}. Możesz zamknąć ten ekran.</Komunikat>
      ) : null}
      {!wszystkie.length && !imp?.running ? (
        <div className="flex flex-col items-start gap-2">
          <p>Nie masz jeszcze źródeł. Możesz wczytać listę startową ({dane.startCount} pozycji) albo dodać własne. Każde źródło dostanie próbne pobranie.</p>
          <Przycisk laduje={d.trwa} onClick={() => dzialaj("", () => api("POST", "/sources/import"))}>Wczytaj listę startową</Przycisk>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Działa {dziala} z {wszystkie.length} {odmiana(wszystkie.length, "źródła", "źródeł", "źródeł")}.
          {!imp?.running && wszystkie.length < dane.startCount ? (
            <Przycisk rozmiar="w-tekscie" wariant="tekstowy" className="ms-2 underline" onClick={() => dzialaj("", () => api("POST", "/sources/import"))}>Wczytaj listę startową</Przycisk>
          ) : null}
        </p>
      )}
      {wszystkie.length ? (
        <Tabela<Zrodlo>
          wiersze={widoczne}
          kluczWiersza={(z) => z.id}
          pusty="Żadne źródło nie pasuje."
          narzedzia={
            <div className="flex w-full flex-wrap gap-2">
              <Pole typ="szukaj" etykieta="Szukaj" value={szukaj} onChange={(e) => ustawSzukaj(e.target.value)} />
              <Pole typ="wybor" etykieta="Grupa" value={grupa} onChange={(e) => ustawGrupe(e.target.value)} pusta="Wszystkie" opcje={grupy.map((g) => ({ wartosc: g, etykieta: g }))} />
              <Pole typ="wybor" etykieta="Stan" value={stan} onChange={(e) => ustawStan(e.target.value)} pusta="Wszystkie"
                opcje={[{ wartosc: "dziala", etykieta: "Działają" }, { wartosc: "problem", etykieta: "Z problemem" }, { wartosc: "wstrzymane", etykieta: "Wstrzymane" }]} />
            </div>
          }
          kolumny={[
            {
              klucz: "name", naglowek: "Źródło",
              komorka: (z) => (
                <div className="flex flex-col gap-1 whitespace-normal">
                  <a href={z.address} target="_blank" rel="noreferrer noopener" className="underline [overflow-wrap:anywhere]">{z.name}</a>
                  <span className="text-sm text-muted-foreground">{nazwaWagi(z.weight)}{z.group ? ` · ${z.group}` : ""}</span>
                  {z.terms ? <span className="text-sm text-muted-foreground">Warunki: {z.terms}</span> : null}
                </div>
              ),
            },
            {
              klucz: "stan", naglowek: "Stan",
              komorka: (z) => (
                <div className="flex flex-col items-start gap-1 whitespace-normal">
                  {!z.enabled ? <Badge variant="secondary">Wstrzymane</Badge> : z.problem ? <Badge variant="destructive">Błąd</Badge> : z.silent ? <Badge variant="outline">Milczy</Badge> : <Badge variant="outline">Działa</Badge>}
                  {z.problem || z.silent ? <span className="text-sm">{z.problem ?? z.silent}</span> : null}
                  <span className="text-sm text-muted-foreground">Ostatni wpis: {kiedy(z.lastItemAt)}</span>
                  {wynik[z.id] ? <span className="text-sm" role="status">{wynik[z.id]}</span> : null}
                </div>
              ),
            },
            {
              klucz: "akcje", naglowek: "Działania",
              komorka: (z) => (
                <div className="flex flex-wrap gap-1">
                  <Przycisk rozmiar="maly" wariant="drugorzedny" disabled={d.trwa} onClick={() => dzialaj(z.id, () => api("POST", `/sources/${z.id}/enabled`, { enabled: !z.enabled }))}>
                    {z.enabled ? "Wstrzymaj" : "Wznów"}
                  </Przycisk>
                  {z.problem || z.silent ? (
                    <Przycisk rozmiar="maly" wariant="drugorzedny" disabled={d.trwa} onClick={() => dzialaj(z.id, () => api("POST", `/sources/${z.id}/try`))}>Spróbuj teraz</Przycisk>
                  ) : null}
                  <Przycisk rozmiar="maly" wariant="tekstowy" aria-expanded={edycja === z.id} onClick={() => ustawEdycje(edycja === z.id ? null : z.id)}>Zmień</Przycisk>
                </div>
              ),
            },
          ]}
          rozwiniecie={(z) =>
            edycja === z.id ? (
              <Formularz
                kolumny={2}
                etykieta={`Zmiana źródła ${z.name}`}
                onAnuluj={() => ustawEdycje(null)}
                onZapisz={async (f) => {
                  await api("PATCH", `/sources/${z.id}`, Object.fromEntries(f));
                  ustawEdycje(null);
                  await odswiez();
                }}
              >
                <Pole typ="tekst" name="name" etykieta="Nazwa" defaultValue={z.name} />
                <Pole typ="wybor" name="weight" etykieta="Waga" defaultValue={z.weight} opcje={WAGI} podpowiedz="Dotyczy nowych wpisów." />
                <Pole typ="tekst" name="group" etykieta="Grupa" defaultValue={z.group} />
                <Pole typ="wielowierszowe" name="terms" etykieta="Warunki korzystania" defaultValue={z.terms} szerokie />
              </Formularz>
            ) : null
          }
        />
      ) : null}
    </Strona>
  );
}

interface Opcja {
  kind: string;
  config: Record<string, unknown>;
  label: string;
  count: number;
  undated: boolean;
  items: { title: string; url: string; publishedAt: string | null }[];
}

export function DodajZrodlo() {
  const [adres, ustawAdres] = useState("");
  const [wynik, ustawWynik] = useState<{ options: Opcja[]; problem: string | null; title: string; duplicate?: { id: string; name: string } } | null>(null);
  const [wybor, ustawWybor] = useState(0);
  const [dodane, ustawDodane] = useState<string | null>(null);
  const opcja = wynik?.options[wybor];
  return (
    <Strona tytul="Dodaj źródło" obok={<Przycisk wariant="drugorzedny" rozmiar="maly" onClick={() => go("/zrodla")}>Wróć do listy</Przycisk>}>
      <Formularz
        etykieta="Adres źródła"
        napisZapisz="Sprawdź adres"
        napisZapisuje="Szukam wpisów… to może potrwać minutę"
        onZapisz={async () => {
          ustawWynik(null);
          ustawDodane(null);
          ustawWybor(0);
          ustawWynik(await api("POST", "/sources/discover", { address: adres }));
        }}
      >
        <Pole typ="tekst" etykieta="Adres strony" inputMode="url" value={adres} onChange={(e) => ustawAdres(e.target.value)} placeholder="np. przyklad.pl/aktualnosci" />
      </Formularz>
      {dodane ? <Komunikat rodzaj="dobrze">Dodane: {dodane}. <Odnosnik href="/zrodla" className="underline">Zobacz listę źródeł</Odnosnik></Komunikat> : null}
      {wynik?.duplicate ? <Komunikat rodzaj="uwaga">Masz już to źródło: <Odnosnik href="/zrodla" className="underline">{wynik.duplicate.name}</Odnosnik>.</Komunikat> : null}
      {wynik?.problem ? <Komunikat rodzaj="blad">{wynik.problem}</Komunikat> : null}
      {wynik && opcja && !dodane ? (
        <>
          {wynik.options.length > 1 ? (
            <Pole typ="opcje" name="kanal" etykieta="Znalazłem kilka list wpisów — wybierz jedną" value={String(wybor)} onChange={(v) => ustawWybor(Number(v))}
              opcje={wynik.options.map((o, i) => ({ wartosc: String(i), etykieta: `${o.label} (${o.count})` }))} />
          ) : <p>{opcja.label}.</p>}
          <Card className="gap-2 py-4">
            <CardContent className="flex flex-col gap-2 px-4">
              <h2 className="text-xl [font-weight:var(--pismo-h3-waga)]">Ostatnie wpisy</h2>
              {opcja.undated ? <Komunikat rodzaj="uwaga">Te wpisy nie mają daty publikacji. Czas na ekranie będzie czasem pobrania.</Komunikat> : null}
              <ul className="flex flex-col gap-2">
                {opcja.items.map((i) => (
                  <li key={i.url}>
                    <a href={i.url} target="_blank" rel="noreferrer noopener" className="underline [overflow-wrap:anywhere]">{i.title}</a>
                    <span className="block text-sm text-muted-foreground">{i.publishedAt ? kiedy(i.publishedAt) : "bez daty"}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <Formularz
            key={`${adres}-${wybor}`}
            kolumny={2}
            etykieta="Nowe źródło"
            napisZapisz="Dodaj"
            napisZapisuje="Dodaję…"
            onZapisz={async (f) => {
              const pola = Object.fromEntries(f);
              const r = await api<{ duplicate?: { name: string } }>("POST", "/sources", { ...pola, kind: opcja.kind, config: opcja.config });
              if (r.duplicate) throw new Error(`Masz już to źródło: ${r.duplicate.name}.`);
              ustawDodane(String(pola.name));
            }}
          >
            <Pole typ="tekst" name="name" etykieta="Nazwa" required defaultValue={wynik.title} />
            <Pole typ="wybor" name="weight" etykieta="Waga" defaultValue="media" opcje={WAGI} />
            <Pole typ="tekst" name="group" etykieta="Grupa (nieobowiązkowo)" />
            <Pole typ="wielowierszowe" name="terms" etykieta="Warunki korzystania (nieobowiązkowo)" szerokie />
          </Formularz>
        </>
      ) : null}
    </Strona>
  );
}
