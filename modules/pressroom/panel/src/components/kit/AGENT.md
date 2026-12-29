# Zasady dla agenta kodującego — rejestr kit

Interfejs tej aplikacji składa się z komponentów rejestru kit (https://kit.dev.sorto.ai/r). Komponent nie ma własnych kolorów, krojów, rozmiarów pisma ani odstępów — czyta wyłącznie zmienne motywu z theme.css (panel ui-design: szablon → Motyw → Pobierz theme.css).

## Komponenty

- `app/powloka` — powłoka aplikacji: menu boczne, nazwa aplikacji, użytkownik, kolumna treści.
- `app/formularz` — formularz: pola tekst, liczba, wybór, przełącznik, wielowierszowe; zapis, anulowanie, błędy.
- `app/tabela` — tabela danych: sortowanie, aktywne filtry, licznik, „Wyczyść”, strony, zaznaczanie.
- `app/przycisk` — przycisk: główny, drugorzędny, tekstowy, niebezpieczny; mały; ładowanie; ikona.

## Zasady

1. Formularz = `app/formularz` (Formularz i Pole). Własny `<form>`, `<input>`, `<select>` albo `<textarea>` ze stylami jest zabroniony.
2. Przycisk = `app/przycisk`. Własny `<button>` ze stylami jest zabroniony.
3. Tabela danych = `app/tabela`. Własna `<table>` ze stylami jest zabroniona.
4. Powłoka aplikacji (menu i kolumna treści) = `app/powloka`.
5. Kolor, krój, rozmiar pisma i odstęp — tylko ze zmiennych motywu. Wartości wpisanej wprost nie ma w żadnym pliku aplikacji.
6. Brakuje komponentu albo wariantu — zgłoś to w meldunku. Nie buduj własnego.
7. Przed oddaniem ekranu: skrypt zgodności (repozytorium ui-design) `scripts/zgodnosc-design-md.mjs --aplikacja <katalog> --kit <katalog kit> --motyw theme.css --tailwind tailwind.json` (oba pliki z panelu: `/api/rejestr/motyw/<id>/theme.css` i `/tailwind.json`) musi dać 0 wartości spoza motywu i 0 komponentów spoza rejestru. Linia „wyjątki shadcn: N” z wyniku idzie do meldunku.
8. Komponenty `ui/*` rejestru (np. `@kit/ui/dialog`) to kod shadcn/ui bez zmian. Nie edytuj ich w aplikacji — wygląd zmienia się przez motyw w panelu ui-design.
9. Klasy Tailwinda — wyłącznie z konfiguracji z motywu (`tailwind.css` z panelu): role motywu (`bg-primary`, `text-muted-foreground`), rozmiary pisma, promienie i cienie z mapy, odstępy jako mnożniki `--spacing`. Zabronione: domyślna paleta (`text-red-500`), wartość w nawiasach z liczbą albo kolorem (`p-[13px]`, `bg-[#hex]`), waga, interlinia, krycie i czas ze skali Tailwinda (`font-medium`, `leading-none`, `opacity-70`, `duration-200`).

## Instalacja

W `components.json` aplikacji (token odczytu — zmienna środowiskowa, nigdy w repozytorium):

```json
{
  "registries": {
    "@kit": {
      "url": "https://kit.dev.sorto.ai/r/{name}.json",
      "headers": {
        "Authorization": "Bearer ${KIT_TOKEN}"
      }
    }
  }
}
```

Potem: `KIT_TOKEN=… npx shadcn@4.23.0 add @kit/app/formularz` (pliki trafiają do `components/kit/`, razem z tym plikiem).
