"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import type { MenuNode } from "@/lib/catalog/menu";
import { productCount } from "@/lib/catalog/product";
import { routes } from "@/lib/routes";
import { AANBIEDINGEN, isHuidig, MERKEN } from "@/lib/site/navigation";
import { useWielBinnen } from "@/lib/site/scroll";
import { Icon } from "@/components/ui/icon";
import { ImageSlot } from "@/components/ui/image-slot";

/** Zolang rust de muis op een afdeling voor het menu wisselt (ms). */
const RUST = 120;

const getal = new Intl.NumberFormat("nl-BE");

/**
 * Megamenu onder "Catalogus". Bewust rustig: links de afdelingen, in het midden de onderverdeling
 * als tekstlinks met aantallen en de merken van die afdeling, rechts één sfeerfoto + een dienstkaart
 * die bij de afdeling past.
 * In de HTML staat de onderverdeling meteen na haar afdeling: met Tab komt de klant dus van elke
 * afdeling in haar eigen links. De afdeling wisselt meteen bij focus, en bij de muis pas als die er
 * even rust of op en neer beweegt: wie schuin naar een link rechts gaat, houdt zijn afdeling.
 * Gevoed door lib/catalog/menu-data.ts — nieuwe of hernoemde categorieën en merken
 * verschijnen hier automatisch.
 */
