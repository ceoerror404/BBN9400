/**
 * Productlijst op de server (B11): filteren, sorteren, facettellingen en paginering gebeuren
 * hier, op de volledige lijst in het geheugen. De browser krijgt enkel de getoonde producten
 * en de filtergroepen met hun aantallen — niet meer de hele categorie.
 *
 * De toestand staat in de URL (?kleur=…&sorteer=…&pagina=2); een filterklik navigeert
 * client-side en de pagina rendert opnieuw op de server.
 *
 * Paginering: `?pagina=N` is pagina N met haar eigen PAGE_SIZE producten (pagina 2 = product 49
 * tot 96). Die pagina's zijn gewone links onder de lijst, want een zoekmachine klikt niet op "meer
 * tonen". "Meer tonen" verlengt de lijst vanaf de huidige pagina met `?tot=M`.
 */
import { FILTERPROFIEL_GEMENGD, filterProfielVoorSlug } from "@/data/filterprofielen";
import {
  aantalPaginas,
  actieveVariantFilters,
  applyFilters,
  facetGroups,
  PAGE_SIZE,
  parseListState,
  SORTS,
  sortItems,
  variantVoldoet,
  waardeId,
  type FacetGroup,
  type FacetLabelMap,
  type ListState,
  type Selection,
  type SortOption,
} from "./filters";
import { BIJZONDERE_VORM } from "./product";
import { isKleineFoto, kiesToon, liefstVerkoopbaar, staalPrijs, type CardProduct, type ListingItem, type VariantKaart } from "./view";

export type ListingData = {
  /** De getoonde producten na filter + sortering: die van pagina `state.page` tot en met `state.lastPage`. */
  items: CardProduct[];
  /**
   * Aantal producten na filters (vóór paginering). `null` = niet gekend: bij zoeken geeft Shopify
   * geen aantal dat met de kaarten klopt (lib/zoeken/zoeken.ts). De lijst toont dan geen totaal.
   */
  total: number | null;
  /** Komen er na de getoonde producten nog meer? */
  hasMore: boolean;
  /** De lijst stopt aan de grens van de bron (Shopify Search geeft hoogstens 1000 resultaten), niet aan het einde van de resultaten. */
  afgekapt?: boolean;
  groups: FacetGroup[];
  /**
   * Enkel filters van het profiel: een filter die niet getoond wordt, filtert ook niet.
   * De pagina's zijn die van de lijst zelf: wie voorbij het einde vraagt, krijgt de laatste.
   */
  state: ListState;
  /** Zijn er producten met een actieprijs in de (ongefilterde) lijst? */
  hasOffers: boolean;
  /** De sorteringen van deze lijst, de standaard eerst. Zonder: SORTS (lib/catalog/filters.ts). */
  sorts?: SortOption[];
};

export type SearchParamsRecord = Record<string, string | string[] | undefined>;

export function toUrlParams(sp: SearchParamsRecord): URLSearchParams {
  const out = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (Array.isArray(v)) v.forEach((x) => out.append(k, x));
    else if (v !== undefined) out.set(k, v);
  }
  return out;
}

/** Het adres van pagina `n` van een ongefilterde lijst; pagina 1 is het adres zonder parameter. */
export const paginaPad = (pad: string, n: number) => (n > 1 ? `${pad}?pagina=${n}` : pad);

/**
 * Waar een lijst-URL thuishoort voor een zoekmachine (categorie- en merkpagina's).
 *
 * - `pagina`: de pagina van de ongefilterde lijst waar deze URL bij hoort; de canonical wijst
 *   daarnaar (`paginaPad`). Een gefilterde of gesorteerde lijst hoort bij pagina 1. Het nummer komt
 *   uit de URL: of die pagina bestaat, weet enkel de lijst zelf (`aantalPaginas`).
 * - `indexeerbaar`: enkel het adres zonder parameters en `?pagina=N` zonder iets erbij. Al de rest
 *   (filters, sortering, "meer tonen", `?weergave=`, een slordig geschreven nummer) is `noindex`:
 *   geen facet-explosie in de index (architectuur.md §Filters).
 */
export function lijstIndex(sp: SearchParamsRecord): { pagina: number; indexeerbaar: boolean } {
  const state = parseListState(toUrlParams(sp));
  const ongefilterd = Object.keys(state.selection).length === 0 && state.sort === SORTS[0].value && !state.offersOnly;
  const pagina = ongefilterd ? state.page : 1;
  const sleutels = Object.keys(sp);
  const enkelPagina = sleutels.length === 1 && pagina > 1 && sp.pagina === String(pagina);
  return { pagina, indexeerbaar: sleutels.length === 0 || enkelPagina };
}

/** Wat enkel de server nodig heeft (filteren, sorteren, toonvariant kiezen): niet naar de browser. */
const ENKEL_SERVER = ["facets", "createdAt", "popularity", "varianten", "kleuren", "standaardId", "kleineFoto"] as const;

