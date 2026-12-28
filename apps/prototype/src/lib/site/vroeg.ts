"use client";

import { useEffect, useEffectEvent, type RefObject } from "react";

/**
 * Op een trage verbinding staat de pagina er vóór haar scripts, en kan de klant al typen. React laat die tekst
 * staan maar weet er niet van: het veld toont hem, de pagina doet er niets mee. Bij het starten geven we hem door.
 * `klaar`: de klant is al uit het veld, er volgt dus geen blur meer. Zelfde werkwijze voor de filters in
 * product-listing.tsx, de rekenhulp en de aanvraagformulieren (lead-form.tsx).
 */
export function useVroegGetypt(veld: RefObject<HTMLInputElement | null>, waarde: string, neemOver: (tekst: string, klaar: boolean) => void) {
  const bijStart = useEffectEvent(() => {
    const el = veld.current;
    if (el && el.value !== waarde) neemOver(el.value, document.activeElement !== el);
  });
  useEffect(() => bijStart(), []);
}
