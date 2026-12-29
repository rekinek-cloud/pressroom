// kit app/tabela — tabela danych: sortowanie, aktywne filtry (znaczniki z „zdejmij”, licznik, „Wyczyść”), stronicowanie
// z wyborem liczby wierszy, zaznaczanie, pusty stan, ładowanie i błąd; poniżej progu telefonu z motywu wiersz jako karta z podpisami kolumn.
// Sterowana z zewnątrz (dane sortuje, filtruje i dzieli na strony aplikacja albo jej API — jak „Programy” w Pilocie).
// Decyzja 0 (zlecenie „powrót na kurs”): nakładka API rejestru kit na komponenty shadcn-ui/ui (MIT, c0d63c3, kod bez zmian): Table,
// Badge, Checkbox, NativeSelect, Card, Alert, Button (przez app/przycisk); wzór paska i nagłówka sortującego — kibo table (MIT, 3d63cdb,
// pozycja @kit/blok/kibo-tabela) i data-table satnaing/shadcn-admin (MIT, e16c87f, pozycja @kit/blok/tabela-danych). Tabela pełna
// (TanStack) jest w blokach; ta pozycja zostaje sterowana z zewnątrz, bo tak działa jej API w aplikacjach.
"use client";
import { Fragment, type ReactNode } from "react";
import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon, XIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { usePonizejProgu, useSprawdzMotyw } from "./motyw";
import { Przycisk } from "./przycisk";

export type Kolumna<W> = {
  klucz: string;
  naglowek: ReactNode;
  komorka: (wiersz: W) => ReactNode;
  /** kolumna sortowalna — kliknięcie w nagłówek woła onSortuj(klucz) */
  sortowalna?: boolean;
  wyrownanie?: "lewo" | "prawo";
  /** liczby: cyfry o stałej szerokości */
  liczbowa?: boolean;
};
export type FiltrAktywny = { klucz: string; pole: ReactNode; wartosc?: ReactNode; onZdejmij: () => void };
export type Napisy = {
  wyczysc: string; filtryAktywne: string; zdejmij: (pole: string) => string; zaznaczWszystkie: string; zaznacz: (nr: number) => string;
  wczytuje: string; pusty: string; strona: (strona: number, stron: number) => string; poprzednia: string; nastepna: string; naStronie: string;
  sortujWg: (kolumna: string) => string;
  sortowanie: string; kierunek: (rosnaco: boolean) => string;
};
export const NAPISY_DOMYSLNE: Napisy = {
  wyczysc: "Wyczyść filtry", filtryAktywne: "Aktywne filtry", zdejmij: (p) => `Zdejmij filtr: ${p}`, zaznaczWszystkie: "Zaznacz wszystkie na stronie",
  zaznacz: (nr) => `Zaznacz wiersz ${nr}`, wczytuje: "Wczytuję…", pusty: "Brak danych.", strona: (s, n) => `Strona ${s} z ${n}`, poprzednia: "Poprzednia",
  nastepna: "Następna", naStronie: "Na stronie", sortujWg: (k) => `Sortuj według: ${k}`,
  sortowanie: "Sortowanie", kierunek: (r) => (r ? "rosnąco" : "malejąco"),
};

