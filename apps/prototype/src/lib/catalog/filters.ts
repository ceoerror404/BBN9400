/**
 * Filters en sortering voor productlijsten — één systeem voor de hele winkel. Puur (geen
 * React). De server berekent per product alle filterwaarden (`derivedFacetValues`, uit de
 * normalisatielaag in ./facet-normalisatie.ts) en past de selectie toe in
 * lib/catalog/listing.ts; de browser krijgt enkel het resultaat.
 *
 * - FACETS = het register: naam, weergave, volgorde van de waarden en logica per filter.
 * - Welke filters een afdeling toont (en in welke volgorde): src/data/filterprofielen.ts.
 * - Een filter toevoegen = één regel in FACETS + de waarde in `product.facets[key]`
 *   (facet-normalisatie.ts) + de sleutel in de profielen waar hij hoort.
 *
 * In de URL staan stabiele ID's, geen labels (?kleur=grijs,wit&prijs=25-50&sorteer=prijs-op):
 * hoofdletters, accenten en leestekens tellen niet (`waardeId`), zodat ook oude links met
 * labels (?kleur=Grijs) blijven werken. Gefilterde lijsten zijn deelbaar en terug-navigeerbaar.
 *
 * Logica: OF binnen één filter, EN tussen filters (zoals Shopify Search & Discovery);
 * filters met `logica: "en"` (Eigenschappen) eisen elke gekozen waarde.
 */
import { MERK_ONDER } from "@/data/merken";
import { isStaal } from "./product";
import { maatTekst } from "./rol";
import type { Product, Variant } from "./types";

/** Een vaste klasse van een getal (prijs, maat…): `value` staat in de URL. */
export type Bucket = { value: string; label: string; min: number; max: number };

export type FacetDef = {
  /** Stabiele sleutel = de URL-parameter. Nooit hernoemen. */
  key: string;
  label: string;
  /** Korte naam voor de snelknop op gsm, als het label te lang is. */
  kort?: string;
  /** In de lade als knoppen naast elkaar in plaats van een lijst met vinkjes: één tik volstaat. */
  knoppen?: boolean;
  /** swatch = met kleurbolletje · list = vinkjes · bucket = vaste klassen (`buckets`) in vaste volgorde. */
  kind: "swatch" | "list" | "bucket";
  buckets?: Bucket[];
  /** Vaste volgorde van de waarden (labels); onbekende waarden komen achteraan. */
  volgorde?: string[];
  /** Overige volgorde: alfabetisch (standaard), meest voorkomend eerst (over de hele lijst, dus stabiel) of op getal. */
  sortering?: "alfabet" | "aantal" | "getal";
  /** "en": elke gekozen waarde moet kloppen (eigenschappen). Standaard "of": één gekozen waarde volstaat. */
  logica?: "of" | "en";
};

export const PRICE_BUCKETS: Bucket[] = [
  { value: "0-25", label: "Tot € 25", min: 0, max: 25 },
  { value: "25-50", label: "€ 25 – € 50", min: 25, max: 50 },
  { value: "50-100", label: "€ 50 – € 100", min: 50, max: 100 },
  { value: "100-250", label: "€ 100 – € 250", min: 100, max: 250 },
  { value: "250-plus", label: "Vanaf € 250", min: 250, max: Infinity },
  { value: "op-aanvraag", label: "Prijs op aanvraag", min: NaN, max: NaN },
];

/** Tapijtmaten op breedte (kleinste zijde of diameter): vaste handelsmaten vallen elk in één klasse (architectuur.md §Datamodel). */
export const MAAT_BUCKETS: Bucket[] = [
  { value: "tot-120", label: "Tot 120 cm breed", min: 0, max: 120 },
  { value: "120-170", label: "120 – 170 cm breed", min: 120, max: 170 },
  { value: "170-240", label: "170 – 240 cm breed", min: 170, max: 240 },
  { value: "240-plus", label: "Vanaf 240 cm breed", min: 240, max: Infinity },
];

/**
 * De gangbare maten van een vloerkleed, in één klik te kiezen. Enkel exacte maten: een kleed van
 * 200 × 280 cm hoort niet bij "200 × 290 cm", dat vindt de klant via de filter op breedte.
 */
export const GANGBARE_MATEN = ["80 × 150 cm", "120 × 170 cm", "160 × 230 cm", "200 × 290 cm", "240 × 340 cm", "Rond", "Loper"];

