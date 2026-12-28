"use client";

import { useEffect } from "react";
import { routes } from "@/lib/routes";

/**
 * Op de foutpagina: de volgende pagina wordt volledig geladen in plaats van enkel gewisseld. Bestaat een product,
 * merk of afdeling niet meer, dan stuurt Next een lege pagina die de browser zelf opbouwt, zonder de scripts uit de
 * <head> (app/layout.tsx). Zonder dit bleven de cookiemelding en de metingen heel het bezoek weg.
 *
 * Een link in een paneel (menu op gsm, winkelmand) vervangt de stap die het paneel in de geschiedenis zette
 * (lib/site/terug.ts), zodat "terug" niet twee keer op de foutpagina uitkomt.
 */
export function VolledigLaden() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !(e.target instanceof Element)) return;
      const a = e.target.closest<HTMLAnchorElement>("a[href^='/']");
      if (!a || a.target === "_blank" || a.hasAttribute("aria-haspopup")) return;
      e.preventDefault();
      e.stopPropagation();
      if (a.closest("[role=dialog]")) window.location.replace(a.href);
      else window.location.assign(a.href);
    };
    const onSubmit = (e: SubmitEvent) => {
      const f = e.target;
      if (!(f instanceof HTMLFormElement) || f.getAttribute("role") !== "search") return;
      const term = f.querySelector("input")?.value.trim();
      e.preventDefault();
      e.stopPropagation();
      window.location.assign(routes.search(term || undefined));
    };
    window.addEventListener("click", onClick, true);
    window.addEventListener("submit", onSubmit, true);
    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("submit", onSubmit, true);
    };
  }, []);
  return null;
}
