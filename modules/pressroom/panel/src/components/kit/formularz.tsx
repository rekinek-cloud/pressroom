// kit app/formularz — formularz aplikacji: pola (tekst, liczba, wybór, przełącznik, pole wyboru, opcje, wielowierszowe…) z etykietą,
// podpowiedzią i błędem; układ 1 albo 2 kolumn (poniżej progu telefonu z motywu zawsze 1); zapis i anulowanie; stany: ładowanie,
// zablokowany, błąd zapisu. Decyzja 0 (zlecenie „powrót na kurs”): nakładka API rejestru kit na komponenty shadcn-ui/ui (MIT, c0d63c3,
// kod bez zmian): Field, FieldLabel, FieldDescription, FieldError, FieldSet, FieldLegend, Input, Textarea, NativeSelect, Checkbox,
// RadioGroup, Switch, Alert. Wybór zostaje natywnym <select> (NativeSelect) — zdarzenia i FormData jak dotąd. Przełącznik, pole wyboru
// i opcje to kontrolki Radix: onChange dostaje zdarzenie z target.checked / target.value, jak dla <input>.
// Pole działa też samodzielnie (np. filtr nad tabelą) i jako kontrolowane (value/onChange przechodzą do kontrolki).
"use client";
import {
  useId, useState,
  type ButtonHTMLAttributes, type ChangeEvent, type FormEvent, type Ref, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from "@/components/ui/native-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { usePonizejProgu, useSprawdzMotyw } from "./motyw";
import { Przycisk } from "./przycisk";

export type FormularzProps = {
  /** zapis: dane formularza; odrzucona obietnica = błąd zapisu pokazany nad przyciskami */
  onZapisz: (dane: FormData) => void | Promise<void>;
  onAnuluj?: () => void;
  kolumny?: 1 | 2;
  /** stan z zewnątrz (np. zapis trwa w nadrzędnym komponencie); bez tego formularz sam śledzi zapis */
  laduje?: boolean;
  zablokowany?: boolean;
  bladZapisu?: string | null;
  napisZapisz?: string;
  napisZapisuje?: string;
  napisAnuluj?: string;
  /** dodatkowe przyciski po prawej stronie (np. „Usuń”) — też z app/przycisk */
  akcje?: ReactNode;
  etykieta?: string;
  className?: string;
  children: ReactNode;
};

export function Formularz({
  onZapisz, onAnuluj, kolumny = 1, laduje, zablokowany = false, bladZapisu, napisZapisz = "Zapisz", napisZapisuje = "Zapisuję…",
  napisAnuluj = "Anuluj", akcje, etykieta, className, children,
}: FormularzProps) {
  useSprawdzMotyw("app/formularz");
  const telefon = usePonizejProgu("--prog-telefon");
  const [zapisuje, ustawZapisuje] = useState(false);
  const [blad, ustawBlad] = useState<string | null>(null);
  const trwa = laduje ?? zapisuje;
  // komunikat aplikacji (bladZapisu) ma pierwszeństwo, gdy jest; pusty — pokazuje się błąd rzucony w onZapisz
  const komunikat = bladZapisu || blad;
  const wyslij = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (trwa || zablokowany) return;
    ustawBlad(null);
    ustawZapisuje(true);
    try { await onZapisz(new FormData(e.currentTarget)); }
    catch (x) { ustawBlad(x instanceof Error ? x.message : String(x)); }
    finally { ustawZapisuje(false); }
  };
  return (
    <form className={cn("flex flex-col gap-6", className)} onSubmit={wyslij} aria-label={etykieta} aria-busy={trwa || undefined}>
      {/* fieldset disabled blokuje kontrolki zablokowanego formularza; w trakcie zapisu pola zostają (fokus nie ginie), a drugi zapis
          zatrzymuje warunek w wyslij() i zablokowany przycisk zapisu */}
      <FieldSet className={cn("grid gap-6", kolumny === 2 && !telefon && "grid-cols-2")} data-kolumny={kolumny} disabled={zablokowany}>
        {children}
      </FieldSet>
      {komunikat ? <Alert variant="destructive"><AlertDescription>{komunikat}</AlertDescription></Alert> : null}
      <div className="flex flex-wrap items-center gap-2">
        <Przycisk type="submit" laduje={trwa} disabled={zablokowany}>{trwa ? napisZapisuje : napisZapisz}</Przycisk>
        {onAnuluj ? <Przycisk wariant="drugorzedny" onClick={onAnuluj} disabled={trwa}>{napisAnuluj}</Przycisk> : null}
        {akcje ? <span className="ms-auto flex flex-wrap gap-2">{akcje}</span> : null}
      </div>
    </form>
  );
}