export const POOLHOOGTE_BUCKETS: Bucket[] = [
  { value: "tot-10", label: "Tot 10 mm", min: 0, max: 10 },
  { value: "10-20", label: "10 – 20 mm", min: 10, max: 20 },
  { value: "20-plus", label: "Vanaf 20 mm", min: 20, max: Infinity },
];

export const STOFBREEDTE_BUCKETS: Bucket[] = [
  { value: "tot-160", label: "Tot 160 cm", min: 0, max: 160 },
  { value: "160-280", label: "160 – 280 cm", min: 160, max: 280 },
  { value: "280-plus", label: "Vanaf 280 cm", min: 280, max: Infinity },
];

export function bucketVoor(buckets: Bucket[], n: number): string | undefined {
  return buckets.find((b) => n >= b.min && n < b.max)?.value;
}

/**
 * Kleurstalen per kleurfamilie, in de volgorde van de kleurfilter (licht → donker, dan meerkleurig).
 * De namen zijn die van de keuzelijst van brunic.kleurfamilie; de filter toont de Nederlandse
 * term (facet-normalisatie.ts: Multicolor → Meerkleurig).
 */
export const SWATCH_COLORS: Record<string, string> = {
  Wit: "#f6f4ef", Ivoor: "#f2ead4", Ecru: "#ece3cf", Beige: "#d8c6a6", Naturel: "#cbb796", Taupe: "#8b7d6b",
  Bruin: "#6c4a2f", Brons: "#8a6a42",
  "Goud/metallic": "linear-gradient(135deg, #8a6a2c, #e9cf7a, #8a6a2c)",
  Geel: "#e3b52b", Oranje: "#d8782c", Rood: "#b3232b", Bordeaux: "#6c1f2d", Roze: "#e5b3bf", Paars: "#6b4f8a",
  Blauw: "#3f5b7d", Turquoise: "#2f9c9a", Groen: "#55703d",
  "Zilver/metallic": "linear-gradient(135deg, #8e8e8c, #e4e4e2, #8e8e8c)",
  Zilver: "#c3c3c1", Grijs: "#9b9a97", Antraciet: "#3b3c3f", Zwart: "#1d1b1a",
  Meerkleurig: "conic-gradient(#d8782c, #3f5b7d, #55703d, #e5b3bf, #d8782c)",
  Multicolor: "conic-gradient(#d8782c, #3f5b7d, #55703d, #e5b3bf, #d8782c)",
};

/** Effen tint voor families die zelf een verloop zijn, als ze maar een deel van een bolletje vullen. */
const EFFEN_DEEL: Record<string, string> = { "Goud/metallic": "#c2a04e", "Zilver/metallic": "#c3c3c1" };

/**
 * Kleurbolletje van een variant: hoofdkleur eerst, dan de accentkleuren. Eén kleur = die kleur;
 * meer kleuren = een verdeeld bolletje (hoofdkleur de linkerhelft, de accenten delen de rechterhelft).
 * Onbekende kleuren tellen niet mee; geen enkele bekende → undefined.
 */
export function kleurStaal(kleuren: string[]): string | undefined {
  const bekend = [...new Set(kleuren)].filter((k) => SWATCH_COLORS[k]);
  if (bekend.length === 0) return undefined;
  // Multicolor is al meerkleurig: accenten erbij maken het niet duidelijker.
  if (bekend.length === 1 || bekend[0] === "Multicolor" || bekend[0] === "Meerkleurig") return SWATCH_COLORS[bekend[0]];
  const delen = bekend.map((k) => EFFEN_DEEL[k] ?? SWATCH_COLORS[k]).filter((c) => c.startsWith("#"));
  if (delen.length === 1) return delen[0];
  const [hoofd, ...accenten] = delen;
  const stap = 50 / accenten.length;
  const stops = [`${hoofd} 0 50%`, ...accenten.map((c, i) => `${c} ${50 + i * stap}% ${50 + (i + 1) * stap}%`)];
  // Vanaf 6 uur met de klok mee: de eerste helft is de linkerhelft.
  return `conic-gradient(from 180deg, ${stops.join(", ")})`;
}

/**
 * Het register. De volgorde hier doet er niet toe: die staat per afdeling in src/data/filterprofielen.ts.
 * Bewust géén filters "Beschikbaarheid" en "Verkocht per": de voorraad wordt in Shopify niet gevolgd
 * (elke variant staat op beschikbaar) en de verkoopeenheid valt bij een deel van de producten terug op
 * "Per stuk" (TODO B08) — een filter erop zou de klant iets beloven dat de data niet waarmaakt.
 */
