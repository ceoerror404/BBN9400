/**
 * Gratis verzending in België: de drempel en de rekenregel achter de zwarte balk bovenaan en de
 * melding in de winkelmand.
 *
 * De site belooft enkel, Shopify rekent aan. Wat de klant echt betaalt, staat in de verzendtarieven
 * van de markt België (Shopify › Settings › Markets). Wie de drempel wijzigt, wijzigt dus altijd
 * allebei: eerst de tarieven in Shopify, dan het veld hieronder.
 */
import type { LeverKlasse } from "@/lib/catalog/types";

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

/** "€ 100" bij een rond bedrag, anders "€ 14,95". Voor bedragen in een zin. */
export const bedragInZin = (euro: number) => (inCenten(euro) % 100 === 0 ? zonderCenten : metCenten).format(euro).replace(/\s/g, "\u00a0");

/* ---------------- leverkost ---------------- */

/**
 * De tarieven onder de drempel, in euro incl. btw: `licht` voor behang en tapijten, `zwaar` voor
 * vinyl, vasttapijt, stof en al de rest. Ze moeten gelijk zijn aan "Levering aan huis" in Shopify
 * (markt België). Aanpasbaar zonder code: zie lib/inhoud/verzending.ts.
 */
export type Levertarieven = { vanaf: number } & Record<LeverKlasse, number>;
export const LEVERTARIEVEN: Levertarieven = { vanaf: GRATIS_VERZENDING_VANAF, licht: 14.95, zwaar: 50 };

/** Wat de levering kost: 0 vanaf de drempel, anders het hoogste tarief in de mand, één keer. */
export function leverkost(klassen: LeverKlasse[], bestelwaarde: number, t: Levertarieven): number {
  if (klassen.length === 0 || nogVoorGratisVerzending(bestelwaarde, t.vanaf) === 0) return 0;
  return Math.max(...klassen.map((k) => t[k]));
}

/**
 * De leverregel bij een product. `bedrag` = wat de klant nu op het punt staat te bestellen; zonder
 * bedrag (nog geen hoeveelheid of breedte gekozen) staat het tarief er met de drempel erbij.
 */
export function leverregel(klasse: LeverKlasse, bedrag: number | null, t: Levertarieven): { vet: string; rest: string } {
  if (bedrag !== null && leverkost([klasse], bedrag, t) === 0) return { vet: "Levering in België: gratis", rest: " voor deze bestelling." };
  return { vet: `Levering in België: ${bedragInZin(t[klasse])}`, rest: `, gratis vanaf ${bedragInZin(t.vanaf)}.` };
}

const SOORT_IN_ZIN: Record<string, string> = { Vinylvloer: "vinyl", Vasttapijt: "vasttapijt", Gordijnstof: "gordijnstof", Tapijttegel: "tapijttegels", Passement: "passement" };

/**
 * De leverkost in de mand. Zitten er producten van beide tarieven in, dan zegt `reden` waarom het
 * hoogste geldt: "omdat er vinyl bij zit".
 */
export function leverkostMand(regels: { klasse: LeverKlasse; type?: string }[], bestelwaarde: number, t: Levertarieven): { bedrag: number; reden?: string } {
  const bedrag = leverkost(regels.map((r) => r.klasse), bestelwaarde, t);
  const gemengd = new Set(regels.map((r) => t[r.klasse])).size > 1;
  if (bedrag === 0 || !gemengd) return { bedrag };
  const zwaarste = regels.find((r) => t[r.klasse] === bedrag);
  const soort = zwaarste?.type ? SOORT_IN_ZIN[zwaarste.type] : undefined;
  return { bedrag, ...(soort ? { reden: `omdat er ${soort} bij zit` } : {}) };
}
