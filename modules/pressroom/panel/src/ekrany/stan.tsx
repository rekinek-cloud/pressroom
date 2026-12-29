import { Card, CardContent } from "@/components/ui/card";
import { Formularz, Pole } from "@/components/kit/formularz";
import { Przycisk } from "@/components/kit/przycisk";
import { useState } from "react";
import { api } from "../api";
import { Czekam, Komunikat, kiedy, odmiana, Odnosnik, Strona, useDane, useDzialanie, zl } from "../pomocne";

interface Status {
  collectionOn: boolean;
  collection: { last: string | null; stopped: boolean };
  sources: { total: number; working: number; broken: number; paused: number };
  waiting: number;
  backlog: number;
  costToday: number;
  dayLimit: number;
  monthCost: number;
  monthLimit: number;
  hasModel: boolean;
  daysUnattended: number;
  countingSince: string | null;
  events: { at: string; kind: string; note: string }[];
  backup: { day: string; ok: boolean; size: number; at: string } | null;
}

function Pozycja({ nazwa, wartosc, opis }: { nazwa: string; wartosc: React.ReactNode; opis?: React.ReactNode }) {
  return (
    <Card className="gap-1 py-4">
      <CardContent className="flex flex-col gap-1 px-4">
        <p className="text-sm text-muted-foreground">{nazwa}</p>
        <p className="text-xl [font-weight:var(--pismo-h3-waga)]">{wartosc}</p>
        {opis ? <p className="text-sm">{opis}</p> : null}
      </CardContent>
    </Card>
  );
}

export function Stan() {
  const { dane: s, blad, odswiez } = useDane<Status>("/status", 30_000);
  const d = useDzialanie();
  const [naprawa, ustawNaprawe] = useState(false);
  if (!s) return <Strona tytul="Stan"><Czekam blad={blad} /></Strona>;
  return (
    <Strona tytul="Stan">
      {!s.collectionOn ? <Komunikat rodzaj="uwaga">Zbieranie newsów jest wyłączone na serwerze.</Komunikat> : null}
      {s.collectionOn && s.collection.stopped && s.sources.total ? <Komunikat rodzaj="blad">Zbieranie newsów stoi.</Komunikat> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <Pozycja nazwa="Ostatnie pobranie" wartosc={kiedy(s.collection.last)} />
        <Pozycja
          nazwa="Źródła"
          wartosc={`działa ${s.sources.working} z ${s.sources.total}`}
          opis={<>{s.sources.broken} z błędem, {s.sources.paused} {odmiana(s.sources.paused, "wstrzymane", "wstrzymane", "wstrzymanych")}. <Odnosnik href="/zrodla" className="underline">Zobacz</Odnosnik></>}
        />
        <Pozycja
          nazwa="Czeka na opracowanie"
          wartosc={s.waiting}
          opis={!s.hasModel ? <>Brakuje modelu. <Odnosnik href="/ustawienia/modele" className="underline">Ustaw modele</Odnosnik></> : s.backlog ? `Starsze zaległości: ${s.backlog}` : undefined}
        />
        <Pozycja nazwa="Koszt dziś" wartosc={`${zl(s.costToday)} z ${zl(s.dayLimit)}`} opis={`W tym miesiącu ${zl(s.monthCost)} z ${zl(s.monthLimit)}.`} />
        <Pozycja
          nazwa="Dni bez ręcznej pomocy"
          wartosc={s.daysUnattended}
          opis={s.countingSince ? `Liczone od: ${kiedy(s.countingSince)}. Licznik zeruje ręczny restart, ręczna naprawa danych i przerwa w zbieraniu ponad 2 godziny.` : "Licznik ruszy z pierwszym pobraniem."}
        />
        <Pozycja
          nazwa="Kopia bazy"
          wartosc={!s.backup ? "jeszcze nie ma" : s.backup.ok ? kiedy(s.backup.at) : "nieudana"}
          opis={s.backup?.ok ? `Rozmiar ${(s.backup.size / 1_000_000).toFixed(1).replace(".", ",")} MB, na dysku serwera.` : undefined}
        />
      </div>
      {s.events.length ? (
        <>
          <h2 className="text-xl [font-weight:var(--pismo-h3-waga)]">Co zerowało licznik</h2>
          <ul className="flex flex-col gap-1">{s.events.map((e) => <li key={`${e.at}${e.kind}`}>{kiedy(e.at)} — {e.note}</li>)}</ul>
        </>
      ) : null}
      <Przycisk wariant="tekstowy" rozmiar="maly" className="self-start" aria-expanded={naprawa} onClick={() => ustawNaprawe(!naprawa)}>Zapisz ręczną naprawę danych</Przycisk>
      {naprawa ? (
        <Formularz etykieta="Ręczna naprawa" napisZapisz="Zapisz i wyzeruj licznik" onAnuluj={() => ustawNaprawe(false)} bladZapisu={d.blad}
          onZapisz={async (f) => { await api("POST", "/repair", { note: f.get("note") }); ustawNaprawe(false); await odswiez(); }}>
          <Pole typ="tekst" name="note" etykieta="Co zostało poprawione" />
        </Formularz>
      ) : null}
    </Strona>
  );
}