export const FACETS: FacetDef[] = [
  { key: "categorie", label: "Categorie", kind: "list" },
  { key: "type", label: "Soort", kind: "list" },
  { key: "kleur", label: "Kleur", kind: "swatch", volgorde: Object.keys(SWATCH_COLORS) },
  { key: "motief", label: "Motief", kind: "list", sortering: "aantal" },
  { key: "stijl", label: "Stijl", kind: "list", sortering: "aantal" },
  { key: "prijs", label: "Prijs", kind: "bucket", buckets: PRICE_BUCKETS },
  { key: "merk", label: "Merk", kind: "list" },
  { key: "materiaal", label: "Materiaal", kind: "list", sortering: "aantal" },
  {
    key: "lichtdoorlatendheid",
    label: "Lichtdoorlatendheid",
    kort: "Licht",
    kind: "list",
    volgorde: ["Transparant", "Lichtdoorlatend", "Gesloten", "Lichtdempend (dim-out)", "Verduisterend (black-out)"],
  },
  { key: "afmeting", label: "Maat", kind: "list", volgorde: GANGBARE_MATEN, knoppen: true },
  { key: "maat", label: "Breedte", kind: "bucket", buckets: MAAT_BUCKETS },
  { key: "vorm", label: "Vorm", kind: "list", volgorde: ["Rechthoekig", "Vierkant", "Rond", "Organisch", "Loper"] },
  { key: "look", label: "Uiterlijk", kind: "list", volgorde: ["Planken", "Tegels", "Steen / beton", "Effen / gespikkeld", "Structuur / dessin"] },
  { key: "rolbreedte", label: "Rolbreedte", kind: "list", sortering: "getal" },
  { key: "stofbreedte", label: "Stofbreedte", kind: "bucket", buckets: STOFBREEDTE_BUCKETS },
  { key: "slijtlaag", label: "Slijtlaag", kind: "list", sortering: "getal" },
  { key: "gebruiksklasse", label: "Gebruiksklasse", kind: "list", sortering: "getal" },
  { key: "poolhoogte", label: "Poolhoogte", kind: "bucket", buckets: POOLHOOGTE_BUCKETS },
  { key: "plaatsing", label: "Plaatsing", kind: "list" },
  { key: "ruimte", label: "Ruimte", kind: "list", sortering: "aantal" },
  { key: "eigenschappen", label: "Eigenschappen", kind: "list", sortering: "aantal", logica: "en" },
];

export const FACET_BY_KEY = new Map(FACETS.map((f) => [f.key, f]));

/** Parameters van vroegere filters: uit de URL halen in plaats van ze eindeloos mee te dragen. */
const VERVALLEN_PARAMS = ["beschikbaarheid", "eenheid"];

const ID_CACHE = new Map<string, string>();

/**
 * Stabiele, URL-veilige sleutel van een filterwaarde: "Goud/metallic" → "goud-metallic",
 * "Boråstapeter" → "borastapeter". Hoofdletters en schrijfwijze tellen dus niet mee.
 */
export function waardeId(s: string): string {
  let id = ID_CACHE.get(s);
  if (id === undefined) {
    id = s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    ID_CACHE.set(s, id);
  }
  return id;
}

const idsVan = (waarden: string[] | undefined) => (waarden ?? []).map(waardeId);

/** Oude links naar een submerk: ?merk=desso toont Tarkett (src/data/merken.ts). */
const MERK_ALIAS: Record<string, string> = Object.fromEntries(Object.entries(MERK_ONDER).map(([van, naar]) => [waardeId(van), waardeId(naar)]));

/**
 * Filters die per variant gelden: een product verschijnt als één variant aan al deze filters samen
 * voldoet. "Grijs + 170–240 cm + € 100–250" vindt dus geen tapijt dat enkel in een andere maat grijs is.
 * Ook de rolbreedte: wie op 4 m filtert, komt via de kaart op de variant van 4 m.
 */
export const VARIANT_FACETS = ["kleur", "afmeting", "maat", "vorm", "rolbreedte", "prijs"] as const;
export type VariantFacetKey = (typeof VARIANT_FACETS)[number];
/** Waarde-ID's van een variant per variantfilter. */
export type VariantWaarden = Partial<Record<VariantFacetKey, string[]>>;

