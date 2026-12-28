import { unstable_isUnrecognizedActionError } from "next/navigation";
import { SITE } from "@/lib/site/config";
import { DUUR_VELD, MIN_DUUR_MS } from "./regels";
import type { FormState } from "./types";

/**
 * Versturen vanuit de browser, gelijk voor elk formulier van de site (lead-form.tsx, newsletter-band.tsx).
 * Geeft altijd een antwoord terug en gooit nooit: ook zonder verbinding krijgt de klant een melding
 * onder het formulier.
 */

const NIET_VERSTUURD = `Het versturen is niet gelukt. Uw gegevens staan er nog. Probeer het opnieuw, of bel ons: ${SITE.phone.display}.`;
/** De server kent de actie van deze pagina niet meer: er kwam intussen een nieuwe versie online. Opnieuw proberen helpt dan niet. */
const PAGINA_VEROUDERD = `Het versturen is niet gelukt, want onze website is intussen vernieuwd. Bel ons: ${SITE.phone.display}. Of herlaad de pagina en vul alles opnieuw in.`;

/** @param geopend `performance.now()` op het moment dat het formulier klaar was. Die teller loopt los van de klok van het toestel. */
export async function verstuurFormulier(actie: (vorige: FormState, data: FormData) => Promise<FormState>, data: FormData, geopend: number): Promise<FormState> {
  try {
    // Autofill kan in een seconde alles invullen: dan wachten wij, niet de klant (zie MIN_DUUR_MS).
    const rest = MIN_DUUR_MS - (performance.now() - geopend);
    if (rest > 0) await new Promise((klaar) => setTimeout(klaar, Math.ceil(rest) + 20));
    data.set(DUUR_VELD, String(Math.max(MIN_DUUR_MS, Math.floor(performance.now() - geopend))));
    return await actie({ status: "leeg" }, data);
  } catch (e) {
    return { status: "fout", message: unstable_isUnrecognizedActionError(e) ? PAGINA_VEROUDERD : NIET_VERSTUURD };
  }
}
