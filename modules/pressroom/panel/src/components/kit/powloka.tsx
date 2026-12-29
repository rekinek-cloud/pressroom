// kit app/powloka — powłoka aplikacji: menu boczne (szerokość z motywu, --menu-szerokosc) z nazwą aplikacji i użytkownikiem, obok
// kolumna treści; gdy obie nie mieszczą się obok siebie (szerokość menu + kolumna treści z motywu), menu staje nad treścią — zawijanie
// flex, bez skryptu i bez przeskoku po wczytaniu. Decyzja 0 (zlecenie „powrót na kurs”): nakładka API rejestru kit na Sidebar
// z shadcn-ui/ui (MIT, c0d63c3, kod bez zmian; wariant collapsible="none") i układ app-sidebar + main z satnaing/shadcn-admin (MIT, e16c87f).
// Odnośniki menu domyślnie <a>; aplikacja z routerem (np. next/link) podaje własny element przez `odnosnik`.
"use client";
import { useId, type CSSProperties, type ReactNode } from "react";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuBadge,
  SidebarMenuButton, SidebarMenuItem, SidebarProvider,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { useSprawdzMotyw } from "./motyw";

export type PozycjaMenu = { klucz: string; etykieta: ReactNode; href: string; aktywna?: boolean; licznik?: ReactNode };
export type GrupaMenu = { klucz: string; tytul?: ReactNode; pozycje: PozycjaMenu[] };
export type OdnosnikProps = { href: string; className: string; "aria-current"?: "page"; children: ReactNode; onClick?: () => void };

export type PowlokaProps = {
  nazwaAplikacji: ReactNode;
  /** blok użytkownika na dole menu (imię, wyloguj — przyciski z app/przycisk) */
  uzytkownik?: ReactNode;
  /** menu w grupach; zamiast tego można podać gotowe menu w `menu` */
  grupy?: GrupaMenu[];
  menu?: ReactNode;
  odnosnik?: (p: OdnosnikProps) => ReactNode;
  etykietaMenu?: string;
  napisPomin?: string;
  className?: string;
  children: ReactNode;
};

const Domyslny = (p: OdnosnikProps) => <a {...p} />;
// szerokość menu Sidebara = szerokość menu z motywu (zmienna, nie wartość)
const SZEROKOSC = { "--sidebar-width": "var(--menu-szerokosc)" } as CSSProperties;

export function Powloka({
  nazwaAplikacji, uzytkownik, grupy, menu, odnosnik = Domyslny, etykietaMenu = "Menu główne", napisPomin = "Przejdź do treści", className, children,
}: PowlokaProps) {
  useSprawdzMotyw("app/powloka");
  const idTresci = useId();
  return (
    <SidebarProvider style={SZEROKOSC} className={cn("flex-wrap", className)}>
      <a className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2 focus:rounded-md focus:bg-background focus:p-2" href={`#${idTresci}`}>{napisPomin}</a>
      <Sidebar collapsible="none" className="h-auto w-auto grow basis-(--sidebar-width)">
        <SidebarHeader>
          <span className="px-2 [font-weight:var(--pismo-h3-waga)]">{nazwaAplikacji}</span>
        </SidebarHeader>
        <SidebarContent>
          <nav aria-label={etykietaMenu}>
            {grupy?.map((g) => (
              <SidebarGroup key={g.klucz}>
                {g.tytul ? <SidebarGroupLabel>{g.tytul}</SidebarGroupLabel> : null}
                <SidebarMenu>
                  {g.pozycje.map((p) => (
                    <SidebarMenuItem key={p.klucz}>
                      <SidebarMenuButton asChild isActive={!!p.aktywna}>
                        {odnosnik({ href: p.href, className: "", "aria-current": p.aktywna ? "page" : undefined, children: <span>{p.etykieta}</span> })}
                      </SidebarMenuButton>
                      {p.licznik !== undefined ? <SidebarMenuBadge>{p.licznik}</SidebarMenuBadge> : null}
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroup>
            ))}
            {menu}
          </nav>
        </SidebarContent>
        {uzytkownik ? <SidebarFooter>{uzytkownik}</SidebarFooter> : null}
      </Sidebar>
      <SidebarInset id={idTresci} tabIndex={-1} className="min-w-[min(100%,var(--kolumna))] grow-[999] basis-0 outline-none">
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}
