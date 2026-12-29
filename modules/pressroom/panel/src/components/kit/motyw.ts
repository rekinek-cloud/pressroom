// kit app/motyw — wspólne dla komponentów rejestru: sprawdzenie, czy aplikacja ma motyw (theme.css z panelu ui-design),
// i progi szerokości z motywu. Komponenty kit nie mają własnych kolorów, krojów ani rozmiarów: bez theme.css renderują się
// w kolorach i kroju systemowym przeglądarki (deklaracje var() bez wartości są pomijane) i raz logują ostrzeżenie.
"use client";
import { useEffect, useLayoutEffect, useState } from "react";

// zmienna, którą ma tylko motyw ui-design/motyw@1 (theme.css panelu) — --background ma każda aplikacja shadcn, więc nie mówi,
// czy są wymiary, odstępy i kroje motywu
const ZMIENNA_MOTYWU = "--kontrolka-wysokosc";
const maMotyw = () => typeof window !== "undefined" && !!getComputedStyle(document.documentElement).getPropertyValue(ZMIENNA_MOTYWU).trim();
let ostrzezono = false;

export function sprawdzMotyw(komponent: string) {
  if (typeof window === "undefined" || ostrzezono || maMotyw()) return;
  ostrzezono = true;
  console.warn(`kit: brak motywu — ${komponent} renderuje się w kolorach systemowych. Dołącz theme.css z panelu ui-design (szablon → Motyw → Pobierz theme.css).`);
}

export function useSprawdzMotyw(komponent: string) {
  useEffect(() => sprawdzMotyw(komponent), [komponent]);
}

// czy motyw jest na stronie — elementy, które bez wymiarów motywu byłyby niewidoczne (przełącznik), zostają wtedy natywne
export function useMaMotyw() {
  const [jest, ustaw] = useState(false);
  useEffect(() => ustaw(maMotyw()), []);
  return jest;
}

// useLayoutEffect w przeglądarce (bez przeskoku po pierwszym malowaniu), useEffect przy renderze na serwerze
const useEfektUkladu = typeof window === "undefined" ? useEffect : useLayoutEffect;

// próg szerokości z motywu (np. --prog-telefon: 640px). Zmienne CSS nie działają w @media, więc próg czyta skrypt
// i porównuje z szerokością okna; bez motywu (brak zmiennej) — false, czyli układ szeroki.
export function usePonizejProgu(zmienna: string) {
  const [ponizej, ustaw] = useState(false);
  useEfektUkladu(() => {
    const prog = getComputedStyle(document.documentElement).getPropertyValue(zmienna).trim();
    if (!prog) return;
    const zapytanie = window.matchMedia(`(max-width: ${prog})`);
    const zmiana = () => ustaw(zapytanie.matches);
    zmiana();
    zapytanie.addEventListener("change", zmiana);
    return () => zapytanie.removeEventListener("change", zmiana);
  }, [zmienna]);
  return ponizej;
}

export const klasy = (...k: (string | false | null | undefined)[]) => k.filter(Boolean).join(" ");
