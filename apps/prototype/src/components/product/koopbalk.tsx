"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { naarCssPx } from "@/lib/site/zoom";
import { MetTelefoon } from "@/components/content/met-telefoon";

/**
 * De vaste balk onderaan zodra de gewone knop voorbij is: prijs, keuze en één knop. Ze volgt dezelfde
 * toestand als de knop op de pagina, dus ook hier geen koopknop zolang er een rolbreedte te kiezen is.
 * Op de smalste gsm's is er maar plaats voor één gegeven naast de knop: de keuze bij een totaal, anders de prijs met zijn eenheid.
 *
 * In een heel laag venster (400% ingezoomd) valt ze weg: samen met de cookiemelding vulde ze daar het hele scherm.
 *
 * Zolang ze in beeld is, staat in `--balk-h` hoeveel ze onderaan bedekt, anders 0. De cookiemelding,
 * de voettekst en de toetsenbordfocus houden daar rekening mee (globals.css).
 */
export function Koopbalk({ zichtbaar, prijs, keuze, isTotaal, melding, children }: { zichtbaar: boolean; prijs: ReactNode; keuze: string; isTotaal: boolean; melding?: string; children: ReactNode }) {
  const balk = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = balk.current;
    const stijl = document.documentElement.style;
    stijl.setProperty("--balk-h", "0px");
    if (!zichtbaar || !el) return;
    const meet = new ResizeObserver(() => {
      const hoogte = naarCssPx(el.getBoundingClientRect().height);
      const onder = Number.parseFloat(getComputedStyle(el).bottom) || 0;
      stijl.setProperty("--balk-h", hoogte ? `${Math.ceil(hoogte + onder)}px` : "0px");
    });
    meet.observe(el);
    return () => meet.disconnect();
  }, [zichtbaar]);
  useEffect(() => () => void document.documentElement.style.removeProperty("--balk-h"), []);

  return (
    <div
      ref={balk}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 py-2.5 backdrop-blur transition-transform duration-200 motion-reduce:transition-none [@media(max-height:340px)]:hidden lg:inset-x-auto lg:bottom-4 lg:left-1/2 lg:-translate-x-1/2 lg:rounded-[var(--radius-pill)] lg:border lg:py-2 lg:pl-6 lg:pr-2 ${
        zichtbaar ? "translate-y-0 lg:shadow-[var(--shadow-pop)]" : "pointer-events-none translate-y-[150%]"
      }`}
      aria-hidden={!zichtbaar}
      inert={!zichtbaar}
    >
      {/* Wie hier bestelt, ziet de hoofdknop (en haar melding) niet: de melding staat dus ook hier. Voorgelezen wordt ze bij de hoofdknop. */}
      {melding && <p className="mb-2 max-w-[560px] text-klein text-brand-dark"><MetTelefoon tekst={melding} /></p>}
      {/* Bij grote letters komt de knop onder het bedrag. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 lg:gap-x-8">
        <p className="min-w-0 flex-[1_1_4em] leading-snug lg:flex-initial">
          <b className="block font-semibold max-[359px]:text-klein sm:text-base">{prijs}</b>
          <span className={`text-klein min-[360px]:block min-[360px]:truncate lg:max-w-[340px] ${isTotaal ? "line-clamp-2" : "max-[359px]:hidden"}`}>{keuze}</span>
        </p>
        {children}
      </div>
    </div>
  );
}