type Wspolne = {
  etykieta: ReactNode;
  podpowiedz?: ReactNode;
  blad?: ReactNode;
  /** w układzie 2 kolumn: pole na całą szerokość */
  szerokie?: boolean;
  /** odwołanie do kontrolki (np. fokus w polu wyszukiwania) */
  kontrolkaRef?: Ref<HTMLInputElement & HTMLSelectElement & HTMLTextAreaElement>;
};
export type Opcja = { wartosc: string; etykieta: ReactNode; wylaczona?: boolean; /** nazwa grupy (optgroup) — opcje bez grupy stoją przed grupami */ grupa?: string };
export type PoleProps =
  | (Wspolne & { typ: "tekst" | "liczba" | "haslo" | "email" | "data" | "szukaj" | "adres" | "plik" } & Omit<InputHTMLAttributes<HTMLInputElement>, "type">)
  // pole wyboru (tak/nie przy etykiecie) i opcje jednokrotnego wyboru (grupa z legendą = etykieta pola)
  | (Wspolne & { typ: "pole-wyboru" } & Omit<InputHTMLAttributes<HTMLInputElement>, "type">)
  | (Wspolne & { typ: "opcje"; opcje: Opcja[]; name: string; value?: string; defaultValue?: string; onChange?: (wartosc: string) => void; disabled?: boolean; id?: string })
  | (Wspolne & { typ: "wybor"; opcje: Opcja[]; pusta?: string } & SelectHTMLAttributes<HTMLSelectElement>)
  | (Wspolne & { typ: "przelacznik" } & Omit<InputHTMLAttributes<HTMLInputElement>, "type">)
  | (Wspolne & { typ: "wielowierszowe" } & TextareaHTMLAttributes<HTMLTextAreaElement>);

const TYPY_INPUT = { tekst: "text", liczba: "number", haslo: "password", email: "email", data: "date", szukaj: "search", adres: "url", plik: "file" } as const;

// przełącznik i pole wyboru (Radix, element <button>): pozostałe właściwości aplikacji (onBlur, onFocus, onClick, className, form,
// aria-*, data-*…) przechodzą do kontrolki jak dotąd; zdarzenie zmiany w kształcie zdarzenia <input type="checkbox"> — target ma
// checked, name, value, type i id, zdarzenie ma metody zdarzenia Reacta (preventDefault, stopPropagation, persist…)
type WlasciwosciZaznaczenia = Omit<InputHTMLAttributes<HTMLInputElement>, "type">;
function zdarzenieZmiany(cel: { checked: boolean; name: string; value: string; type: "checkbox"; id?: string }) {
  const natywne = new Event("change", { bubbles: true });
  let domyslne = false, zatrzymane = false;
  return {
    target: cel, currentTarget: cel, type: "change", bubbles: true, cancelable: false, eventPhase: 2, isTrusted: false,
    timeStamp: natywne.timeStamp, nativeEvent: natywne, get defaultPrevented() { return domyslne; },
    preventDefault() { domyslne = true; }, isDefaultPrevented: () => domyslne,
    stopPropagation() { zatrzymane = true; }, isPropagationStopped: () => zatrzymane, persist() {},
  } as unknown as ChangeEvent<HTMLInputElement>;
}
function zaznaczenie(k: WlasciwosciZaznaczenia) {
  // size natywnego <input> (szerokość w znakach) nie przechodzi — Switch ma własny wariant size; reszta trafia na <button> Radixa
  const { checked, defaultChecked, onChange, value, size: _szerokosc, ...reszta } = k;
  return {
    ...(reszta as unknown as ButtonHTMLAttributes<HTMLButtonElement>),
    value: value === undefined ? undefined : String(value),
    ...(checked !== undefined ? { checked: !!checked } : { defaultChecked: !!defaultChecked }),
    onCheckedChange: onChange ? (v: boolean | "indeterminate") =>
      onChange(zdarzenieZmiany({ checked: v === true, name: reszta.name ?? "", value: value === undefined ? "on" : String(value), type: "checkbox", id: reszta.id }))
      : undefined,
  };
}

