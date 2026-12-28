"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { KAART_VAK } from "@/components/catalog/kaart-vak";
import { Icon } from "./icon";

const KNOP =
  "absolute top-[38%] z-10 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-[rgb(120_106_108/0.55)] text-white shadow-[var(--shadow-label)] backdrop-blur-sm transition hover:bg-[rgb(90_76_78/0.75)] aria-disabled:cursor-default aria-disabled:opacity-50 [&[aria-disabled]:not(:focus)]:invisible sm:flex";

/**
 * Horizontale carrousel met scroll-snap (touch/trackpad) + ronde vorige/volgende-
 * knoppen zoals de referentie (grijs-transparant, op de rand). Knoppen verdwijnen aan
 * het begin/einde, maar pas als de focus eraf is: wie met het toetsenbord bladert, is zijn plaats
 * niet kwijt. Items blijven gewone links → volledig toetsenbordbedienbaar.
 *
 * Standaard voor productkaarten: het spoor is een raster, zodat hun prijzen op dezelfde hoogte staan
 * (KAART_VAK). Met `itemClassName` (eigen breedtes) is het een gewone rij.
 */
export function Carousel({
  children,
  label,
  itemClassName,
  gap = "gap-x-3 lg:gap-x-4",
  focusableTrack = false,
}: {
  children: ReactNode[];
  label: string;
  itemClassName?: string;
  gap?: string;
  /** Voor carrousels zonder links/knoppen: het spoor zelf krijgt focus (pijltoetsen scrollen). */
  focusableTrack?: boolean;
}) {
  const track = useRef<HTMLUListElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const update = useCallback(() => {
    const el = track.current;
    if (!el) return;
    setAtStart(el.scrollLeft <= 4);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    update();
    const el = track.current;
    if (!el) return;
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [update]);

  const scroll = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const rustig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: rustig ? "auto" : "smooth" });
  };

  return (
    <div className="relative" role="group" aria-roledescription="carrousel" aria-label={label}>
      <ul ref={track} tabIndex={focusableTrack ? 0 : undefined} className={`no-scrollbar snap-x snap-mandatory overflow-x-auto motion-safe:scroll-smooth ${itemClassName ? "flex" : "grid auto-cols-[72%] grid-flow-col xs:auto-cols-[46%] md:auto-cols-[31%] lg:auto-cols-[23.5%] xl:auto-cols-[21.6%]"} ${gap}`}>
        {children.map((child, i) => (
          <li key={i} className={`shrink-0 snap-start ${itemClassName ?? KAART_VAK}`}>
            {child}
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => !atStart && scroll(-1)} aria-disabled={atStart || undefined} aria-label={`Vorige: ${label}`} className={`left-1 ${KNOP}`}>
        <Icon name="chevronLeft" size={20} />
      </button>
      <button type="button" onClick={() => !atEnd && scroll(1)} aria-disabled={atEnd || undefined} aria-label={`Volgende: ${label}`} className={`right-1 ${KNOP}`}>
        <Icon name="chevronRight" size={20} />
      </button>
    </div>
  );
}
