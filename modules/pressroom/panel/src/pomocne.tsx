import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Przycisk } from "@/components/kit/przycisk";
import { api, go } from "./api";

/** Data from one address, with loading and error states and a way to read it again. */
/** `wTle` is the address of the timed refresh, when it must differ from the one the person asks for. */
export function useDane<T = any>(url: string, co = 0, wTle = url) {
  const [dane, ustaw] = useState<T | null>(null);
  const [blad, ustawBlad] = useState<string | null>(null);
  const pobierz = useCallback(async (adres: string) => {
    try {
      ustaw(await api<T>("GET", adres));
      ustawBlad(null);
    } catch (e) {
      ustawBlad((e as Error).message);
    }
  }, []);
  const odswiez = useCallback(() => pobierz(url), [pobierz, url]);
  useEffect(() => { void odswiez(); }, [odswiez]);
  useEffect(() => {
    if (!co) return;
    const t = setInterval(() => void pobierz(wTle), co);
    // Coming back to the tab is a visit again.
    const wrocil = () => { if (!document.hidden) void odswiez(); };
    document.addEventListener("visibilitychange", wrocil);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", wrocil);
    };
  }, [co, wTle, pobierz, odswiez]);
  return { dane, blad, odswiez, ustaw };
}

/** One action with its own busy and error state. */
export function useDzialanie() {
  const [trwa, ustawTrwa] = useState(false);
  const [blad, ustawBlad] = useState<string | null>(null);
  const wykonaj = async (f: () => Promise<unknown>) => {
    ustawTrwa(true);
    ustawBlad(null);
    try { await f(); }
    catch (e) { ustawBlad((e as Error).message); }
    finally { ustawTrwa(false); }
  };
  return { trwa, blad, wykonaj };
}

export function Komunikat({ rodzaj, children }: { rodzaj?: "blad" | "uwaga" | "dobrze"; children: ReactNode }) {
  return (
    <Alert
      variant={rodzaj === "blad" ? "destructive" : "default"}
      role={rodzaj === "blad" ? "alert" : "status"}
      className={rodzaj === "uwaga" ? "bg-ostrzezenie-tlo" : rodzaj === "dobrze" ? "bg-sukces-tlo" : undefined}
    >
      <AlertDescription className="text-foreground">{children}</AlertDescription>
    </Alert>
  );
}

export function Strona({ tytul, obok, children }: { tytul: ReactNode; obok?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-[var(--kolumna)] flex-col gap-4 p-[var(--margines)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl [font-weight:var(--pismo-h2-waga)]">{tytul}</h1>
        {obok}
      </div>
      {children}
    </div>
  );
}

export function Czekam({ blad }: { blad: string | null }) {
  return blad ? <Komunikat rodzaj="blad">{blad}</Komunikat> : <p className="text-muted-foreground" role="status">Wczytuję…</p>;
}

export function Odnosnik({ href, className, children, ...reszta }: { href: string; className?: string; children: ReactNode; "aria-current"?: "page" }) {
  return (
    <a
      href={href}
      className={className}
      {...reszta}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        go(href);
      }}
    >
      {children}
    </a>
  );
}

export function Zakladki({ aktywna, pozycje }: { aktywna: string; pozycje: [string, string][] }) {
  return (
    <nav aria-label="Zakładki" className="flex flex-wrap gap-2">
      {pozycje.map(([href, nazwa]) => (
        <Przycisk key={href} rozmiar="maly" wariant={href === aktywna ? "glowny" : "drugorzedny"} aria-current={href === aktywna ? "page" : undefined} onClick={() => go(href)}>
          {nazwa}
        </Przycisk>
      ))}
    </nav>
  );
}

export const odmiana = (n: number, jeden: string, kilka: string, wiele: string) =>
  n === 1 ? jeden : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? kilka : wiele;

let strefa = "Europe/Warsaw";
export const ustawStrefe = (s: string) => { strefa = s; };

const dzien = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: strefa, dateStyle: "short" }).format(d);

/** „dziś, 8:10”, „wczoraj, 21:05”, „3 grudnia, 8:10” — in the panel's time zone. */
export function kiedy(value: string | Date | null | undefined): string {
  if (!value) return "jeszcze nigdy";
  const d = new Date(value);
  const godzina = new Intl.DateTimeFormat("pl-PL", { timeZone: strefa, hour: "numeric", minute: "2-digit" }).format(d);
  if (dzien(d) === dzien(new Date())) return `dziś, ${godzina}`;
  if (dzien(d) === dzien(new Date(Date.now() - 86_400_000))) return `wczoraj, ${godzina}`;
  const data = new Intl.DateTimeFormat("pl-PL", { timeZone: strefa, day: "numeric", month: "long", ...(d.getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}) }).format(d);
  return `${data}, ${godzina}`;
}

export const zl = (n: number) =>
  `${new Intl.NumberFormat("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: n > 0 && n < 0.1 ? 4 : 2 }).format(n)} zł`;
