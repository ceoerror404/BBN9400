"use client";

import { useEffect, useRef, type MouseEvent as ReactMouseEvent } from "react";
import { useRouter } from "next/navigation";

/**
 * De terugknop van de telefoon sluit een open paneel in plaats van de pagina te verlaten.
 *
 * Bij het openen komt er één stap bij in de geschiedenis (hetzelfde adres, met een merk in
 * `history.state`). Terug verwijdert die stap en sluit het paneel. Sluit de klant zelf, dan gaan we
 * zelf één stap terug, zodat er geen lege stap achterblijft. Een link in het paneel vervangt die
 * stap (`onClickCapture`): na het menu brengt één keer "terug" de klant dus weer waar hij was.
 *
 * `houdAdres`: voor een paneel dat het adres zelf wijzigt (de filters). Geeft de functie het adres
 * terug dat het paneel vroeg, dan sluit "terug" enkel het paneel en blijven de gekozen filters staan.
 * Zo'n paneel moet zijn wijzigingen met `router.replace` doen, zodat ze de extra stap vervangen. Die
 * navigatie kan nog lopen als het paneel dichtgaat: dan draaien we niets terug, anders breken we ze af.
 */
const MERK = "brunicPaneel";
/** Een stap die net gesloten werd en nog niet teruggedraaid is: een volgend paneel neemt ze over. */
let teDraaien: number | undefined;
/** Zoveel terugstappen van onszelf komen er nog aan; die sluiten niets. */
let eigenStappen = 0;

const heeftMerk = () => Boolean((window.history.state as Record<string, unknown> | null)?.[MERK]);

export function useTerugSluit(open: boolean, onClose: () => void, houdAdres?: () => string | null) {
  const router = useRouter();
  const sluit = useRef(onClose);
  const houd = useRef(houdAdres);
  const viaLink = useRef(false);
  useEffect(() => {
    sluit.current = onClose;
    houd.current = houdAdres;
  });

  useEffect(() => {
    if (!open) return;
    viaLink.current = false;
    let weg = false;
    const adres = window.location.href;
    // Na een tik: React roept een effect in ontwikkeling twee keer aan, dat mag geen twee stappen geven.
    const start = window.setTimeout(() => {
      if (teDraaien !== undefined) {
        window.clearTimeout(teDraaien);
        teDraaien = undefined;
        if (heeftMerk()) return;
      }
      // De toestand van Next gaat mee: zonder zou Next de pagina bij "terug" herladen.
      window.history.pushState({ ...window.history.state, [MERK]: true }, "");
    }, 0);
    const onPop = () => {
      if (eigenStappen > 0) {
        eigenStappen--;
        return;
      }
      weg = true;
      // De klant ging terug vanaf het gewijzigde adres: dat adres blijft, enkel het paneel gaat dicht.
      const gewenst = houd.current?.();
      if (gewenst) {
        eigenStappen++;
        // Liep de navigatie nog, dan heeft "terug" ze afgebroken: eenmaal weer op onze stap vragen we ze opnieuw.
        const opnieuw = () => {
          if (window.location.pathname + window.location.search !== gewenst) router.replace(gewenst, { scroll: false });
        };
        window.addEventListener("popstate", () => window.setTimeout(opnieuw, 0), { once: true });
        window.history.go(1);
        window.setTimeout(() => (eigenStappen = 0), 600);
      }
      sluit.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.clearTimeout(start);
      window.removeEventListener("popstate", onPop);
      // Vroeg het paneel een ander adres, dan vervangt dat de extra stap (nu of zodra het geladen is).
      if (weg || viaLink.current || houd.current?.()) return;
      window.clearTimeout(teDraaien);
      teDraaien = window.setTimeout(() => {
        teDraaien = undefined;
        // Enkel onze eigen stap terugdraaien; is er intussen genavigeerd, dan is ze al vervangen.
        if (heeftMerk() && window.location.href === adres) window.history.back();
      }, 60);
    };
  }, [open, router]);

  /** Op het paneel zetten: een gewone klik op een link binnen de site vervangt de extra stap. */
  const onClickCapture = (e: ReactMouseEvent) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !(e.target instanceof Element)) return;
    const a = e.target.closest<HTMLAnchorElement>("a[href]");
    if (!a || a.target === "_blank" || a.hasAttribute("download") || !/^https?:$/.test(a.protocol)) return;
    viaLink.current = true;
    if (a.origin !== window.location.origin || !heeftMerk()) return;
    e.preventDefault();
    router.replace(a.pathname + a.search + a.hash);
  };
  return { onClickCapture };
}
