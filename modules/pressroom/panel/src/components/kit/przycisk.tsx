// kit app/przycisk — przycisk aplikacji: główny, drugorzędny, tekstowy, niebezpieczny, obszar; normalny, mały, w tekście; ładowanie; ikona.
// Decyzja 0 (zlecenie „powrót na kurs”): nakładka API rejestru kit na Button z shadcn-ui/ui (MIT, c0d63c3, pozycja @kit/ui/button,
// kod bez zmian) — nazwy wariantów i rozmiarów kit zostają, wygląd daje Button i konfiguracja Tailwinda z motywu (panel ui-design).
// Wysokość kontrolki z motywu (--kontrolka-wysokosc, --kontrolka-mala). „obszar” i „w-tekscie”: bez tła, ramki i wysokości kontrolki —
// wygląd treści daje aplikacja; rejestr daje fokus, kursor i stan wyłączony (Pilot: pozycje okazji, pasek udziałów, tematy w tekście).
"use client";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useSprawdzMotyw } from "./motyw";

export type WariantPrzycisku = "glowny" | "drugorzedny" | "tekstowy" | "niebezpieczny" | "obszar";
/** „w-tekscie”: przycisk w linii tekstu (np. temat w liście po przecinku) — bez wysokości kontrolki i odstępów, pismo otoczenia */
export type RozmiarPrzycisku = "normalny" | "maly" | "w-tekscie";

export type PrzyciskProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  wariant?: WariantPrzycisku;
  rozmiar?: RozmiarPrzycisku;
  /** trwa działanie: przycisk zablokowany, aria-busy; tekst podaje wywołujący (np. „Zapisuję…”) */
  laduje?: boolean;
  ikona?: ReactNode;
};

const WARIANT = { glowny: "default", drugorzedny: "outline", tekstowy: "ghost", niebezpieczny: "destructive", obszar: "ghost" } as const;
// treść bez wyglądu kontrolki: wysokość, odstępy, tło najechania i pismo z otoczenia
const BEZ_KONTROLKI = "h-auto min-h-0 p-0 has-[>svg]:p-0 whitespace-normal text-left justify-start font-[inherit] text-inherit hover:bg-transparent hover:text-inherit";

export const Przycisk = forwardRef<HTMLButtonElement, PrzyciskProps>(function Przycisk(
  { wariant = "glowny", rozmiar = "normalny", laduje = false, ikona, type = "button", disabled, className, children, ...reszta },
  ref,
) {
  useSprawdzMotyw("app/przycisk");
  const bezKontrolki = wariant === "obszar" || rozmiar === "w-tekscie";
  return (
    <Button
      ref={ref}
      type={type}
      variant={WARIANT[wariant]}
      size={rozmiar === "maly" ? "sm" : "default"}
      className={cn(
        bezKontrolki ? BEZ_KONTROLKI : rozmiar === "maly" ? "min-h-[var(--kontrolka-mala)]" : "min-h-[var(--kontrolka-wysokosc)]",
        rozmiar === "w-tekscie" && "inline align-baseline hover:underline",
        className,
      )}
      data-wariant={wariant}
      data-rozmiar={rozmiar}
      data-laduje={laduje || undefined}
      aria-busy={laduje || undefined}
      disabled={disabled || laduje}
      {...reszta}
    >
      {ikona ? <span aria-hidden="true">{ikona}</span> : null}
      {children}
    </Button>
  );
});
