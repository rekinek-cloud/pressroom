import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Przycisk } from "@/components/kit/przycisk";
import { api } from "../api";
import { Czekam, Komunikat, kiedy, odmiana, Odnosnik, Strona, ustawStrefe, useDane, useDzialanie } from "../pomocne";
import { Lista, type Story } from "./sprawy";

interface News {
  since: string;
  canUndo: boolean;
  total: number;
  short: Story[];
  restCount: number;
  catchup: { ready: boolean; items: { text: string; key: string }[]; written: boolean } | null;
  collection: { last: string | null; stopped: boolean };
  timezone: string;
}

export function Newsy() {
  const { dane, blad, odswiez } = useDane<News>("/news", 60_000, "/news?tlo=1");
  const [pozostale, ustawPozostale] = useState<Story[] | null>(null);
  const d = useDzialanie();
  if (!dane) return <Strona tytul="Newsy"><Czekam blad={blad} /></Strona>;
  ustawStrefe(dane.timezone);
  const wczytajPozostale = async () => ustawPozostale((await api<{ rest: Story[] }>("GET", "/news/rest")).rest);
  const poZmianie = async () => {
    await odswiez();
    if (pozostale) await wczytajPozostale();
  };
  const przesun = (url: string) =>
    d.wykonaj(async () => {
      await api("POST", url);
      ustawPozostale(null);
      await odswiez();
    });
  const tematy = [...new Set((pozostale ?? []).map((s) => s.topic))];
  return (
    <Strona
      tytul={dane.total ? `Od ${od(dane.since)}: ${dane.total} ${odmiana(dane.total, "historia", "historie", "historii")}` : `Nic nowego od ${od(dane.since)}`}
      obok={
        <div className="flex gap-2">
          {dane.canUndo ? <Przycisk wariant="drugorzedny" rozmiar="maly" disabled={d.trwa} onClick={() => przesun("/news/undo")}>Cofnij</Przycisk> : null}
          {dane.total ? <Przycisk rozmiar="maly" disabled={d.trwa} onClick={() => przesun("/news/reviewed")}>Przejrzane</Przycisk> : null}
        </div>
      }
    >
      {d.blad ? <Komunikat rodzaj="blad">{d.blad}</Komunikat> : null}
      {!dane.collection.last ? (
        <Komunikat>Nic jeszcze nie pobrano. <Odnosnik href="/zrodla" className="underline">Dodaj źródła</Odnosnik></Komunikat>
      ) : dane.collection.stopped ? (
        <Komunikat rodzaj="uwaga">
          Zbieranie newsów stoi. Ostatnie pobranie: {kiedy(dane.collection.last)}. <Odnosnik href="/stan" className="underline">Zobacz stan</Odnosnik>
        </Komunikat>
      ) : (
        <p className="text-sm text-muted-foreground">Ostatnie pobranie: {kiedy(dane.collection.last)}</p>
      )}
      {dane.catchup ? (
        <Card className="gap-2 py-4">
          <CardContent className="flex flex-col gap-2 px-4">
            <h2 className="text-xl [font-weight:var(--pismo-h3-waga)]">Pod Twoją nieobecność</h2>
            {!dane.catchup.ready ? <p className="text-muted-foreground" role="status">Przygotowuję streszczenie…</p> : (
              <>
                {!dane.catchup.written && dane.catchup.items.length ? <p className="text-sm text-muted-foreground">Najważniejsze sprawy z tego czasu (bez streszczenia od modelu):</p> : null}
                {!dane.catchup.items.length ? <p className="text-muted-foreground">W tym czasie nie było spraw wartych streszczenia.</p> : null}
                <ul className="flex flex-col gap-2">
                  {dane.catchup.items.map((i, n) => (
                    <li key={n}>{i.text} <Odnosnik href={`/sprawa/${i.key}`} className="text-primary underline">więcej</Odnosnik></li>
                  ))}
                </ul>
              </>
            )}
          </CardContent>
        </Card>
      ) : null}
      <Lista sprawy={dane.short} poZmianie={poZmianie} />
      {!pozostale && dane.restCount ? (
        <Przycisk wariant="drugorzedny" laduje={d.trwa} onClick={() => d.wykonaj(wczytajPozostale)}>Pokaż pozostałe ({dane.restCount})</Przycisk>
      ) : null}
      {tematy.map((t) => {
        const sprawy = pozostale!.filter((s) => s.topic === t);
        return (
          <section key={t} className="flex flex-col gap-3">
            <h2 className="text-xl [font-weight:var(--pismo-h3-waga)]">{t} ({sprawy.length})</h2>
            <Lista sprawy={sprawy} poZmianie={poZmianie} />
          </section>
        );
      })}
    </Strona>
  );
}

const od = (d: string) => kiedy(d).replace(/^dziś, /, "dzisiaj, ");
