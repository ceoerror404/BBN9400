/**
 * Productfeed voor Google Merchant Center (RSS 2.0 met de g:-velden), op /feeds/google.xml.
 *
 * Waarom een eigen feed: de Shopify-app "Google & YouTube" stuurt productlinks naar het
 * Shopify-domein (brunic-store.myshopify.com/products/…). Deze winkel is headless: daar staat
 * geen productpagina, en Google keurt enkel links op het domein van de site goed. Shopify
 * verwijst headless winkels daarom zelf naar een eigen feed (shopify.dev › Hydrogen › go-live).
 *
 * De feed komt uit dezelfde momentopname als de site: prijs, foto en beschikbaarheid zijn dus
 * altijd die van de productpagina waar de link naartoe gaat.
 *
 * Wat erin staat: één item per variant die de klant online kan kopen. Niet: producten met
 * prijs op aanvraag (etalage of € 0), producten die via een offerte gaan, producten zonder foto en stalen.
 * Verzendkosten staan er bewust niet in: de kassa rekent ze per bestelling (Shopify › Markets),
 * ze worden één keer ingesteld in Merchant Center.
 */
import type { CategoryNode, Product, SalesUnit, Variant } from "@/lib/catalog/types";
import { imagesForVariant, isIndexable, isStaal, kleurOptie, m2PerDoos, variantLabel, viaOfferte } from "@/lib/catalog/product";
import { normalize } from "@/lib/catalog/tekst";
import { routes } from "@/lib/routes";
import { SITE } from "./config";
import { absoluteUrl, productKern } from "./seo";

/** Grenzen van Google: titel 150 tekens, beschrijving 5.000. De beschrijving blijft korter om de feed licht te houden. */
const MAX_TITEL = 150;
const MAX_BESCHRIJVING = 1500;
const MAX_EXTRA_FOTOS = 5;

/**
 * Eenheidsprijs: `maat` = wat de klant voor de prijs krijgt (g:unit_pricing_measure), `basis` = de
 * eenheid waarin Google de prijs omrekent (g:unit_pricing_base_measure). In de eenheden die Google kent.
 */
type Eenheidsprijs = { maat: string; basis: string };
const EENHEIDSPRIJS: Partial<Record<SalesUnit, Eenheidsprijs>> = {
  meter: { maat: "1 m", basis: "1 m" },
  m2: { maat: "1 sqm", basis: "1 sqm" },
};

export type FeedItem = {
  id: string;
  groep?: string;
  titel: string;
  beschrijving: string;
  link: string;
  foto: string;
  extraFotos: string[];
  beschikbaar: boolean;
  /** Gewone prijs; bij een aanbieding de doorstreepte prijs. */
  prijs: number;
  actieprijs?: number;
  merk?: string;
  categorie?: string;
  kleur?: string;
  maat?: string;
  materiaal?: string;
  eenheidsmaat?: string;
  eenheidsbasis?: string;
};