export type TabelaProps<W> = {
  kolumny: Kolumna<W>[];
  wiersze: W[];
  kluczWiersza: (wiersz: W) => string;
  podpis?: ReactNode;
  sortowanie?: { klucz: string; rosnaco: boolean } | null;
  onSortuj?: (klucz: string) => void;
  filtry?: FiltrAktywny[];
  onWyczyscFiltry?: () => void;
  /** „3 z 120” obok filtrów */
  licznik?: ReactNode;
  stronicowanie?: { strona: number; stron: number; naStronie?: number; opcje?: number[]; onStrona: (s: number) => void; onNaStronie?: (n: number) => void };
  zaznaczanie?: { zaznaczone: Set<string>; onZmien: (zaznaczone: Set<string>) => void };
  /** dane w drodze: poprzednie wiersze przygaszone, ogłoszenie dla czytnika */
  laduje?: boolean;
  pusty?: ReactNode;
  blad?: ReactNode;
  /** szczegóły pod wierszem na całą szerokość tabeli (null — wiersz zwinięty); przycisk rozwinięcia daje aplikacja w komórce */
  rozwiniecie?: (wiersz: W) => ReactNode | null;
  /** id wiersza (kotwica w adresie, przewinięcie do wiersza) */
  idWiersza?: (wiersz: W) => string | undefined;
  /** klasa wiersza z aplikacji (stan wiersza, np. wyróżniony, zastąpiony) — wygląd z klas konfiguracji Tailwinda z motywu */
  klasaWiersza?: (wiersz: W) => string | undefined;
  /** pasek nad tabelą (np. pole „Szukaj”, przełączniki) — z komponentów rejestru */
  narzedzia?: ReactNode;
  napisy?: Partial<Napisy>;
  className?: string;
};

const tekst = (x: ReactNode) => (typeof x === "string" || typeof x === "number" ? String(x) : "");
const WYROWNANIE = (k: { wyrownanie?: "lewo" | "prawo"; liczbowa?: boolean }) => cn(k.wyrownanie === "prawo" && "text-right", k.liczbowa && "tabular-nums");