const isVariantFacet = (key: string): key is VariantFacetKey => (VARIANT_FACETS as readonly string[]).includes(key);

const prijsKlasse = (v: Variant) => (v.price ? (bucketVoor(PRICE_BUCKETS, v.price.amount.amount) ?? "250-plus") : undefined);

/** Een staal telt niet mee voor de prijs: "tot € 25" gaat over het kleed, niet over zijn staal. */
const teltVoorPrijs = (p: Product, v: Variant) => p.pricing === "fixed" && (!isStaal(v) || p.variants.every(isStaal));

/** De gangbare maat van een variant, als ze er een heeft. */
function gangbareMaat(v: Variant): string | undefined {
  if (isStaal(v)) return undefined;
  const maat = Object.entries(v.options).find(([naam]) => /^(maat|afmeting|formaat)/i.test(naam))?.[1];
  if (!maat) return undefined;
  if (v.vorm && GANGBARE_MATEN.includes(v.vorm)) return v.vorm;
  return GANGBARE_MATEN.find((g) => waardeId(g) === waardeId(maat));
}

const uniek = (w: (string | undefined)[]) => [...new Set(w.filter((x): x is string => Boolean(x)))];

/**
 * Alle filterwaarden van een product. Een product zit in elke prijsklasse waarin een van zijn varianten
 * valt. De rolbreedte komt ook uit de rolmaat zelf: bij behang en bij vasttapijt zonder keuze in breedte
 * staat ze niet bij de opties.
 */
export function derivedFacetValues(p: Product): Record<string, string[]> {
  const klassen = uniek(p.variants.filter((v) => teltVoorPrijs(p, v)).map(prijsKlasse));
  const rol = p.rol?.soort === "vloer" ? p.rol.breedtes : p.rol?.breedteCm ? [p.rol.breedteCm] : [];
  const rolbreedte = uniek([...(p.facets.rolbreedte ?? []), ...rol.map(rolLabel), ...p.variants.map((v) => (v.rolCm ? rolLabel(v.rolCm) : undefined))]);
  const afmeting = uniek(p.variants.map(gangbareMaat));
  return {
    ...p.facets,
    ...(rolbreedte.length ? { rolbreedte } : {}),
    ...(afmeting.length ? { afmeting } : {}),
    prijs: klassen.length ? klassen : ["op-aanvraag"],
  };
}

/** Dezelfde schrijfwijze als in de productgegevens (facet-normalisatie.ts), zodat er één waarde per breedte is. */
const rolLabel = (cm: number) => `${Math.round(cm)} cm`;

/**
 * Filterwaarden per variant, in de volgorde van `p.variants`. Een waarde die enkel op het product staat
 * (bv. een kleurfamilie zonder kleurvariant) geldt voor elke variant: zo blijft de som van de varianten
 * gelijk aan de filterwaarden van het product.
 */
export function variantWaarden(p: Product): VariantWaarden[] {
  const uit: Required<VariantWaarden>[] = p.variants.map((v) => {
    const klasse = teltVoorPrijs(p, v) ? prijsKlasse(v) : undefined;
    return {
      kleur: idsVan(v.kleurfamilies),
      afmeting: idsVan(uniek([gangbareMaat(v)])),
      maat: v.maatKlasse ? [v.maatKlasse] : [],
      vorm: v.vorm ? [waardeId(v.vorm)] : [],
      rolbreedte: v.rolCm ? [waardeId(rolLabel(v.rolCm))] : [],
      prijs: klasse ? [klasse] : [],
    };
  });
  const product = derivedFacetValues(p);
  for (const key of VARIANT_FACETS) {
    const opVariant = new Set(uit.flatMap((w) => w[key]));
    const erfbaar = idsVan(product[key]).filter((id) => !opVariant.has(id));
    if (erfbaar.length) for (const w of uit) w[key] = [...w[key], ...erfbaar];
  }
  return uit;
}

type ActieveVariantFilter = { key: VariantFacetKey; values: string[] };

/** Voldoet deze variant aan al deze filters? OF binnen een filter, EN tussen de filters. */
export function variantVoldoet(w: VariantWaarden, actief: ActieveVariantFilter[]): boolean {
  return actief.every((f) => f.values.some((id) => w[f.key]?.includes(id)));
}

