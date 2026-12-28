/**
 * Hoe een regel uit de mand omschreven wordt. Eén bron voor de winkelmandpagina (cart-view.tsx) en
 * het zijpaneel (cart-drawer.tsx): dezelfde woorden op beide plaatsen.
 */
import { formatQuantity, UNIT_NAME } from "@/lib/catalog/product";
import { maatTekst, stukKort } from "@/lib/catalog/rol";
import { routes } from "@/lib/routes";
import { SITE } from "@/lib/site/config";
import type { SalesUnit } from "@/lib/catalog/types";
import type { LiteProduct, LiteVariant } from "@/lib/store/use-products";
import type { MandRij } from "@/lib/store/use-mand";

/** Een maat breekt niet af aan het einde van een lijn: "4 × 4,50 m". */
const heel = (maat: string) => maat.replace(/ /g, "\u00a0");

/** De foto van de gekozen uitvoering. Heeft die kleur er geen, dan het lege vlak van de productpagina, nooit de kaartfoto van een andere kleur. */
export const fotoVan = (p: LiteProduct, v?: LiteVariant): string | undefined => (v?.image === undefined ? p.card.image?.src : (v.image ?? undefined));

/** De keuze zonder rolbreedte: "Beige · 162L", "Kleur nr. 04" (components/product/keuze.ts). Leeg als er niets te kiezen viel. */
export const keuzeTekst = (p: LiteProduct, v: LiteVariant) => (p.variants.length > 1 ? (v.keuze ?? v.label) : "");

/** "Beige · 162L · rolbreedte 4 m". Viel er niets te kiezen, dan het merk. */
export function keuzeRegel(p: LiteProduct, v: LiteVariant): string {
  const delen = [keuzeTekst(p, v), p.rol?.soort === "vloer" && v.rolCm ? `rolbreedte ${maatTekst(v.rolCm)}` : ""].filter(Boolean);
  return delen.length ? delen.join(" · ") : (p.card.brand ?? "");
}

/** Wat er staat in plaats van een totaal als geen enkele regel afgerekend kan worden. */
export const zonderTotaal = (rijen: MandRij[]) => (rijen.every((r) => r.aanvraag && !r.p?.viaOfferte) ? "Prijs op aanvraag" : "Niet online te koop");

/** In plaats van het bedrag bij een regel die niet online te koop is. Zonder rolmaat is er wel een prijs, maar geen hoeveelheid. */
export const zonderBedrag = (p: LiteProduct) => (p.viaOfferte ? "Via een offerte" : "Prijs op aanvraag");

/** De bovengrens van een product, overal in dezelfde woorden. `inMand` = wat er nu in de winkelmand zit. */
export const maximumZin = (max: number, unit: SalesUnit, inMand: number) =>
  `Online bestelt u hoogstens ${formatQuantity(max)} ${UNIT_NAME[unit].many} van dit product. Uw winkelmand bevat nu ${formatQuantity(inMand)} ${UNIT_NAME[unit].many}. Hebt u meer nodig? Bel ons op ${SITE.phone.display}.`;

/** Soorten waarvoor Brunic thuis komt opmeten. Al de rest (behang, vloerkleden, passement) vraagt een prijs via de winkel, zoals op de productpagina (product-view.tsx, prijsHref). */
const MET_OPMETING = new Set(["Gordijnstof", "Vasttapijt", "Tapijttegel", "Vinylvloer"]);

/** "Vraag een offerte aan" bij een regel zonder prijs: het offerteformulier, met dit product al ingevuld. */
export const offerteHref = (p: LiteProduct, v: LiteVariant) => routes.quote({ product: p.card.slug, variant: v.id, offerte: true, naarWinkel: !MET_OPMETING.has(p.card.type ?? "") });

/** Wat de klant krijgt: "18 m² = een stuk van 4 × 4,50 m", "4 rollen van 53 cm × 10,05 m", "2 stuks". */
export function hoeveelheidRegel({ line, p, v, unit }: MandRij): string {
  const aantal = `${formatQuantity(line.quantity)}\u00a0${line.quantity === 1 ? UNIT_NAME[unit].one : UNIT_NAME[unit].many}`;
  const rol = p?.rol;
  if (rol?.soort === "vloer" && v?.rolCm && unit === "m2") return `${aantal} = een stuk van ${heel(stukKort(line.quantity, v.rolCm))}`;
  if (rol?.soort === "behang" && rol.breedteCm && rol.lengteCm && unit === "rol") return `${aantal} van ${heel(`${maatTekst(rol.breedteCm)} × ${maatTekst(rol.lengteCm)}`)}`;
  if (unit === "meter" && p?.card.type === "Gordijnstof") return `${aantal} stof`;
  return aantal;
}
