/**
 * Het rekenwerk van de winkelmand, zonder React: welke regels tellen mee, en voor hoeveel.
 * Gebruikt door lib/store/use-mand.ts; getest in scripts/test-winkelmand.mjs.
 */
import type { CartLine, SalesUnit } from "@/lib/catalog/types";
import { lineTotal } from "@/lib/catalog/product";
import type { MandKosten } from "./shopify-cart";
import type { LiteProduct, LiteVariant } from "./use-products";

/** Bedragen van één regel, in euro incl. btw. */
export type MandBedrag = { perEenheid: number; vergelijk: number | null; totaal: number };

export type MandRij = {
  line: CartLine;
  /** Ontbreekt het product of de variant, dan kent de catalogus ze niet meer. */
  p?: LiteProduct;
  v?: LiteVariant;
  unit: SalesUnit;
  /** Niet online te koop: prijs op aanvraag (B25), of enkel met een offerte omdat de rolmaat ontbreekt. */
  aanvraag: boolean;
  uitverkocht: boolean;
  /** null = geen prijs (op aanvraag of onbekend product). */
  bedrag: MandBedrag | null;
};

/** Deze regel kan niet naar de kassa: op aanvraag, uitverkocht of niet meer in de catalogus (B25). */
export const isGeblokkeerd = (r: Pick<MandRij, "p" | "v" | "aanvraag" | "uitverkocht">) => !r.p || !r.v || r.aanvraag || r.uitverkocht;

/**
 * Een regel uit de mand met haar product erbij. Zodra Shopify de hoeveelheid bevestigd heeft, tonen we
 * wat Shopify aanrekent; anders rekenen we met de catalogusprijs.
 */
export function mandRij(line: CartLine, p: LiteProduct | undefined, kosten: MandKosten): MandRij {
  const v = p?.variants.find((x) => x.id === line.variantId);
  let bedrag: MandBedrag | null = null;
  if (p && v?.price) {
    const shopify = kosten.get(line.variantId);
    bedrag =
      shopify && shopify.quantity === line.quantity
        ? { perEenheid: shopify.perEenheid, vergelijk: shopify.vergelijk, totaal: shopify.totaal }
        : { perEenheid: v.price.amount.amount, vergelijk: v.price.compareAt?.amount ?? null, totaal: lineTotal(v.price.amount.amount, line.quantity) };
  }
  return {
    line,
    p,
    v,
    unit: v?.price?.unit ?? p?.unit ?? "stuk",
    aanvraag: Boolean(p && v && (p.pricing === "on-request" || p.viaOfferte || !v.price)),
    uitverkocht: v?.availability === "uitverkocht",
    bedrag,
  };
}

/** Subtotaal, bestelwaarde en besparing. Enkel wat afgerekend kan worden, telt mee: ook voor de gratis levering. */
export function mandBedragen(rijen: MandRij[], bestelkorting: number) {
  const geldig = rijen.filter((r) => r.bedrag && !isGeblokkeerd(r));
  // Elke regel is al afgerond op de cent; optellen in centen, zonder zwevendekommafouten.
  const subtotaal = geldig.reduce((cents, r) => cents + Math.round(r.bedrag!.totaal * 100), 0) / 100;
  // Na korting: op dit bedrag kiest Shopify het verzendtarief (lib/site/verzending.ts).
  const bestelwaarde = Math.max(0, subtotaal - bestelkorting);
  const besparing =
    geldig.reduce((cents, r) => {
      const b = r.bedrag!;
      return cents + Math.round((lineTotal(b.vergelijk ?? b.perEenheid, r.line.quantity) - lineTotal(b.perEenheid, r.line.quantity)) * 100);
    }, 0) / 100;
  return { geldig, subtotaal, bestelwaarde, besparing };
}