/** De gekozen variantfilters uit een selectie, eventueel zonder één sleutel. */
export function actieveVariantFilters(selection: Selection, behalve?: string): ActieveVariantFilter[] {
  return VARIANT_FACETS.filter((key) => key !== behalve && (selection[key]?.length ?? 0) > 0).map((key) => ({ key, values: selection[key] }));
}

/** Wat de lijstfuncties van een item nodig hebben. */
export type Filterable = {
  id?: string;
  brand?: string;
  /** De foto op de kaart is te klein om vooraan in de lijst te staan (of er is er geen). */
  kleineFoto?: boolean;
  title: string;
  facets: Record<string, string[]>;
  badges: string[];
  createdAt: string;
  popularity: number;
  price: { amount: { amount: number } } | null;
  pricing: "fixed" | "on-request";
  /** Per variant de waarden van de variantfilters. Ontbreekt dit, dan telt het product als geheel. */
  varianten?: { waarden: VariantWaarden }[];
};

/** Gekozen waarde-ID's per filtersleutel. */
export type Selection = Record<string, string[]>;

export const SORTS = [
  { value: "aanbevolen", label: "Aanbevolen" },
  { value: "nieuwste", label: "Nieuwste eerst" },
  { value: "prijs-op", label: "Prijs oplopend" },
  { value: "prijs-af", label: "Prijs aflopend" },
  { value: "naam", label: "Naam (A–Z)" },
] as const;
export type SortKey = (typeof SORTS)[number]["value"];

/** Een sortering in de keuzelijst. De eerste van een lijst is de standaard en staat niet in de URL. */
export type SortOption = { value: string; label: string };

/**
 * `sort` is een waarde uit de sorteringen van de lijst: SORTS, of bij zoeken ZOEK_SORTERINGEN (lib/zoeken).
 *
 * `page` is de eerste getoonde pagina (`?pagina=`), `lastPage` de laatste (`?tot=`). Een pagina
 * heeft haar eigen producten: pagina 2 = product 49 tot 96. "Meer tonen" schuift enkel `lastPage`
 * op, zodat de lijst langer wordt zonder van pagina te wisselen; zonder "meer tonen" zijn ze gelijk.
 */
export type ListState = { selection: Selection; sort: string; offersOnly: boolean; page: number; lastPage: number };

/** Producten per pagina, en per klik op "meer tonen". */
export const PAGE_SIZE = 48;

/** Aantal pagina's van een lijst met `total` producten (minstens één, ook als ze leeg is). */
export const aantalPaginas = (total: number) => Math.max(1, Math.ceil(total / PAGE_SIZE));

/**
 * De paginanummers onder een lijst waarvan pagina `van` tot en met `tot` getoond wordt: de eerste,
 * de laatste, wat getoond wordt en de buren ervan. `null` is een sprong ("…"); waar maar één
 * nummer zou ontbreken, staat dat nummer er gewoon. Korte lijsten tonen alle nummers.
 */
export function paginaNummers(van: number, tot: number, totaal: number, allesTot = 7): (number | null)[] {
  if (totaal <= allesTot) return Array.from({ length: totaal }, (_, i) => i + 1);
  const kern = [1, van - 1, van, tot, tot + 1, totaal].filter((n) => n >= 1 && n <= totaal);
  const rij = [...new Set(kern)].sort((a, b) => a - b);
  const uit: (number | null)[] = [];
  for (const [i, n] of rij.entries()) {
    const gat = i === 0 ? 0 : n - rij[i - 1] - 1;
    if (gat === 1) uit.push(n - 1);
    else if (gat > 1) uit.push(null);
    uit.push(n);
  }
  return uit;
}

export function applyFilters<T extends Filterable>(items: T[], selection: Selection, offersOnly: boolean, exceptKey?: string): T[] {
  const actief = Object.entries(selection)
    .filter(([key, values]) => key !== exceptKey && values.length > 0)
    .map(([key, values]) => ({ key, values, en: FACET_BY_KEY.get(key)?.logica === "en" }));
  const opVariant = actieveVariantFilters(selection, exceptKey);
  return items.filter((p) => {
    if (offersOnly && !p.badges.includes("aanbieding")) return false;
    const perVariant = opVariant.length > 0 && Boolean(p.varianten?.length);
    for (const f of actief) {
      if (perVariant && isVariantFacet(f.key)) continue;
      const pv = idsVan(p.facets[f.key]);
      if (f.en ? !f.values.every((v) => pv.includes(v)) : !f.values.some((v) => pv.includes(v))) return false;
    }
    return !perVariant || p.varianten!.some((v) => variantVoldoet(v.waarden, opVariant));
  });
}