function voorBrowser(item: ListingItem): CardProduct {
  const kaart: Partial<ListingItem> = { ...item };
  for (const k of ENKEL_SERVER) delete kaart[k];
  return kaart as CardProduct;
}

/**
 * De toonvariant van een kaart in een gefilterde lijst: beeld, hoverbeeld, prijs, stalen en link komen
 * allemaal uit de variant die aan de gekozen filters voldoet. Het beeld is altijd het eerste beeld op
 * de productpagina van die variant. Elk staal werkt op dezelfde manier, met zijn eigen variant.
 * Zonder variantfilter blijft de kaart zoals ze is.
 *
 * `vormLijst`: de lijst gaat over één vorm (categorie Rond, Speciale vormen), ook zonder vormfilter.
 */
function metToonvariant(item: ListingItem, selection: Selection, vormLijst: string | undefined): ListingItem {
  const actief = actieveVariantFilters(selection);
  const vormId = vormLijst ? waardeId(vormLijst) : undefined;
  if (actief.length === 0 && !vormId) return item;

  const voldoet = item.varianten.filter((v) => variantVoldoet(v.waarden, actief));
  const inLijstVorm = (v: VariantKaart) => !vormId || Boolean(v.waarden.vorm?.includes(vormId));
  const inVorm = voldoet.filter(inLijstVorm);
  const kandidaten = inVorm.length ? inVorm : voldoet;
  if (kandidaten.length === 0) return item;

  // Wie geen vorm koos, krijgt liefst een gewone maat, ook als een ronde goedkoper is of eerst staat.
  const vormGekozen = Boolean(vormId || selection.vorm?.length);
  const bijzonder = (v: VariantKaart) => !vormGekozen && BIJZONDERE_VORM.has(v.vorm ?? "");
  const standaard = item.varianten.find((v) => v.id === (item.variantId ?? item.standaardId));
  const kies = (lijst: VariantKaart[]) => kiesToon(lijst, standaard, vormGekozen);

  const perKleur = new Map<string | undefined, VariantKaart[]>();
  for (const v of liefstVerkoopbaar(kandidaten)) perKleur.set(v.kleur, [...(perKleur.get(v.kleur) ?? []), v]);
  // De beste kleur: eerst een foto in de gekozen vorm, dan het beste eerste beeld, dan een gewone maat, dan de kleur van de standaardvariant.
  const score = (v: VariantKaart) => (vormGekozen && !v.beeldInVorm ? 100 : 0) + v.trede * 10 + (bijzonder(v) ? 5 : 0) + (v.kleur === standaard?.kleur ? 0 : 1);
  const { variant: toon, vanaf } = [...perKleur.values()].map(kies).reduce((a, b) => (score(b.variant) < score(a.variant) ? b : a));
  const opBreedte = Boolean(selection.rolbreedte?.length);
  const bewaartKleur = opBreedte && Boolean(item.kiestBreedte);
  const kaart = { price: toon.price ?? item.price, fromPrice: vanaf, prijsMaat: toon.price ? toon.maat : undefined };

  // De kleur van de kaart en de gekozen kleuren vooraan: de kaart toont er maar vier.
  const gekozen = new Set(kandidaten.map((v) => v.kleur));
  const plaats = (waarde: string) => (waarde === toon.kleur ? 0 : gekozen.has(waarde) ? 1 : 2);
  const stalen = [...item.kleuren].sort((a, b) => plaats(a.value) - plaats(b.value));

  // Een staal in een andere kleur blijft zo dicht mogelijk bij de keuze: eerst de kleurfilter loslaten, dan de andere filters.
  const zonderKleur = actieveVariantFilters(selection, "kleur");
  const voorKleur = (waarde: string) => {
    const vanKleur = item.varianten.filter((v) => v.kleur === waarde);
    const inFilter = vanKleur.filter((v) => variantVoldoet(v.waarden, actief));
    const andereFilters = vanKleur.filter((v) => variantVoldoet(v.waarden, zonderKleur));
    const lijst = [inFilter.filter(inLijstVorm), inFilter, andereFilters.filter(inLijstVorm), andereFilters, vanKleur.filter(inLijstVorm), vanKleur].find((l) => l.length);
    return lijst ? kies(lijst) : undefined;
  };

  return {
    ...item,
    ...kaart,
    // Wie op rolbreedte filtert, komt op die breedte uit: de variant dan altijd meegeven, want zonder staat de breedte nog open.
    variantId: opBreedte || toon.id !== item.standaardId ? toon.id : undefined,
    kiestBreedte: opBreedte ? undefined : item.kiestBreedte,
    ...(bewaartKleur ? { bewaarId: item.kleuren.find((k) => k.value === toon.kleur)?.variantId ?? item.standaardId } : {}),
    image: toon.beeld ?? item.image,
    hoverImage: toon.hover,
    kleineFoto: isKleineFoto(toon),
    availability: toon.availability,
    swatches: item.swatches.length
      ? stalen.slice(0, 4).map(({ value, naam, swatch, image, variantId }) => {
          const staal = voorKleur(value);
          return {
            value,
            ...(naam ? { naam } : {}),
            ...(swatch ? { swatch } : {}),
            image: staal?.variant.beeld ? { src: staal.variant.beeld.src, alt: "" } : image,
            variantId: staal?.variant.id ?? variantId,
            ...(bewaartKleur ? { bewaarId: variantId } : {}),
            ...(staal && staal.variant !== toon ? staalPrijs(staal, kaart) : {}),
          };
        })
      : [],
  };
}