/** Tekens die XML 1.0 niet toelaat (stuurtekens uit geplakte leveranciersteksten). */
const ONGELDIG_IN_XML = /[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu;

export function xml(tekst: string): string {
  return tekst
    .replace(ONGELDIG_IN_XML, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/** Inkorten op een woordgrens, zonder los leesteken op het einde. */
function kort(tekst: string, max: number): string {
  if (tekst.length <= max) return tekst;
  const stuk = tekst.slice(0, max - 1);
  const spatie = stuk.lastIndexOf(" ");
  return `${stuk.slice(0, spatie > max * 0.6 ? spatie : stuk.length).replace(/[\s,;:.–-]+$/, "")}…`;
}

/** Een variant die online te koop is: het product heeft een vaste prijs, de variant ook, en het is geen staal. */
export function inFeed(p: Product, v: Variant): boolean {
  return p.pricing === "fixed" && !viaOfferte(p) && isIndexable(p) && Boolean(v.price && v.price.amount.amount > 0) && !isStaal(v);
}

function beschrijving(p: Product, naam: string): string {
  const eigen = p.description.replace(/\s+/g, " ").trim();
  // Kenmerken erbij: bij veel producten is de leverancierstekst kort, en Google zoekt ook in deze tekst.
  const kenmerken = [...p.specs, ...p.dimensions]
    .filter((s) => s.label !== "Merk" && s.label !== "Verkoopeenheid")
    .slice(0, 8)
    .map((s) => `${s.label}: ${s.value}`)
    .join("; ");
  const tekst = [eigen || `${naam}.`, kenmerken].filter(Boolean).join(" ");
  return kort(tekst, MAX_BESCHRIJVING);
}

/** De items van één product. `pad` = de categorieën van afdeling tot eindcategorie (g:product_type). */
export function feedItems(p: Product, pad: Pick<CategoryNode, "name">[]): FeedItem[] {
  const varianten = p.variants.filter((v) => inFeed(p, v));
  if (varianten.length === 0) return [];

  const kern = productKern(p);
  const naam = p.brand && !normalize(kern).includes(normalize(p.brand)) ? `${kern} ${p.brand}` : kern;
  const tekst = beschrijving(p, naam);
  const kleur = kleurOptie(p);
  const maat = p.options.find((o) => o !== kleur && /maat|afmeting|breedte/i.test(o.name));
  const perDoos = varianten[0].price!.unit === "doos" ? m2PerDoos(p) : null;
  // Eén link per variant: de productpagina opent dan op die kleur of maat, met haar prijs.
  const meerdere = p.variants.length > 1;

  return varianten.map((v) => {
    const prijs = v.price!;
    const label = variantLabel(v);
    const fotos = [...new Set(imagesForVariant(p, v).map((i) => i.src))];
    // Per doos: de doosprijs, met de m² per doos erbij zodat Google de prijs per m² kan tonen.
    const eenheid: Eenheidsprijs | undefined = EENHEIDSPRIJS[prijs.unit] ?? (perDoos ? { maat: `${perDoos} sqm`, basis: "1 sqm" } : undefined);
    return {
      id: v.id,
      ...(varianten.length > 1 ? { groep: p.id } : {}),
      titel: kort(label && !normalize(naam).includes(normalize(label)) ? `${naam} – ${label}` : naam, MAX_TITEL),
      beschrijving: tekst,
      link: absoluteUrl(routes.product(p.slug, meerdere ? v.id : undefined)),
      foto: fotos[0],
      extraFotos: fotos.slice(1, 1 + MAX_EXTRA_FOTOS),
      beschikbaar: v.availability !== "uitverkocht",
      prijs: prijs.compareAt?.amount ?? prijs.amount.amount,
      ...(prijs.compareAt ? { actieprijs: prijs.amount.amount } : {}),
      merk: p.brand,
      categorie: pad.map((c) => c.name).join(" > ") || undefined,
      // De kleurfamilie ("Grijs") zegt een koper meer dan de kleurcode van de leverancier ("110"); die staat in de titel.
      kleur: v.kleurfamilies?.slice(0, 3).join("/") || undefined,
      maat: maat ? v.options[maat.name] : undefined,
      materiaal: p.facets.materiaal?.[0],
      ...(eenheid ? { eenheidsmaat: eenheid.maat, eenheidsbasis: eenheid.basis } : {}),
    };
  });
}

const bedrag = (euro: number) => `${euro.toFixed(2)} EUR`;

const veld = (naam: string, waarde: string | undefined) => (waarde ? `<g:${naam}>${xml(waarde)}</g:${naam}>` : "");

export function itemXml(i: FeedItem): string {
  return [
    "<item>",
    veld("id", i.id),
    veld("item_group_id", i.groep),
    veld("title", i.titel),
    veld("description", i.beschrijving),
    veld("link", i.link),
    veld("image_link", i.foto),
    ...i.extraFotos.map((f) => veld("additional_image_link", f)),
    veld("availability", i.beschikbaar ? "in_stock" : "out_of_stock"),
    veld("price", bedrag(i.prijs)),
    veld("sale_price", i.actieprijs === undefined ? undefined : bedrag(i.actieprijs)),
    veld("unit_pricing_measure", i.eenheidsmaat),
    veld("unit_pricing_base_measure", i.eenheidsbasis),
    veld("condition", "new"),
    veld("brand", i.merk),
    veld("product_type", i.categorie),
    veld("color", i.kleur),
    veld("size", i.maat),
    veld("material", i.materiaal),
    "</item>",
  ]
    .filter(Boolean)
    .join("\n");
}

export const FEED_KOP = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>${xml(SITE.name)}</title>
<link>${xml(SITE.url)}</link>
<description>${xml(SITE.description)}</description>
`;

export const FEED_VOET = `</channel>
</rss>
`;
