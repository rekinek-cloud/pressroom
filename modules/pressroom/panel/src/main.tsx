import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Formularz, Pole } from "@/components/kit/formularz";
import { usePonizejProgu } from "@/components/kit/motyw";
import { Powloka } from "@/components/kit/powloka";
import { Przycisk } from "@/components/kit/przycisk";
import { api, go } from "./api";
import { Komunikat, Odnosnik, useDane, useDzialanie, ustawStrefe, zl } from "./pomocne";
import { Newsy } from "./ekrany/newsy";
import { Archiwum, Szczegoly, Zaznaczone } from "./ekrany/sprawy";
import { Stan } from "./ekrany/stan";
import { Ustawienia } from "./ekrany/ustawienia";
import { DodajZrodlo, Zrodla } from "./ekrany/zrodla";
import "./app.css";

const MENU: [string, string][] = [
  ["/", "Newsy"],
  ["/sledzone", "Śledzone"],
  ["/zapisane", "Zapisane"],
  ["/archiwum", "Archiwum"],
  ["/zrodla", "Źródła"],
  ["/stan", "Stan"],
  ["/ustawienia", "Ustawienia"],
];

interface Pasek {
  noKey: boolean;
  noModel: string[];
  missingPrice: string[];
  limit: "dzienny" | "miesieczny" | null;
  near: boolean;
  today: number;
  dayLimit: number;
  month: number;
  monthLimit: number;
  backlog: number;
}

/** What keeps the news from being processed, on every screen. */
function Paski({ sciezka }: { sciezka: string }) {
  const { dane: p, odswiez } = useDane<Pasek>("/banner", 30_000);
  const [podnosze, ustawPodnosze] = useState(false);
  const d = useDzialanie();
  useEffect(() => { void odswiez(); }, [sciezka, odswiez]);
  useEffect(() => {
    const teraz = () => void odswiez();
    addEventListener("odswiez-paski", teraz);
    return () => removeEventListener("odswiez-paski", teraz);
  }, [odswiez]);
  if (!p) return null;
  const doModeli = <Przycisk rozmiar="maly" className="ms-2" onClick={() => go("/ustawienia/modele")}>Przejdź do ustawień</Przycisk>;
  return (
    <div className="mx-auto flex w-full max-w-[var(--kolumna)] flex-col gap-2 px-[var(--margines)] pt-[var(--margines)] empty:hidden">
      {p.noKey ? <Komunikat rodzaj="uwaga">Brak klucza do modelu. Newsy się zbierają, ale nie są opracowane {doModeli}</Komunikat>
        : p.noModel.length ? <Komunikat rodzaj="uwaga">Wybierz model dla: {p.noModel.join(", ").toLowerCase()}. Bez tego newsy nie są opracowane. {doModeli}</Komunikat> : null}
      {p.missingPrice.length ? <Komunikat rodzaj="uwaga">Podaj cenę tego modelu, inaczej nie policzę kosztu: {p.missingPrice.join(", ")}. {doModeli}</Komunikat> : null}
      {p.limit ? (
        <Komunikat rodzaj="blad">
          Wyczerpany limit {p.limit === "dzienny" ? "dzienny" : "miesięczny"}. Modele stoją, newsy nadal się zbierają.
          {p.limit === "dzienny" ? <Przycisk rozmiar="maly" className="ms-2" onClick={() => ustawPodnosze(!podnosze)}>Zwiększ limit na dziś</Przycisk>
            : <Przycisk rozmiar="maly" className="ms-2" onClick={() => go("/ustawienia")}>Zmień limit miesięczny</Przycisk>}
        </Komunikat>
      ) : p.near ? (
        <Komunikat rodzaj="uwaga">Zbliżasz się do limitu: dziś {zl(p.today)} z {zl(p.dayLimit)}, w miesiącu {zl(p.month)} z {zl(p.monthLimit)}.</Komunikat>
      ) : null}
      {podnosze && p.limit === "dzienny" ? (
        <Formularz etykieta="Limit na dziś" napisZapisz="Ustaw na dziś" onAnuluj={() => ustawPodnosze(false)}
          onZapisz={async (f) => { await api("POST", "/limit/today", { limit: f.get("limit") }); ustawPodnosze(false); await odswiez(); }}>
          <Pole typ="tekst" inputMode="decimal" name="limit" etykieta="Nowy limit na dziś (zł)" defaultValue={String(p.dayLimit * 2)} podpowiedz="Jutro wróci zwykły limit." />
        </Formularz>
      ) : null}
      {p.backlog ? (
        <Komunikat>
          Starsze wpisy czekające na Twoją decyzję: {p.backlog}. Ich opracowanie kosztuje.
          <Przycisk rozmiar="maly" wariant="drugorzedny" className="ms-2" laduje={d.trwa} onClick={() => d.wykonaj(async () => { await api("POST", "/backlog"); await odswiez(); })}>Opracuj zaległości</Przycisk>
        </Komunikat>
      ) : null}
    </div>
  );
}