/** Enkel waarden die in deze lijst voorkomen: een tikfout of een oude link in het adres geeft anders een lege lijst met een onleesbare keuze. */
function bestaandeKeuze(all: ListingItem[], keuze: [string, string[]][]): Selection {
  const uit: Selection = {};
  for (const [key, waarden] of keuze) {
    const bestaat = new Set(all.flatMap((i) => i.facets[key] ?? []).map(waardeId));
    const geldig = waarden.filter((w) => bestaat.has(w));
    if (geldig.length) uit[key] = geldig;
  }
  return uit;
}

/** Vanaf dit aandeel is een lijst uit meerdere afdelingen er eigenlijk een van één afdeling. */
const HOOFDZAKELIJK = 0.8;

/**
 * Zonder opgegeven profiel (een merk, een zoekopdracht, aanbiedingen):
 * - alles uit één afdeling → de filters van die afdeling;
 * - koos de klant één afdeling, of komt minstens 80% uit één afdeling → Categorie, dan de filters van die afdeling;
 * - anders de gemengde filters.
 * Een filter die al gekozen is, blijft altijd staan: anders verdwijnt een keuze zonder dat de klant iets deed.
 */
function profielVan(all: ListingItem[], selection: Selection): readonly string[] {
  const telling = new Map<string, number>();
  for (const i of all) for (const c of i.facets.categorie ?? []) telling.set(c, (telling.get(c) ?? 0) + 1);
  const [grootste, n = 0] = [...telling].sort((a, b) => b[1] - a[1])[0] ?? [];
  const gekozen = selection.categorie?.length === 1 ? selection.categorie[0] : undefined;
  const afdeling = gekozen ?? (n >= all.length * HOOFDZAKELIJK ? grootste : undefined);
  const basis = telling.size === 1 ? filterProfielVoorSlug(grootste) : afdeling ? ["categorie", ...filterProfielVoorSlug(afdeling)] : FILTERPROFIEL_GEMENGD;
  return [...new Set([...basis, ...Object.keys(selection)])];
}

/**
 * `vorm`: de lijst gaat over één vorm (categorie Rond, Speciale vormen). Anders telt een vormfilter met één waarde.
 * `profiel`: de filters en hun volgorde (src/data/filterprofielen.ts).
 * `sorts`: de sorteringen, de standaard eerst (zoeken begint met Relevantie: de volgorde van `all`).
 */
export function buildListing(
  all: ListingItem[],
  searchParams: SearchParamsRecord,
  labels: FacetLabelMap = {},
  vorm?: string,
  profiel?: readonly string[],
  sorts: readonly SortOption[] = SORTS,
): ListingData {
  const parsed = parseListState(toUrlParams(searchParams), sorts);
  const keys = profiel ?? profielVan(all, parsed.selection);
  const selection = bestaandeKeuze(all, Object.entries(parsed.selection).filter(([k]) => keys.includes(k)));
  // Eerst de toonvariant, dan sorteren: "prijs oplopend" volgt de prijs die op de kaart staat.
  const filtered = sortItems(applyFilters(all, selection, parsed.offersOnly).map((i) => metToonvariant(i, selection, vorm)), parsed.sort);
  // Voorbij het einde (een oude link, een filter die de lijst inkort): de laatste pagina die bestaat.
  const paginas = aantalPaginas(filtered.length);
  const page = Math.min(parsed.page, paginas);
  const lastPage = Math.min(Math.max(parsed.lastPage, page), paginas);
  const state: ListState = { ...parsed, selection, page, lastPage };
  const items = filtered.slice((page - 1) * PAGE_SIZE, lastPage * PAGE_SIZE).map(voorBrowser);
  return {
    items,
    total: filtered.length,
    hasMore: lastPage < paginas,
    groups: facetGroups(all, selection, state.offersOnly, labels, keys),
    state,
    hasOffers: all.some((i) => i.badges.includes("aanbieding")),
    ...(sorts === SORTS ? {} : { sorts: [...sorts] }),
  };
}
