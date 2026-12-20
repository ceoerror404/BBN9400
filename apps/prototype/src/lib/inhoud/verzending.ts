/**
 * De drempel voor gratis verzending in België, aanpasbaar in de Shopify-admin: metaobject
 * `website_algemeen` (handle "algemeen"), veld `gratis_verzending_vanaf`.
 *
 * Ontbreekt het veld, is het leeg of staat er geen bruikbaar bedrag in, dan geldt de standaard uit
 * lib/site/verzending.ts. Dit veld stuurt enkel wat de site toont; de tarieven zelf staan in Shopify
 * bij de markt België.
 */
import { GRATIS_VERZENDING_VANAF } from "@/lib/site/verzending";
import { metaobject } from "./shopify";

export async function gratisVerzendingVanaf(): Promise<number> {
  const bedrag = (await metaobject("website_algemeen", "algemeen"))?.getal("gratis_verzending_vanaf");
  return bedrag !== undefined && bedrag > 0 ? bedrag : GRATIS_VERZENDING_VANAF;
}