/** De waarden van een filter om te tellen: bij een variantfilter enkel die van de varianten die aan de andere variantfilters voldoen. */
function waardenVoorTelling(p: Filterable, key: string, selection: Selection): string[] {
  const andere = isVariantFacet(key) && p.varianten?.length ? actieveVariantFilters(selection, key) : [];
  if (!andere.length) return idsVan(p.facets[key]);
  return p.varianten!.filter((v) => variantVoldoet(v.waarden, andere)).flatMap((v) => v.waarden[key as VariantFacetKey] ?? []);
}

const priceOf = (p: Filterable) => (p.pricing === "fixed" && p.price ? p.price.amount.amount : null);

/** Zoveel producten met een prijs staan er telkens voor één op aanvraag. */
const GEPRIJSD_PER_AANVRAAG = 7;

const groepeer = <T,>(items: T[], sleutel: (p: T) => string) => {
  const uit = new Map<string, T[]>();
  for (const p of items) {
    const k = sleutel(p);
    const g = uit.get(k);
    if (g) g.push(p);
    else uit.set(k, [p]);
  }
  return uit;
};

/**
 * Meng een reeks: de soorten naar hun aandeel in de hele lijst, en binnen een soort de merken om beurten.
 * `aandeel` = aantal producten per soort in de hele lijst, zodat een soort met weinig producten in deze
 * reeks toch vroeg aan de beurt komt.
 */
function meng<T extends Filterable>(items: T[], aandeel: Map<string, number>): T[] {
  const metPlaats: { p: T; plaats: number; soort: string }[] = [];
  for (const [soort, vanSoort] of groepeer(items, soortVan)) {
    const merken = [...groepeer(vanSoort, (p) => p.brand ?? "").entries()]
      .map(([merk, lijst]) => ({ merk, lijst: lijst.sort((a, b) => b.popularity - a.popularity || (a.id ?? "").localeCompare(b.id ?? "")) }))
      .sort((a, b) => b.lijst.length - a.lijst.length || a.merk.localeCompare(b.merk, "nl"));
    const totaal = aandeel.get(soort) ?? vanSoort.length;
    let n = 0;
    for (let ronde = 0; n < vanSoort.length; ronde++) {
      for (const { lijst } of merken) if (ronde < lijst.length) metPlaats.push({ p: lijst[ronde], soort, plaats: (n++ + 0.5) / totaal });
    }
  }
  return metPlaats.sort((a, b) => a.plaats - b.plaats || a.soort.localeCompare(b.soort, "nl")).map((x) => x.p);
}

const soortVan = (p: Filterable) => p.facets.type?.[0] ?? "";

/**
 * De volgorde "Aanbevolen": wie bovenaan kijkt, ziet meteen wat er allemaal is. Producten met een prijs
 * eerst, op elke achtste plaats één op aanvraag; een te kleine foto komt achteraan. De volgorde hangt enkel
 * van de producten zelf af: elke aanvraag en elke pagina geeft dezelfde.
 */
function aanbevolen<T extends Filterable>(items: T[]): T[] {
  const aandeel = new Map([...groepeer(items, soortVan)].map(([soort, l]) => [soort, l.length]));
  const goed = items.filter((p) => !p.kleineFoto);
  const geprijsd = meng(goed.filter((p) => priceOf(p) !== null), aandeel);
  const opAanvraag = meng(goed.filter((p) => priceOf(p) === null), aandeel);
  const uit: T[] = [];
  let a = 0;
  let b = 0;
  while (a < geprijsd.length || b < opAanvraag.length) {
    uit.push(...geprijsd.slice(a, a + GEPRIJSD_PER_AANVRAAG));
    a += GEPRIJSD_PER_AANVRAAG;
    if (b < opAanvraag.length) uit.push(opAanvraag[b++]);
  }
  const klein = items.filter((p) => p.kleineFoto);
  return [...uit, ...meng(klein.filter((p) => priceOf(p) !== null), aandeel), ...meng(klein.filter((p) => priceOf(p) === null), aandeel)];
}

