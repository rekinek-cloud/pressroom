// A story on a list, the story's own page, followed and saved stories, the archive.
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Formularz, Pole } from "@/components/kit/formularz";
import { Przycisk } from "@/components/kit/przycisk";
import { api, go } from "../api";
import { Czekam, Komunikat, kiedy, odmiana, Odnosnik, Strona, useDane, useDzialanie } from "../pomocne";

export interface Story {
  key: string;
  title: string;
  summary: string;
  sources: number;
  mainSource: string;
  mainSourceId: string;
  at: string;
  topic: string;
  badge: string | null;
  update: boolean;
  followed: boolean;
  saved: boolean;
  lowered: boolean;
  score: number;
  why: string;
}

export function Sprawa({ s, poZmianie }: { s: Story; poZmianie: () => unknown }) {
  const [dlaczego, ustawDlaczego] = useState(false);
  const [mniej, ustawMniej] = useState(false);
  const [info, ustawInfo] = useState<string | null>(null);
  const { trwa, blad, wykonaj } = useDzialanie();
  const zaznacz = (kind: string, key: string, on: boolean, label: string) =>
    wykonaj(async () => {
      await api("POST", "/mark", { kind, key, on, label });
      await poZmianie();
    });
  const mniejTakich = (kind: string, key: string, label: string) => {
    ustawMniej(false);
    ustawInfo(`Sprawy ${label} będą niżej. Cofniesz to w Ustawieniach, w zakładce „Mniej takich”.`);
    void zaznacz(kind, key, true, label);
  };
  return (
    <Card className="gap-2 py-4" data-sprawa={s.key}>
      <CardContent className="flex flex-col gap-2 px-4">
        <div className="flex flex-wrap items-center gap-2">
          {s.update ? <Badge>Nowe w tej sprawie</Badge> : null}
          {s.badge ? <Badge variant="secondary">{s.badge}</Badge> : null}
          {s.followed ? <Badge variant="outline">Śledzona</Badge> : null}
        </div>
        <h3 className="text-lg [font-weight:var(--pismo-h3-waga)]">
          <Odnosnik href={`/sprawa/${s.key}`} className="hover:underline">{s.title}</Odnosnik>
        </h3>
        {s.summary ? <p>{s.summary}</p> : <p className="text-muted-foreground">Znany jest tylko nagłówek.</p>}
        <p className="text-sm text-muted-foreground">
          {s.sources} {odmiana(s.sources, "źródło", "źródła", "źródeł")}, głównie {s.mainSource} · {kiedy(s.at)}
        </p>
        <div className="flex flex-wrap gap-1">
          <Przycisk wariant="tekstowy" rozmiar="maly" disabled={trwa} aria-pressed={s.followed} onClick={() => zaznacz("follow", s.key, !s.followed, s.title)}>
            {s.followed ? "Nie śledź" : "Śledź"}
          </Przycisk>
          <Przycisk wariant="tekstowy" rozmiar="maly" aria-expanded={mniej} onClick={() => ustawMniej(!mniej)}>Mniej takich</Przycisk>
          <Przycisk wariant="tekstowy" rozmiar="maly" disabled={trwa} aria-pressed={s.saved} onClick={() => zaznacz("save", s.key, !s.saved, s.title)}>
            {s.saved ? "Usuń z zapisanych" : "Zapisz"}
          </Przycisk>
          <Przycisk wariant="tekstowy" rozmiar="maly" aria-expanded={dlaczego} onClick={() => ustawDlaczego(!dlaczego)}>Dlaczego tu?</Przycisk>
        </div>
        {mniej ? (
          <div className="flex flex-wrap gap-2">
            <Przycisk wariant="drugorzedny" rozmiar="maly" onClick={() => mniejTakich("less_source", s.mainSourceId, `ze źródła ${s.mainSource}`)}>Mniej z: {s.mainSource}</Przycisk>
            <Przycisk wariant="drugorzedny" rozmiar="maly" onClick={() => mniejTakich("less_topic", s.topic, `z tematu ${s.topic}`)}>Mniej z tematu: {s.topic}</Przycisk>
          </div>
        ) : null}
        {dlaczego ? <p className="text-sm">{s.why}</p> : null}
        {info ? <p className="text-sm text-muted-foreground" role="status">{info}</p> : null}
        {blad ? <Komunikat rodzaj="blad">{blad}</Komunikat> : null}
      </CardContent>
    </Card>
  );
}

