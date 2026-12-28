"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { MenuNode } from "@/lib/catalog/menu";
import { AFDELINGEN_IN_BALK, DIENSTEN_NAV } from "@/lib/site/navigation";
import { routes } from "@/lib/routes";
import { naarCssPx } from "@/lib/site/zoom";
import { Icon } from "@/components/ui/icon";
import { ServiceBar } from "./service-bar";
import { SearchBox } from "./search-box";
import { HeaderActions } from "./header-actions";
import { MegaMenu } from "./mega-menu";
import { MobileMenu } from "./mobile-menu";
import { Logo } from "./logo";

/** Tot hier blijft de header volledig staan. Laag genoeg om één muiswielstap (± 100 px) te laten volstaan. */
const BOVENAAN_PX = 40;

/**
 * Servicebalk · logo + groot zoekveld + winkeliconen · navigatierij met "Catalogus"-knop (megamenu)
 * en de afdelingen. De servicebalk scrolt weg, de rest blijft bovenaan kleven. Desktop: de
 * navigatierij blijft altijd staan. Mobiel/tablet: de logorij blijft staan; het zoekveld klapt weg
 * bij naar beneden scrollen en komt terug bij omhoog scrollen.
 */
export function SiteHeader({ menu, metAanbiedingen }: { menu: MenuNode[]; metAanbiedingen: boolean }) {
  const pathname = usePathname();
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [zoekOpen, setZoekOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const catalogBtn = useRef<HTMLButtonElement>(null);

  // Menu's sluiten bij navigatie.
  useEffect(() => {
    setMegaOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  // In-/uitklappen op scrollrichting. Hysterese (48 px in dezelfde richting) + korte
  // vergrendeling na elke wissel, zodat de header niet flikkert bij kleine bewegingen.
  useEffect(() => {
    let last = window.scrollY;
    let travel = 0;
    let lockedUntil = 0;
    let isCollapsed = false;
    const set = (next: boolean) => {
      if (next === isCollapsed) return;
      isCollapsed = next;
      lockedUntil = performance.now() + 350;
      travel = 0;
      setCollapsed(next);
    };
    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - last;
      last = y;
      // Vóór de vergrendeling: anders blijft de navigatierij weg na snel terugscrollen naar de top.
      if (y < BOVENAAN_PX) return set(false);
      if (performance.now() < lockedUntil) return;
      travel = Math.sign(delta) === Math.sign(travel) ? travel + delta : delta;
      if (travel > 48) set(true);
      else if (travel < -48) set(false);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // --header-h: hoogte van het klevende deel, dus zonder de servicebalk (B10/B21). Verandert nooit bij scrollen, dus
  // kleverige elementen (filterbalk, productkolom) en de inhoud verspringen niet.
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const meet = () => {
      document.documentElement.style.setProperty("--header-h", `${Math.round(naarCssPx(header.getBoundingClientRect().height))}px`);
    };
    const ro = new ResizeObserver(meet);
    ro.observe(header);
    meet();
    return () => ro.disconnect();
  }, []);

  // Megamenu: sluiten bij klik buiten de header, bij Escape, en als de focus het menu verlaat (Tab).
  useEffect(() => {
    if (!megaOpen) return;
    const onDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) setMegaOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMegaOpen(false);
        catalogBtn.current?.focus({ preventScroll: true });
      }
    };
    const onFocus = (e: FocusEvent) => {
      if (e.target instanceof Element && !catalogBtn.current?.parentElement?.contains(e.target)) setMegaOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocus);
    };
  }, [megaOpen]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const navLink = ({ label, href }: { label: string; href: string }) => (
    <li key={href}>
      <Link
        href={href}
        aria-current={pathname === href ? "page" : isActive(href) ? "true" : undefined}
        className={`flex h-11 items-center whitespace-nowrap rounded-[var(--radius-pill)] px-1.5 text-klein font-medium transition-colors hover:bg-mist min-[1180px]:px-2.5 xl:px-3 ${isActive(href) ? "bg-mist" : ""}`}
      >
        {label}
      </Link>
    </li>
  );
  const streepje = <li aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-line-strong/40 min-[1180px]:mx-2.5" />;

  // Ingeklapt (enkel mobiel/tablet) = enkel de logorij zichtbaar.
  // Met het megamenu of de zoeksuggesties open blijft alles staan.
  const ingeklapt = collapsed && !megaOpen && !zoekOpen;
  useEffect(() => {
    document.documentElement.toggleAttribute("data-header-ingeklapt", ingeklapt);
  }, [ingeklapt]);
  useEffect(() => () => document.documentElement.removeAttribute("data-header-ingeklapt"), []);

  // De header neemt altijd zijn volle hoogte in (niets eronder verspringt). Bij inklappen
  // schuift het mobiele zoekveld met een transform weg achter de logorij;
  // het lege stuk eronder laat klikken door (pointer-events-none) naar de pagina.
  const verborgen = ingeklapt ? "invisible -translate-y-full" : "pointer-events-auto";
  return (
    <>
    <a href="#inhoud" className="sr-only-focusable absolute left-4 top-2 z-[60] rounded-full bg-ink px-4 py-2 text-white">
      Naar de inhoud
    </a>
    {/* Buiten de header, zodat ze wegscrolt. */}
    <ServiceBar />
    <header ref={headerRef} className="pointer-events-none sticky top-0 z-50">
      {/* Witte achtergrond achter de rijen: bij schermschaal 125%/150% vallen er anders
          halve-pixelnaden tussen de rijen waar de pagina doorschemert. Mobiel enkel achter de
          vaste rijen, want het stuk onder een ingeklapt zoekveld moet doorzichtig blijven. */}
      <div className="lg:bg-white">
        <div className="pointer-events-auto bg-white">
          {/* Rij 1: logo · zoeken · iconen — blijft altijd zichtbaar */}
          <div className={`relative z-20 bg-white ${ingeklapt ? "shadow-[0_1px_0_var(--color-line)] lg:shadow-none" : ""}`}>
            <div className="shell flex h-[64px] items-center gap-2 lg:h-[76px] lg:gap-6">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="-ml-1 flex min-h-11 min-w-11 shrink-0 flex-col items-center justify-center rounded-[var(--radius-field)] text-[min(var(--klein),5vw)] leading-none lg:hidden"
                aria-label="Menu openen"
                aria-expanded={mobileOpen}
              >
                <Icon name="menu" size={24} />
                <span aria-hidden="true" className="mt-0.5">
                  Menu
                </span>
              </button>
              <Logo />
              <SearchBox uitsprong className="hidden max-w-[660px] flex-1 lg:block" />
              <div className="ml-auto">
                <HeaderActions />
              </div>
            </div>
          </div>
        </div>

        {/* Rij 2 (mobiel/tablet): zoekveld */}
        <div
          className={`relative z-10 bg-white transition-[transform,visibility] duration-200 motion-reduce:transition-none lg:hidden ${verborgen}`}
          inert={ingeklapt || undefined}
        >
          <div className="shell">
            {/* Ruimte boven én onder het veld: de logorij erboven sneed anders de focusrand af. */}
            <SearchBox className="py-1.5" onPaneel={setZoekOpen} />
          </div>
        </div>

        {/* Rij 3 (desktop): hoofdnavigatie — blijft altijd zichtbaar */}
        <div className="pointer-events-auto relative z-10 hidden bg-white lg:block">
          <nav aria-label="Hoofdnavigatie" className="shell">
            <div className="flex min-h-[60px] items-center justify-between gap-2">
              {/* Bij sterk vergrote tekst gaat de rij over twee regels in plaats van uit beeld. */}
              <ul className="flex flex-wrap items-center" role="list">
                <li>
                  <button
                    ref={catalogBtn}
                    type="button"
                    onClick={() => setMegaOpen((o) => !o)}
                    aria-expanded={megaOpen}
                    aria-controls="megamenu"
                    className="flex h-11 items-center gap-1.5 rounded-[var(--radius-pill)] bg-sand px-3 text-klein font-semibold transition-colors hover:bg-sand-2 xl:gap-2 xl:px-4"
                  >
                    <Icon name={megaOpen ? "close" : "menu"} size={18} />
                    Catalogus
                  </button>
                  {/* In de DOM direct na de knop: Tab gaat meteen het menu in. */}
                  {megaOpen && <MegaMenu menu={menu} onNavigate={() => setMegaOpen(false)} metAanbiedingen={metAanbiedingen} />}
                </li>
                {streepje}
                {menu.slice(0, AFDELINGEN_IN_BALK).map((m) => navLink({ label: m.name, href: m.href }))}
                {streepje}
                {DIENSTEN_NAV.map(navLink)}
              </ul>
              <Link href={routes.measurement()} className="btn btn-outline btn-sm px-3 font-semibold xl:px-4">
                Gratis opmeting
              </Link>
            </div>
          </nav>
        </div>
        <div className={`border-b border-line ${ingeklapt ? "invisible lg:visible" : ""}`} />
      </div>

      <div className="pointer-events-auto">
        <MobileMenu open={mobileOpen} onClose={() => setMobileOpen(false)} menu={menu} metAanbiedingen={metAanbiedingen} />
      </div>
    </header>
    </>
  );
}