function Logowanie({ pierwsze, poZalogowaniu }: { pierwsze: boolean; poZalogowaniu: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-4 p-[var(--margines)] pt-[var(--rytm-sekcji)]">
      <h1 className="text-2xl [font-weight:var(--pismo-h2-waga)]">Pressroom</h1>
      <p>{pierwsze ? "Pierwsze uruchomienie: ustaw swoje hasło." : "Zaloguj się."}</p>
      <Formularz
        etykieta={pierwsze ? "Ustawienie hasła" : "Logowanie"}
        napisZapisz={pierwsze ? "Ustaw hasło i wejdź" : "Zaloguj"}
        napisZapisuje="Chwila…"
        onZapisz={async (f) => {
          if (pierwsze && f.get("password") !== f.get("again")) throw new Error("Hasła się różnią.");
          await api("POST", pierwsze ? "/setup" : "/login", { password: f.get("password") });
          poZalogowaniu();
        }}
      >
        <Pole typ="haslo" name="password" etykieta="Hasło" autoFocus autoComplete={pierwsze ? "new-password" : "current-password"} podpowiedz={pierwsze ? "Co najmniej 10 znaków." : undefined} />
        {pierwsze ? <Pole typ="haslo" name="again" etykieta="Powtórz hasło" autoComplete="new-password" /> : null}
      </Formularz>
    </main>
  );
}

function Ekran({ sciezka, haslo }: { sciezka: string; haslo: boolean }) {
  if (sciezka === "/") return <Newsy />;
  if (sciezka === "/sledzone") return <Zaznaczone key="follow" rodzaj="follow" />;
  if (sciezka === "/zapisane") return <Zaznaczone key="save" rodzaj="save" />;
  if (sciezka === "/archiwum") return <Archiwum />;
  if (sciezka === "/zrodla") return <Zrodla />;
  if (sciezka === "/zrodla/dodaj") return <DodajZrodlo />;
  if (sciezka === "/stan") return <Stan />;
  if (sciezka.startsWith("/sprawa/")) return <Szczegoly key={sciezka} klucz={sciezka.slice(8)} />;
  return <Ustawienia czesc={sciezka.split("/")[2] ?? ""} haslo={haslo} />;
}

function Aplikacja() {
  const [sciezka, ustawSciezke] = useState(location.pathname);
  const [sesja, ustawSesje] = useState<{ proxy?: boolean; hasOwner: boolean; loggedIn: boolean } | null>(null);
  const [blad, ustawBlad] = useState<string | null>(null);
  const waski = usePonizejProgu("--prog-menu");
  useEffect(() => {
    const zmiana = () => {
      ustawSciezke(location.pathname);
      if (location.pathname === "/logowanie") ustawSesje((s) => (s ? { ...s, loggedIn: false } : s));
    };
    addEventListener("popstate", zmiana);
    return () => removeEventListener("popstate", zmiana);
  }, []);
  const sprawdz = async () => {
    const s = await api<{ proxy?: boolean; hasOwner: boolean; loggedIn: boolean }>("GET", "/session");
    if (s.loggedIn) ustawStrefe(String((await api<{ values: { timezone: string } }>("GET", "/settings")).values.timezone));
    ustawSesje(s);
    return s;
  };
  useEffect(() => { sprawdz().catch((e) => ustawBlad(e.message)); }, []);
  if (!sesja) return <p className="p-[var(--margines)]" role="status">{blad ?? "Wczytuję…"}</p>;
  if (!sesja.loggedIn && sesja.proxy) return <p className="p-[var(--margines)]">Odśwież stronę i zaloguj się w oknie przeglądarki.</p>;
  if (!sesja.loggedIn) {
    return <Logowanie pierwsze={!sesja.hasOwner} poZalogowaniu={() => void sprawdz().then(() => { if (location.pathname === "/logowanie") go("/"); })} />;
  }
  const aktywna = (href: string) => (href === "/" ? sciezka === "/" || sciezka.startsWith("/sprawa/") : sciezka.startsWith(href));
  const wyloguj = sesja.proxy ? null : (
    <Przycisk wariant="tekstowy" rozmiar="maly" onClick={() => void api("POST", "/logout").then(() => { go("/logowanie"); ustawSesje({ hasOwner: true, loggedIn: false }); })}>
      Wyloguj
    </Przycisk>
  );
  return (
    <Powloka
      className={waski ? "content-start" : undefined}
      nazwaAplikacji="Pressroom"
      odnosnik={(p) => <Odnosnik href={p.href} className={p.className} aria-current={p["aria-current"]}>{p.children}</Odnosnik>}
      grupy={waski ? undefined : [{ klucz: "glowne", pozycje: MENU.map(([href, etykieta]) => ({ klucz: href, href, etykieta, aktywna: aktywna(href) })) }]}
      menu={waski ? (
        // On a phone and a tablet the menu takes one or two short rows, so the news start on the first screen.
        <ul className="flex flex-wrap gap-1 px-2">
          {MENU.map(([href, etykieta]) => (
            <li key={href}>
              <Przycisk rozmiar="maly" wariant={aktywna(href) ? "glowny" : "tekstowy"} aria-current={aktywna(href) ? "page" : undefined} onClick={() => go(href)}>{etykieta}</Przycisk>
            </li>
          ))}
          {wyloguj ? <li>{wyloguj}</li> : null}
        </ul>
      ) : undefined}
      uzytkownik={waski ? undefined : wyloguj}
    >
      <Paski sciezka={sciezka} />
      <Ekran sciezka={sciezka} haslo={!sesja.proxy} />
    </Powloka>
  );
}

createRoot(document.getElementById("app")!).render(<StrictMode><Aplikacja /></StrictMode>);
