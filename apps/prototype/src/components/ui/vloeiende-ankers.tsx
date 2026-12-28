"use client";

import { useEffect } from "react";

function naarHuidigAdres(a: HTMLAnchorElement | null) {
  // Het mandicoon is een link die een paneel opent.
  if (!a || a.href !== window.location.href || a.target === "_blank" || a.hasAttribute("aria-haspopup")) return;
  const anker = new URL(a.href).hash.slice(1);
  // Zonder anker enkel in de kop, de voettekst en de panelen: een gekozen kleur of filter op de pagina zelf verspringt niet.
  if (!anker && !a.closest("header, footer, [role=dialog]")) return;
  const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
  // Na de klik: een paneel is dan dicht en de pagina weer vrij.
  window.setTimeout(() => {
    if (anker) document.getElementById(decodeURIComponent(anker))?.scrollIntoView({ behavior });
    else window.scrollTo({ top: 0, behavior });
  }, 0);
}

/**
 * Een klik op een anker binnen dezelfde pagina animeert; al de rest springt meteen.
 * Niet via scroll-behavior: smooth in de CSS: dan animeert ook elke paginawissel (de nieuwe
 * pagina landt bovendien achter de header) en schuift de lijst voorbij bij de terugknop.
 * De browser verwerkt de klik zelf (adres, geschiedenis, focus); enkel de beweging komt erbij.
 *
 * Een link naar het adres dat al open staat, doet in Next niets of niet altijd iets. De klant verwacht
 * wel beweging: met een anker naar het doel ("Gratis opmeting"), anders naar boven (logo, menu).
 */
export function VloeiendeAnkers() {
  useEffect(() => {
    const html = document.documentElement;
    let klaar: (() => void) | undefined;

    const onClick = (e: MouseEvent) => {
      klaar?.(); // Elke volgende klik (ook naar een andere pagina) begint zonder animatie.
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!(e.target instanceof Element)) return;
      if (!e.target.closest('a[href^="#"]')) return naarHuidigAdres(e.target.closest<HTMLAnchorElement>("a[href]"));
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      html.style.scrollBehavior = "smooth";
      html.getClientRects(); // Chrome neemt de stijl anders niet mee in deze klik.
      const stop = () => klaar?.();
      // Vangnet: zonder beweging (het doel staat al goed) komt er geen scrollend.
      const timer = window.setTimeout(stop, 1200);
      window.addEventListener("scrollend", stop);
      klaar = () => {
        window.clearTimeout(timer);
        window.removeEventListener("scrollend", stop);
        html.style.removeProperty("scroll-behavior");
        klaar = undefined;
      };
    };

    // Capture: vóór de browser de klik afhandelt en vóór een Next-link de navigatie start.
    document.addEventListener("click", onClick, true);
    return () => {
      klaar?.();
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  return null;
}