export function Lista({ sprawy, poZmianie }: { sprawy: Story[]; poZmianie: () => unknown }) {
  return <div className="flex flex-col gap-3">{sprawy.map((s) => <Sprawa key={s.key} s={s} poZmianie={poZmianie} />)}</div>;
}

export function Szczegoly({ klucz }: { klucz: string }) {
  const { dane, blad, odswiez } = useDane<{ story: Story; reports: { id: string; source: string; at: string; title: string; original: string; url: string; primary: boolean }[] }>(`/story/${klucz}`);
  const d = useDzialanie();
  const [pytam, ustawPytam] = useState<string | null>(null);
  if (!dane) return <Strona tytul="Sprawa"><Czekam blad={blad} /></Strona>;
  const rozdziel = (id: string) =>
    d.wykonaj(async () => {
      await api("POST", "/story/separate", { articleId: id });
      ustawPytam(null);
      await odswiez();
    });
  return (
    <Strona tytul={dane.story.title} obok={<Przycisk wariant="drugorzedny" rozmiar="maly" onClick={() => (history.length > 1 ? history.back() : go("/"))}>Wróć</Przycisk>}>
      {dane.story.summary ? <p>{dane.story.summary}</p> : <p className="text-muted-foreground">Znany jest tylko nagłówek.</p>}
      <h2 className="text-xl [font-weight:var(--pismo-h3-waga)]">Kto o tym pisze</h2>
      {d.blad ? <Komunikat rodzaj="blad">{d.blad}</Komunikat> : null}
      <ul className="flex flex-col gap-3">
        {dane.reports.map((r) => (
          <li key={r.id}>
            <Card className="gap-1 py-3">
              <CardContent className="flex flex-col gap-1 px-4">
                <p className="text-sm text-muted-foreground">{r.source}{r.primary ? " · źródło pierwotne" : ""} · {kiedy(r.at)}</p>
                <a href={r.url} target="_blank" rel="noreferrer noopener" className="text-primary underline [overflow-wrap:anywhere]">{r.original}</a>
                {dane.reports.length > 1 ? (
                  pytam === r.id ? (
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span>Ten wpis jest o czym innym? Zniknie z tej sprawy i będzie osobno.</span>
                      <Przycisk rozmiar="maly" laduje={d.trwa} onClick={() => rozdziel(r.id)}>Tak, rozdziel</Przycisk>
                      <Przycisk rozmiar="maly" wariant="drugorzedny" onClick={() => ustawPytam(null)}>Nie</Przycisk>
                    </div>
                  ) : (
                    <Przycisk wariant="tekstowy" rozmiar="maly" className="self-start" onClick={() => ustawPytam(r.id)}>Rozdziel</Przycisk>
                  )
                ) : null}
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </Strona>
  );
}

export function Zaznaczone({ rodzaj }: { rodzaj: "follow" | "save" }) {
  const { dane, blad, odswiez } = useDane<{ stories: Story[] }>(`/marked/${rodzaj}`);
  return (
    <Strona tytul={rodzaj === "follow" ? "Śledzone" : "Zapisane"}>
      {!dane ? <Czekam blad={blad} /> : dane.stories.length ? <Lista sprawy={dane.stories} poZmianie={odswiez} /> : (
        <p className="text-muted-foreground">
          {rodzaj === "follow" ? "Nie śledzisz jeszcze żadnej sprawy. Użyj przycisku „Śledź” przy sprawie." : "Nie masz zapisanych spraw. Użyj przycisku „Zapisz” przy sprawie."}
        </p>
      )}
    </Strona>
  );
}

export function Archiwum() {
  const [pytanie, ustawPytanie] = useState("");
  const { dane, blad, odswiez } = useDane<{ stories: Story[] }>(`/archive?${pytanie}`);
  return (
    <Strona tytul="Archiwum">
      <Formularz
        kolumny={2}
        etykieta="Szukanie w archiwum"
        napisZapisz="Szukaj"
        napisZapisuje="Szukam…"
        onZapisz={(f) => ustawPytanie(new URLSearchParams(f as unknown as Record<string, string>).toString())}
      >
        <Pole typ="szukaj" name="q" etykieta="Słowo" szerokie />
        <Pole typ="data" name="from" etykieta="Od dnia" />
        <Pole typ="data" name="to" etykieta="Do dnia" />
      </Formularz>
      {!dane ? <Czekam blad={blad} /> : dane.stories.length ? <Lista sprawy={dane.stories} poZmianie={odswiez} /> : <p className="text-muted-foreground">Nic nie znaleziono.</p>}
    </Strona>
  );
}