export function MegaMenu({ menu, onNavigate, metAanbiedingen = false }: { menu: MenuNode[]; onNavigate: () => void; metAanbiedingen?: boolean }) {
  const pathname = usePathname();
  const params = useSearchParams();
  // Het menu opent op de afdeling waar de klant nu is.
  const [activeId, setActiveId] = useState<string>(() => (menu.find((m) => pathname === m.href || pathname.startsWith(`${m.href}/`)) ?? menu[0])?.id ?? "");
  const paneel = useRef<HTMLDivElement>(null);
  useWielBinnen(paneel);

  const wacht = useRef<number | undefined>(undefined);
  const stop = () => {
    window.clearTimeout(wacht.current);
    wacht.current = undefined;
  };
  useEffect(() => stop, []);
  const wijst = (id: string) => (e: MouseEvent) => {
    // Zonder beweging: het menu verscheen onder een stilstaande muis.
    if (id === activeId || (e.movementX === 0 && e.movementY === 0)) return;
    const naarRechts = e.movementX > 0 && e.movementX * 2 > Math.abs(e.movementY);
    if (wacht.current !== undefined && !naarRechts) return;
    stop();
    wacht.current = window.setTimeout(() => {
      wacht.current = undefined;
      setActiveId(id);
    }, RUST);
  };
  const onderaan = [MERKEN, { label: "Volledige catalogus", href: routes.catalog() }, ...(metAanbiedingen ? [AANBIEDINGEN] : [])];

  return (
    // Escape wordt in de header afgehandeld (sluiten + focus terug naar de Catalogus-knop).
    <div id="megamenu" className="absolute left-0 right-0 top-full z-40 pt-1">
      <div className="shell">
        {/* Hoogstens tot de onderrand van het scherm (de servicebalk en wat marge meegerekend): op een laag venster scrolt het menu zelf. */}
        <div
          ref={paneel}
          style={{ gridTemplateRows: `repeat(${menu.length}, auto) minmax(min-content, 1fr) auto` }}
          className="grid max-h-(--ruimte) min-h-[min(440px,var(--ruimte))] grid-cols-[280px_minmax(0,1fr)] overflow-y-auto overscroll-contain rounded-b-[var(--radius-tile)] rounded-tr-[var(--radius-tile)] bg-white shadow-[var(--shadow-pop)] ring-1 ring-line [--ruimte:calc(100dvh/var(--site-zoom,1)-var(--header-h)-48px)]"
        >
          <div aria-hidden="true" className="col-start-1 row-[1/-1] border-r border-line bg-cloud/60" />
          {/* Kolom 1: afdelingen, elk gevolgd door haar onderverdeling (kolom 2) */}
          <ul className="contents" role="list">
            {menu.map((m, i) => {
              const actief = m.id === activeId;
              return (
                <li key={m.id} className="contents">
                  <div style={{ gridRow: i + 1 }} className={`col-start-1 px-2 ${i === 0 ? "pt-2" : ""}`} onMouseMove={wijst(m.id)} onMouseLeave={stop}>
                    <Link
                      href={m.href}
                      onClick={onNavigate}
                      onFocus={() => {
                        stop();
                        setActiveId(m.id);
                      }}
                      aria-current={isHuidig(m.href, pathname, params) && !m.children.some((c) => isHuidig(c.href, pathname, params)) ? "page" : undefined}
                      className={`flex min-h-12 items-center justify-between gap-3 rounded-[var(--radius-field)] px-3 text-[max(15px,var(--klein))] transition-colors ${
                        actief ? "bg-white font-medium shadow-[var(--shadow-label)]" : "hover:bg-white/70"
                      }`}
                    >
                      {m.name}
                      <Icon name="chevronRight" size={16} className={actief ? "text-ink" : "text-ink-40"} />
                    </Link>
                  </div>
                  {actief && <Afdeling active={m} onNavigate={onNavigate} huidig={(href) => isHuidig(href, pathname, params)} />}
                </li>
              );
            })}
          </ul>
          <ul style={{ gridRow: menu.length + 2 }} className="col-start-1 border-t border-line p-2 text-klein" role="list">
            {onderaan.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onClick={onNavigate}
                  aria-current={isHuidig(l.href, pathname, params) ? "page" : undefined}
                  className={`flex min-h-11 items-center rounded-[var(--radius-field)] px-3 hover:bg-white aria-[current]:bg-white aria-[current]:font-medium ${l === AANBIEDINGEN ? "font-medium text-brand-dark" : ""}`}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** Kolom 2 en 3: de onderverdeling, de merken, de sfeerfoto en de dienst van één afdeling. */
function Afdeling({ active, onNavigate, huidig }: { active: MenuNode; onNavigate: () => void; huidig: (href: string) => boolean }) {
  return (
    <div className="col-start-2 row-[1/-1] flex min-w-0 gap-8 p-6 xl:p-8">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 className="titel-klein">{active.name}</h2>
          <Link href={active.href} onClick={onNavigate} className="inline-flex items-center gap-1.5 text-klein font-medium hover:underline">
            Alles bekijken {active.count !== undefined && <span className="font-normal text-ink-60">({getal.format(active.count)})</span>} <Icon name="arrowRight" size={18} />
          </Link>
        </div>

        {active.children.length > 0 ? (
          <ul role="list" className="mt-5 grid grid-cols-2 gap-x-8">
            {active.children.map((sub) => (
              <li key={sub.id} className="border-b border-line">
                <Link href={sub.href} onClick={onNavigate} aria-current={huidig(sub.href) ? "page" : undefined} className="group flex min-h-12 items-center justify-between gap-3 py-2 text-[max(15px,var(--klein))] aria-[current]:font-semibold">
                  <span className="group-hover:underline">{sub.name}</span>
                  {sub.count !== undefined && <span className="shrink-0 text-klein text-ink-60">{getal.format(sub.count)}</span>}
                </Link>
                {sub.children.length > 0 && (
                  <ul className="mb-2 space-y-1.5 pl-3" role="list">
                    {sub.children.map((leaf) => (
                      <li key={leaf.id}>
                        <Link href={leaf.href} onClick={onNavigate} className="text-sm text-ink-80 hover:text-ink hover:underline">
                          {leaf.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-5 text-sm text-ink-60">Bekijk alle {active.count !== undefined ? productCount(active.count) : "producten"} in {active.name.toLowerCase()}.</p>
        )}

        {active.merken && active.merken.length > 0 && (
          <div className="mt-auto pt-8">
            <p className="text-klein font-medium uppercase tracking-wide text-ink-60">Merken in {active.name.toLowerCase()}</p>
            <ul role="list" className="-ml-3 mt-2 flex flex-wrap items-center gap-x-1 gap-y-1">
              {active.merken.map((b) => (
                <li key={b.href}>
                  <Link
                    href={b.href}
                    onClick={onNavigate}
                    className="flex h-11 items-center rounded-[var(--radius-field)] px-3 text-klein font-medium opacity-60 transition-opacity hover:bg-mist hover:opacity-100"
                    aria-label={b.name}
                  >
                    {b.logo ? (
                      // eslint-disable-next-line @next/next/no-img-element -- klein merklogo (SVG)
                      <img src={b.logo} alt="" className="h-5 w-auto max-w-[110px] object-contain [filter:brightness(0)]" />
                    ) : (
                      b.name
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Kolom 3: één sfeerfoto van de afdeling + de dienst die erbij past */}
      <div className="flex w-[260px] shrink-0 flex-col gap-3 xl:w-[300px]">
        {/* Zelfde bestemming als "Alles bekijken": enkel voor de muis, niet nog eens met Tab. */}
        <Link href={active.href} onClick={onNavigate} tabIndex={-1} aria-hidden="true" className="relative block min-h-[190px] flex-1 overflow-hidden rounded-[var(--radius-field)]">
          <ImageSlot src={active.image?.src} alt="" sizes="300px" className="absolute inset-0" imgClassName={active.image?.onderaan ? "object-bottom" : ""} />
        </Link>
        {active.dienst && (
          <Link href={active.dienst.href} onClick={onNavigate} className="flex items-start gap-3 rounded-[var(--radius-field)] border border-line p-4 transition-colors hover:border-line-strong">
            <Icon name={active.dienst.icon} size={20} className="mt-0.5 shrink-0" />
            <span className="min-w-0">
              <span className="block text-[max(15px,var(--klein))] font-medium">{active.dienst.titel}</span>
              <span className="mt-0.5 block text-klein leading-snug text-ink-80">{active.dienst.tekst}</span>
            </span>
          </Link>
        )}
      </div>
    </div>
  );
}