export function Pole(props: PoleProps) {
  useSprawdzMotyw("app/formularz");
  const id = useId();
  const { etykieta, podpowiedz, blad, szerokie, typ, kontrolkaRef, ...kontrolka } = props as Wspolne & { typ: PoleProps["typ"]; id?: string; opcje?: Opcja[]; pusta?: string } & Record<string, unknown>;
  const idKontrolki = (kontrolka.id as string | undefined) ?? id;
  const opis = [podpowiedz ? `${idKontrolki}-podpowiedz` : null, blad ? `${idKontrolki}-blad` : null].filter(Boolean).join(" ") || undefined;
  // aria-invalid: błąd pola (blad) albo stan podany przez aplikację (np. walidacja własna) — aria idzie po atrybutach kontrolki, więc musi go przenieść
  const niepoprawne = blad ? true : (kontrolka["aria-invalid"] as boolean | "true" | "false" | undefined);
  const aria = { id: idKontrolki, "aria-describedby": opis, "aria-invalid": niepoprawne } as const;
  const dol = (
    <>
      {podpowiedz ? <FieldDescription id={`${idKontrolki}-podpowiedz`}>{podpowiedz}</FieldDescription> : null}
      {blad ? <FieldError id={`${idKontrolki}-blad`}>{blad}</FieldError> : null}
    </>
  );
  const pole = (orientacja: "vertical" | "horizontal", tresc: ReactNode) => (
    <Field orientation={orientacja} data-typ={typ} data-invalid={blad ? true : undefined} className={cn(szerokie && "col-span-full")}>{tresc}</Field>
  );

  if (typ === "opcje") {
    const { opcje = [], name, value, defaultValue, onChange, disabled } = kontrolka as { opcje?: Opcja[]; name: string; value?: string; defaultValue?: string; onChange?: (w: string) => void; disabled?: boolean };
    return (
      <FieldSet data-typ="opcje" data-invalid={blad ? true : undefined} className={cn(szerokie && "col-span-full")} disabled={disabled} aria-describedby={opis}>
        <FieldLegend variant="label">{etykieta}</FieldLegend>
        <RadioGroup name={name} disabled={disabled} aria-invalid={niepoprawne} {...(value !== undefined ? { value } : { defaultValue })} onValueChange={onChange}>
          {opcje.map((o, i) => (
            <Field key={o.wartosc} orientation="horizontal">
              <RadioGroupItem value={o.wartosc} id={i === 0 ? idKontrolki : `${idKontrolki}-${i}`} disabled={o.wylaczona} />
              <FieldLabel htmlFor={i === 0 ? idKontrolki : `${idKontrolki}-${i}`} className="[font-weight:var(--pismo-tekst-waga)]">{o.etykieta}</FieldLabel>
            </Field>
          ))}
        </RadioGroup>
        {dol}
      </FieldSet>
    );
  }
  if (typ === "pole-wyboru" || typ === "przelacznik") {
    const Kontrolka = typ === "przelacznik" ? Switch : Checkbox;
    return pole("horizontal", (
      <>
        <Kontrolka {...zaznaczenie(kontrolka as WlasciwosciZaznaczenia)} {...aria} ref={kontrolkaRef as Ref<HTMLButtonElement>} />
        <div className="flex flex-col gap-1">
          <FieldLabel htmlFor={idKontrolki}>{etykieta}</FieldLabel>
          {dol}
        </div>
      </>
    ));
  }
  let wejscie: ReactNode;
  if (typ === "wybor") {
    // size natywnego <select> (liczba widocznych wierszy) nie przechodzi — NativeSelect ma własny wariant size
    const { opcje = [], pusta, size: _wiersze, ...reszta } = kontrolka as { opcje?: Opcja[]; pusta?: string } & SelectHTMLAttributes<HTMLSelectElement>;
    const opcja = (o: Opcja) => <NativeSelectOption key={o.wartosc} value={o.wartosc} disabled={o.wylaczona}>{o.etykieta}</NativeSelectOption>;
    wejscie = (
      <NativeSelect {...reszta} {...aria} ref={kontrolkaRef}>
        {pusta !== undefined ? <NativeSelectOption value="">{pusta}</NativeSelectOption> : null}
        {opcje.filter((o) => !o.grupa).map(opcja)}
        {[...new Set(opcje.filter((o) => o.grupa).map((o) => o.grupa as string))].map((g) => (
          <NativeSelectOptGroup key={g} label={g}>{opcje.filter((o) => o.grupa === g).map(opcja)}</NativeSelectOptGroup>
        ))}
      </NativeSelect>
    );
  } else if (typ === "wielowierszowe") {
    wejscie = <Textarea {...(kontrolka as TextareaHTMLAttributes<HTMLTextAreaElement>)} {...aria} ref={kontrolkaRef} />;
  } else {
    wejscie = <Input type={TYPY_INPUT[typ as keyof typeof TYPY_INPUT]} {...(kontrolka as InputHTMLAttributes<HTMLInputElement>)} {...aria} ref={kontrolkaRef} />;
  }
  return pole("vertical", (
    <>
      <FieldLabel htmlFor={idKontrolki}>{etykieta}</FieldLabel>
      {wejscie}
      {dol}
    </>
  ));
}