export function Tabela<W>({
  kolumny, wiersze, kluczWiersza, podpis, sortowanie, onSortuj, filtry = [], onWyczyscFiltry, licznik, stronicowanie, zaznaczanie,
  laduje = false, pusty, blad, narzedzia, napisy, className, rozwiniecie, idWiersza, klasaWiersza,
}: TabelaProps<W>) {
  useSprawdzMotyw("app/tabela");
  const n = { ...NAPISY_DOMYSLNE, ...napisy };
  const karty = usePonizejProgu("--prog-telefon");
  const klucze = wiersze.map(kluczWiersza);
  const wszystkie = zaznaczanie ? klucze.length > 0 && klucze.every((k) => zaznaczanie.zaznaczone.has(k)) : false;
  const czesc = zaznaczanie ? !wszystkie && klucze.some((k) => zaznaczanie.zaznaczone.has(k)) : false;
  const przelacz = (k: string) => {
    if (!zaznaczanie) return;
    const z = new Set(zaznaczanie.zaznaczone);
    if (z.has(k)) z.delete(k); else z.add(k);
    zaznaczanie.onZmien(z);
  };
  const przelaczWszystkie = () => {
    if (!zaznaczanie) return;
    const z = new Set(zaznaczanie.zaznaczone);
    for (const k of klucze) if (wszystkie) z.delete(k); else z.add(k);
    zaznaczanie.onZmien(z);
  };
  const sortowalne = onSortuj ? kolumny.filter((k) => k.sortowalna) : [];
  const kolumnZaznaczania = zaznaczanie ? 1 : 0;
  const pustyTekst = laduje ? n.wczytuje : (pusty ?? n.pusty);

  return (
    <div className={cn("flex flex-col gap-3", className)} data-uklad={karty ? "karty" : "tabela"} aria-busy={laduje || undefined}>
      {(narzedzia || filtry.length > 0 || licznik) && (
        <div className="flex flex-wrap items-center gap-2">
          {narzedzia}
          {filtry.length > 0 && (
            <ul className="flex flex-wrap items-center gap-2" aria-label={n.filtryAktywne}>
              {filtry.map((f) => (
                <li key={f.klucz}>
                  <Badge variant="secondary" className="gap-1 pe-0.5">
                    <span>{f.pole}{f.wartosc ? <>: <strong>{f.wartosc}</strong></> : null}</span>
                    <Przycisk wariant="tekstowy" rozmiar="maly" className="min-h-0 h-auto px-1" aria-label={n.zdejmij(tekst(f.pole) + (f.wartosc ? `: ${tekst(f.wartosc)}` : ""))} onClick={f.onZdejmij}>
                      <XIcon aria-hidden="true" />
                    </Przycisk>
                  </Badge>
                </li>
              ))}
            </ul>
          )}
          {licznik ? <span className="text-sm text-muted-foreground tabular-nums">{licznik}</span> : null}
          {filtry.length > 0 && onWyczyscFiltry ? <Przycisk wariant="tekstowy" rozmiar="maly" onClick={onWyczyscFiltry}>{n.wyczysc}</Przycisk> : null}
        </div>
      )}
      {karty && (sortowalne.length > 0 || zaznaczanie) ? (
        <div className="flex flex-wrap items-center gap-3">
          {zaznaczanie ? (
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={wszystkie ? true : czesc ? "indeterminate" : false} onCheckedChange={przelaczWszystkie} />
              {n.zaznaczWszystkie}
            </label>
          ) : null}
          {sortowalne.length > 0 ? (
            <label className="flex items-center gap-2 text-sm">
              {n.sortowanie}
              <NativeSelect size="sm" value={sortowanie?.klucz ?? ""} onChange={(e) => e.target.value && onSortuj!(e.target.value)}>
                {!sortowanie ? <NativeSelectOption value="">—</NativeSelectOption> : null}
                {sortowalne.map((k) => <NativeSelectOption key={k.klucz} value={k.klucz}>{tekst(k.naglowek) || k.klucz}</NativeSelectOption>)}
              </NativeSelect>
              {sortowanie ? (
                <Przycisk wariant="drugorzedny" rozmiar="maly" onClick={() => onSortuj!(sortowanie.klucz)}>{n.kierunek(sortowanie.rosnaco)}</Przycisk>
              ) : null}
            </label>
          ) : null}
        </div>
      ) : null}
      {blad ? <Alert variant="destructive"><AlertDescription>{blad}</AlertDescription></Alert> : null}
      <p className="sr-only" role="status">{laduje ? n.wczytuje : ""}</p>
      {karty ? (
        <ul className={cn("flex flex-col gap-3", laduje && "opacity-[var(--przygaszenie)]")}>
          {wiersze.length === 0 ? <li className="py-6 text-center text-sm text-muted-foreground">{pustyTekst}</li> : wiersze.map((w, i) => {
            const k = klucze[i];
            const zaznaczony = zaznaczanie?.zaznaczone.has(k) ?? false;
            const szczegoly = rozwiniecie ? rozwiniecie(w) : null;
            return (
              <li key={k} id={idWiersza?.(w)} className={klasaWiersza?.(w)} data-zaznaczony={zaznaczony || undefined} data-rozwiniety={szczegoly ? true : undefined}>
                <Card className="gap-3 py-4" data-state={zaznaczony ? "selected" : undefined}>
                  <CardContent className="flex flex-col gap-2 px-4">
                    {zaznaczanie ? (
                      <Checkbox checked={zaznaczony} onCheckedChange={() => przelacz(k)} aria-label={n.zaznacz(i + 1)} />
                    ) : null}
                    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                      {kolumny.map((kol) => (
                        <Fragment key={kol.klucz}>
                          <dt className="text-muted-foreground">{kol.naglowek}</dt>
                          <dd className={WYROWNANIE(kol)}>{kol.komorka(w)}</dd>
                        </Fragment>
                      ))}
                    </dl>
                    {szczegoly}
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      ) : (
        <Table className={cn(laduje && "opacity-[var(--przygaszenie)]")}>
          {podpis ? <TableCaption>{podpis}</TableCaption> : null}
          <TableHeader>
            <TableRow>
              {zaznaczanie ? (
                <TableHead className="w-0">
                  <Checkbox checked={wszystkie ? true : czesc ? "indeterminate" : false} onCheckedChange={przelaczWszystkie} aria-label={n.zaznaczWszystkie} />
                </TableHead>
              ) : null}
              {kolumny.map((k) => {
                const biezaca = sortowanie?.klucz === k.klucz;
                const Strzalka = biezaca ? (sortowanie!.rosnaco ? ArrowUpIcon : ArrowDownIcon) : ChevronsUpDownIcon;
                return (
                  <TableHead key={k.klucz} scope="col" className={WYROWNANIE(k)} aria-sort={biezaca ? (sortowanie!.rosnaco ? "ascending" : "descending") : undefined}>
                    {k.sortowalna && onSortuj ? (
                      <Przycisk wariant="tekstowy" rozmiar="maly" className="-ms-3" title={n.sortujWg(tekst(k.naglowek))} onClick={() => onSortuj(k.klucz)}>
                        {k.naglowek}
                        <Strzalka aria-hidden="true" className={cn(!biezaca && "text-muted-foreground")} />
                      </Przycisk>
                    ) : k.naglowek}
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {wiersze.length === 0 ? (
              <TableRow><TableCell className="py-6 text-center text-muted-foreground" colSpan={kolumny.length + kolumnZaznaczania}>{pustyTekst}</TableCell></TableRow>
            ) : wiersze.map((w, i) => {
              const k = klucze[i];
              const zaznaczony = zaznaczanie?.zaznaczone.has(k) ?? false;
              const szczegoly = rozwiniecie ? rozwiniecie(w) : null;
              return (
                <Fragment key={k}>
                  <TableRow id={idWiersza?.(w)} className={klasaWiersza?.(w)} data-state={zaznaczony ? "selected" : undefined}
                    data-zaznaczony={zaznaczony || undefined} data-rozwiniety={szczegoly ? true : undefined}>
                    {zaznaczanie ? (
                      <TableCell>
                        <Checkbox checked={zaznaczony} onCheckedChange={() => przelacz(k)} aria-label={n.zaznacz(i + 1)} />
                      </TableCell>
                    ) : null}
                    {kolumny.map((kol) => (
                      <TableCell key={kol.klucz} className={WYROWNANIE(kol)} data-etykieta={tekst(kol.naglowek) || undefined}>{kol.komorka(w)}</TableCell>
                    ))}
                  </TableRow>
                  {szczegoly ? (
                    <TableRow><TableCell colSpan={kolumny.length + kolumnZaznaczania} className="whitespace-normal">{szczegoly}</TableCell></TableRow>
                  ) : null}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      )}
      {stronicowanie && (
        <nav className="flex flex-wrap items-center justify-end gap-2" aria-label={n.strona(stronicowanie.strona, stronicowanie.stron)}>
          {stronicowanie.opcje && stronicowanie.onNaStronie ? (
            <label className="me-auto flex items-center gap-2 text-sm">
              {n.naStronie}
              <NativeSelect size="sm" value={stronicowanie.naStronie} onChange={(e) => stronicowanie.onNaStronie!(Number(e.target.value))}>
                {stronicowanie.opcje.map((o) => <NativeSelectOption key={o} value={o}>{o}</NativeSelectOption>)}
              </NativeSelect>
            </label>
          ) : null}
          <Przycisk wariant="drugorzedny" rozmiar="maly" disabled={stronicowanie.strona <= 1 || laduje} onClick={() => stronicowanie.onStrona(stronicowanie.strona - 1)}>{n.poprzednia}</Przycisk>
          <span className="text-sm tabular-nums" aria-live="polite">{n.strona(stronicowanie.strona, stronicowanie.stron)}</span>
          <Przycisk wariant="drugorzedny" rozmiar="maly" disabled={stronicowanie.strona >= stronicowanie.stron || laduje} onClick={() => stronicowanie.onStrona(stronicowanie.strona + 1)}>{n.nastepna}</Przycisk>
        </nav>
      )}
    </div>
  );
}
