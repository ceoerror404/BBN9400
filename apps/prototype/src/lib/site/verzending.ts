/**
 * Gratis verzending in België: de drempel en de rekenregel achter de zwarte balk bovenaan en de
 * melding in de winkelmand.
 *
 * De site belooft enkel, Shopify rekent aan. Wat de klant echt betaalt, staat in de verzendtarieven
 * van de markt België (Shopify › Settings › Markets). Wie de drempel wijzigt, wijzigt dus altijd
 * allebei: eerst de tarieven in Shopify, dan het veld hieronder.
 */

/** Het land waarvoor de drempel geldt. De winkel verkoopt vandaag enkel in België. */
export const GRATIS_VERZENDING_LAND = "BE";

/**
 * Standaarddrempel in euro, incl. btw. Brunic past hem aan in Shopify: Inhoud › Metaobjects ›
 * Website | Algemeen › "Gratis verzending in België vanaf" (lib/inhoud/verzending.ts).
 */
export const GRATIS_VERZENDING_VANAF = 100;

const inCenten = (euro: number) => Math.round(euro * 100);

/**
 * Hoeveel de klant nog moet besteden, in euro; 0 = gratis verzending. Het drempelbedrag zelf telt
 * mee (€ 100,00 is gratis, € 99,99 niet). In centen gerekend, zonder zwevendekommafouten.
 *
 * `bestelwaarde` is het bedrag na korting: ook Shopify kiest het verzendtarief op de bestelwaarde
 * na korting (nagekeken op 20/12/2026: € 510 min € 20 korting bleef onder de drempel van € 500).
 */
export function nogVoorGratisVerzending(bestelwaarde: number, vanaf: number): number {
  return Math.max(0, inCenten(vanaf) - inCenten(bestelwaarde)) / 100;
}

const metCenten = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });
const zonderCenten = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const aaneen = (bedrag: string) => bedrag.replace(/\s/g, "");

/** "€25,00": aaneengeschreven, zoals in de boodschap over gratis verzending. */
export const bedragInZin = (euro: number) => aaneen(metCenten.format(euro));

/** "€100", of "€99,50" als de drempel geen rond bedrag is. */
export const drempelInZin = (euro: number) => aaneen((inCenten(euro) % 100 === 0 ? zonderCenten : metCenten).format(euro));
