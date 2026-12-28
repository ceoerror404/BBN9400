/**
 * De drempel voor gratis verzending in België, aanpasbaar in de Shopify-admin: metaobject
 * `website_algemeen` (handle "algemeen"), veld `gratis_verzending_vanaf`.
 *
 * Ontbreekt het veld, is het leeg of staat er geen bruikbaar bedrag in, dan geldt de standaard uit
 * lib/site/verzending.ts. Dit veld stuurt enkel wat de site toont; de tarieven zelf staan in Shopify
 * bij de markt België.
 */
import { LEVERTARIEVEN, type Levertarieven } from "@/lib/site/verzending";
import { metaobject } from "./shopify";

/**
 * Drempel en leverkosten. Naast `gratis_verzending_vanaf` leest de site twee optionele velden:
 * `leverkost_behang_tapijten` en `leverkost_overige`. Bestaat een veld niet of staat er geen bedrag
 * in, dan geldt de standaard.
 */
export async function levertarieven(): Promise<Levertarieven> {
  const m = await metaobject("website_algemeen", "algemeen");
  const lees = (veld: string, anders: number, nulMag = false) => {
    const n = m?.getal(veld);
    return n !== undefined && (n > 0 || (nulMag && n === 0)) ? n : anders;
  };
  return {
    vanaf: lees("gratis_verzending_vanaf", LEVERTARIEVEN.vanaf),
    licht: lees("leverkost_behang_tapijten", LEVERTARIEVEN.licht, true),
    zwaar: lees("leverkost_overige", LEVERTARIEVEN.zwaar, true),
  };
}

export const gratisVerzendingVanaf = async (): Promise<number> => (await levertarieven()).vanaf;