export function sortItems<T extends Filterable>(items: T[], sort: string): T[] {
  const list = [...items];
  // Producten zonder prijs (op aanvraag) altijd achteraan bij prijssortering.
  const byPrice = (dir: 1 | -1) => (a: T, b: T) => {
    const pa = priceOf(a);
    const pb = priceOf(b);
    if (pa === null && pb === null) return 0;
    if (pa === null) return 1;
    if (pb === null) return -1;
    return (pa - pb) * dir;
  };
  switch (sort) {
    // Zoeken: de volgorde van Shopify Search blijft zoals ze is.
    case "relevantie":
      return list;
    case "nieuwste":
      return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    case "prijs-op":
      return list.sort(byPrice(1));
    case "prijs-af":
      return list.sort(byPrice(-1));
    case "naam":
      return list.sort((a, b) => a.title.localeCompare(b.title, "nl"));
    default:
      return aanbevolen(list);
  }
}

/**
 * `value` = waarde-ID (in de URL), `label` = wat de klant leest. `count` ontbreekt als er geen
 * aantal is dat met de kaarten in de lijst klopt (zoeken): dan toont de filter er geen.
 */
export type FacetOption = { value: string; label: string; count?: number; swatch?: string };
export type FacetGroup = { def: FacetDef; options: FacetOption[] };

const getal = (s: string) => Number(s.match(/\d+(?:[.,]\d+)?/)?.[0].replace(",", ".") ?? NaN);

function sorteerOpties(def: FacetDef, options: FacetOption[], universum: Map<string, { label: string; n: number }>): FacetOption[] {
  const alfabet = (a: FacetOption, b: FacetOption) => a.label.localeCompare(b.label, "nl");
  if (def.buckets) {
    const order = def.buckets.map((b) => b.value);
    return options.sort((a, b) => order.indexOf(a.value) - order.indexOf(b.value));
  }
  if (def.volgorde) {
    const plaats = (o: FacetOption) => {
      const i = def.volgorde!.indexOf(o.label);
      return i === -1 ? Infinity : i;
    };
    return options.sort((a, b) => plaats(a) - plaats(b) || alfabet(a, b));
  }
  if (def.sortering === "aantal") return options.sort((a, b) => (universum.get(b.value)?.n ?? 0) - (universum.get(a.value)?.n ?? 0) || alfabet(a, b));
  if (def.sortering === "getal") {
    // Op de waarde uit de gegevens: het label kan een andere eenheid hebben ("53 cm" naast "4 m").
    const n = (o: FacetOption) => getal(universum.get(o.value)?.label ?? o.label);
    return options.sort((a, b) => n(a) - n(b) || alfabet(a, b));
  }
  return options.sort(alfabet);
}

/**
 * Beschikbare waarden per filter met aantallen, in de volgorde van `keys` (het filterprofiel).
 * De telling van een OF-filter houdt rekening met de ándere actieve filters (zo ziet u wat een
 * extra keuze oplevert); bij een EN-filter ook met de eigen keuzes. Waarden zonder resultaat
 * verdwijnen, gekozen waarden blijven altijd staan. Een filter verschijnt enkel als hij de lijst
 * kan verkleinen — één waarde die elk product heeft, helpt niemand.
 */
export function facetGroups<T extends Filterable>(
  items: T[],
  selection: Selection,
  offersOnly: boolean,
  labels: FacetLabelMap = {},
  keys: readonly string[] = FACETS.map((f) => f.key),
): FacetGroup[] {
  const out: FacetGroup[] = [];
  for (const key of keys) {
    const def = FACET_BY_KEY.get(key);
    if (!def) continue;
    const chosen = selection[key] ?? [];

    // Over de hele (ongefilterde) lijst: schrijfwijze per ID en hoe vaak de waarde voorkomt.
    const universum = new Map<string, { label: string; n: number }>();
    for (const p of items) {
      for (const v of new Set(p.facets[key] ?? [])) {
        const id = waardeId(v);
        const u = universum.get(id);
        if (u) u.n++;
        else universum.set(id, { label: v, n: 1 });
      }
    }
    const nuttig = [...universum.values()].some((u) => u.n < items.length);
    if (!nuttig && chosen.length === 0) continue;

    const base = applyFilters(items, selection, offersOnly, def.logica === "en" ? undefined : key);
    const counts = new Map<string, number>();
    for (const p of base) for (const id of new Set(waardenVoorTelling(p, key, selection))) counts.set(id, (counts.get(id) ?? 0) + 1);
    for (const v of chosen) if (!counts.has(v)) counts.set(v, 0);
    // Na een keuze kan een filter geen enkele waarde meer hebben: dan geen lege knop tonen.
    if (counts.size === 0) continue;

    const options: FacetOption[] = [...counts.entries()].map(([value, count]) => {
      const label = labelFor(key, value, labels, universum.get(value)?.label);
      return { value, count, label, swatch: def.kind === "swatch" ? SWATCH_COLORS[label] : undefined };
    });
    out.push({ def, options: sorteerOpties(def, options, universum) });
  }
  return out;
}

/** Optionele labels per filter (bv. categorie-slug → naam). */
export type FacetLabelMap = Record<string, Record<string, string>>;

/** Label van een waarde-ID: opgegeven label, klasse (prijs, maat…), de schrijfwijze uit de data, anders het ID. */
export function labelFor(key: string, value: string, labels: FacetLabelMap = {}, uitData?: string): string {
  // "400 cm" leest de klant als "4 m", zoals op de kaart en de productpagina.
  if (key === "rolbreedte") {
    const cm = getal(uitData ?? value);
    if (cm > 0) return maatTekst(cm);
  }
  return labels[key]?.[value] ?? FACET_BY_KEY.get(key)?.buckets?.find((b) => b.value === value)?.label ?? uitData ?? value;
}

/* ---------------- URL ⇄ toestand ---------------- */

const LIST_PARAMS = new Set(["sorteer", "pagina", "tot", "aanbieding", ...VERVALLEN_PARAMS, ...FACETS.map((f) => f.key)]);

/** Een paginanummer uit de URL; alles wat geen geheel getal vanaf 1 is, geeft `anders`. */
const paginaUit = (raw: string | null, anders: number) => Math.max(anders, Number.parseInt(raw ?? "", 10) || anders);

/** `sorts`: de sorteringen van de lijst, de standaard eerst. */
export function parseListState(params: URLSearchParams, sorts: readonly SortOption[] = SORTS): ListState {
  const selection: Selection = {};
  for (const def of FACETS) {
    const raw = params.get(def.key);
    if (raw) {
      // ID's, maar ook labels (oude links, ?categorie=Behang): waardeId maakt er hetzelfde van.
      const vals = [...new Set(raw.split(",").map(waardeId).filter(Boolean).map((v) => (def.key === "merk" ? (MERK_ALIAS[v] ?? v) : v)))];
      if (vals.length) selection[def.key] = vals;
    }
  }
  const sortRaw = params.get("sorteer");
  const sort = sorts.find((s) => s.value === sortRaw)?.value ?? sorts[0].value;
  const page = paginaUit(params.get("pagina"), 1);
  // "Meer tonen" kan enkel verder gaan dan de eerste pagina, nooit terug.
  const lastPage = paginaUit(params.get("tot"), page);
  return { selection, sort, offersOnly: params.get("aanbieding") === "1", page, lastPage };
}

/**
 * Bouwt de querystring; parameters die niet van de lijst zijn (bv. ?q=) blijven staan.
 * `eigen`: voor een lijst met andere filters of sorteringen dan het register (zoeken): haar
 * filtersleutels, en de sortering die niet in de URL hoeft.
 */
export function serializeListState(state: ListState, current?: URLSearchParams, eigen: { keys?: readonly string[]; standaardSort?: string } = {}): string {
  const params = new URLSearchParams();
  const vanLijst = new Set([...LIST_PARAMS, ...(eigen.keys ?? [])]);
  if (current) for (const [k, v] of current.entries()) if (!vanLijst.has(k)) params.set(k, v);
  // Vaste volgorde, zodat dezelfde keuze altijd dezelfde URL geeft: eerst het register, dan de eigen sleutels.
  const sleutels = [...FACETS.map((f) => f.key), ...(eigen.keys ?? []).filter((k) => !FACET_BY_KEY.has(k)).sort()];
  for (const key of sleutels) {
    const vals = state.selection[key];
    if (vals && vals.length) params.set(key, vals.join(","));
  }
  if (state.offersOnly) params.set("aanbieding", "1");
  if (state.sort !== (eigen.standaardSort ?? "aanbevolen")) params.set("sorteer", state.sort);
  if (state.page > 1) params.set("pagina", String(state.page));
  if (state.lastPage > state.page) params.set("tot", String(state.lastPage));
  const s = params.toString();
  return s ? `?${s}` : "";
}

export function activeFilterCount(state: ListState): number {
  return Object.values(state.selection).reduce((n, v) => n + v.length, 0) + (state.offersOnly ? 1 : 0);
}
