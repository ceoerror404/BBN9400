/**
 * Zoeken met Shopify Search (Storefront API: `search` en `predictiveSearch`). Enkel serverzijdig.
 *
 * Shopify bepaalt de volgorde: de doorzochte velden, tikfouten, woordvormen en de boosts uit de app
 * Search & Discovery. Het bepaalt ook wat er gevonden wordt, met één uitzondering: is de zoekterm een
 * afdeling, merk of productsoort van de site ("tapijten", "tarkett"), eventueel met een kenmerk erbij
 * ("blauw behang"), dan staat er de lijst van de site zelf (eigenLijst in ./wegen.ts). Naast de producten
 * staan de afdelingen en diensten die bij de zoekterm horen.
 *
 * De filters en de andere sorteringen zijn die van de site (lib/catalog/listing.ts), op de gevonden
 * producten: dezelfde namen, waarden en aantallen als op een categoriepagina (27/12/2026). Vroeger kwamen
 * ze van Shopify, met andere namen ("Kleurfamilie", "Lengte (cm)") en zonder Merk, Soort of aantallen.
 *
 * Wat Shopify teruggeeft zijn product-ID's. De kaart (beeld, prijs per eenheid, "op aanvraag",
 * samengevoegde ontwerpen) komt uit de catalogus van de site, dezelfde als op elke andere lijst.
 * Een product dat Shopify vindt maar dat niet op de site staat (geen gekoppelde collectie, of
 * nieuwer dan de momentopname), valt weg: het zou ook geen productpagina hebben.
 *
 * Aantallen: Shopify geeft hoogstens 1000 resultaten per zoekopdracht. Komt een andere zoekterm daaraan, dan
 * is het echte totaal niet gekend: de lijst en de filterwaarden tonen dan geen aantal.
 *
 * docs/zoeken.md beschrijft de werking, de verschillen met de vroegere zoekfunctie en wat in de
 * Shopify-admin ingesteld wordt.
 */
import { SHOPIFY_HOOFDCOLLECTIE } from "@/data/shopify-bron";
import { SORTS, type SortOption } from "@/lib/catalog/filters";
import { buildListing, type ListingData, type SearchParamsRecord } from "@/lib/catalog/listing";
import { catalog } from "@/lib/catalog/repository";
import { ancestry, type CategoryTree } from "@/lib/catalog/tree";
import type { Product } from "@/lib/catalog/types";
import { facetLabelsFor, kaartVan, toListingItem, type CardProduct } from "@/lib/catalog/view";
import { routes } from "@/lib/routes";
import { storefront, type StorefrontOpties } from "@/lib/shopify/storefront";
import { paginaVanShopify, type Paginasuggestie } from "./paginas";
import { bedoeldeTerm, eigenLijst, exacteTitelEerst, genoemdeLijst, uniek, wegenVoor, type Categoriesuggestie, type OpMaat, type Wegen } from "./wegen";

/** Shopify Search geeft hoogstens zoveel resultaten, ook bij het pagineren, en telt niet verder. */
const MAX_SHOPIFY = 1000;
/** Het grootste aantal dat Shopify per verzoek geeft. We vragen enkel ID's, dus dat blijft licht. */
const PER_VERZOEK = 250;
const TIMEOUT_MS = 8000;
/** Suggesties in het zoekveld. */
const MAX_SUGGESTIES = 6;
/** Zoveel producten staan er hoogstens op de eerste rij van de resultaten. */
const EERSTE_RIJ = 4;
/** Zo lang blijft een resultaat in het geheugen: een filterklik zoekt dan niet opnieuw bij Shopify. */
const BEWAAR_MS = 5 * 60 * 1000;
const MAX_BEWAARD = 200;
export const MAX_ZOEKTERM = 120;

/** De eerste is de standaard: de volgorde van Shopify Search. Daarna de sorteringen van elke andere lijst. */
export const ZOEK_SORTERINGEN: SortOption[] = [{ value: "relevantie", label: "Relevantie" }, ...SORTS.filter((s) => s.value !== "aanbevolen")];

/**
 * De zoekterm zoals hij naar Shopify gaat. Een dubbelepunt is in Shopify zoeksyntaxis ("veld:waarde")
 * en schakelt de tikfoutcorrectie uit; een klant die "kleur: 110" plakt, bedoelt gewone woorden.
 */
export function zoekterm(ruw: string | string[] | undefined): string {
  return String((Array.isArray(ruw) ? ruw[0] : ruw) ?? "")
    .replace(/:/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_ZOEKTERM);
}

const kortId = (gid: string) => gid.split("/").pop() ?? gid;

/* ---------------- Shopify ---------------- */

type RawZoek = { totalCount: number; pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: { id?: string }[] };

const IDS = /* GraphQL */ `
  query ZoekProducten($q: String!, $first: Int!, $after: String) {
    search(query: $q, first: $first, after: $after, types: [PRODUCT], sortKey: RELEVANCE) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes { ... on Product { id } }
    }
  }
`;

/**
 * Collecties en pagina's bij een zoekterm. Pagina's apart van de producten: in één `search` met
 * producten geeft Shopify er hoogstens twee.
 */
const OVERIG = /* GraphQL */ `
  query ZoekOverig($q: String!) {
    predictiveSearch(query: $q, limit: 8, limitScope: EACH, types: [COLLECTION]) { collections { handle } }
    search(query: $q, first: 5, types: [PAGE]) { nodes { ... on Page { handle title } } }
  }
`;

const VOORSPEL = /* GraphQL */ `
  query ZoekSuggesties($q: String!) {
    predictiveSearch(query: $q, limit: 10, limitScope: EACH, types: [PRODUCT, COLLECTION, PAGE, QUERY]) {
      products { id }
      collections { handle }
      pages { handle title }
      queries { text }
    }
  }
`;

/* ---------------- categorieën en pagina's ---------------- */

/** De categorie van de site achter een Shopify-collectie (src/data/shopify-bron.ts), als ze getoond wordt. */
function categorieVanCollectie(tree: CategoryTree, handle: string): Categoriesuggestie | undefined {
  const hoofd = Object.entries(SHOPIFY_HOOFDCOLLECTIE).find(([, h]) => h === handle)?.[0];
  const node = tree.byId.get(hoofd ?? `s-${handle}`);
  if (!node) return undefined;
  const pad = ancestry(tree, node.id);
  if (pad.some((c) => c.hidden)) return undefined;
  return { id: node.id, name: node.name, href: routes.category(node), trail: pad.slice(0, -1).map((c) => c.name).join(" › ") };
}

/** Hoeveel afdelingen, en hoeveel diensten en pagina's, er samen met de producten getoond worden. */
const MAX_WEGEN = 3;

/** De eigen afdelingen en diensten eerst, daarna wat Shopify erbij vindt. */
function metShopify(eigen: Wegen, categories: (Categoriesuggestie | undefined)[], pages: (Paginasuggestie | undefined)[]): Wegen {
  const dienst = eigen.opMaat?.href.split("#")[0];
  return {
    ...eigen,
    categories: uniek([...eigen.categories, ...categories], (c) => c.href).slice(0, MAX_WEGEN),
    pages: uniek([...eigen.pages, ...pages], (p) => p.href).filter((p) => p.href !== dienst).slice(0, MAX_WEGEN),
  };
}

/**
 * Noemt de zoekterm een afdeling, dan enkel wat daar staat. Blijft er niets over, dan alles.
 *
 * Een product van elders met precies die naam ("behang papercut" is een tapijt) komt pas op plaats `naElders`:
 * gordijnstoffen heten ook Eik, Ivoor of Salie, en wie "eik vinyl" zoekt, wil eerst vinyl zien (RT-35).
 */
async function binnenAfdeling(q: string, producten: Product[], naElders: number): Promise<Product[]> {
  const plek = await genoemdeLijst(q);
  if (!plek) return producten;
  const hier = (p: Product) => plek.ids.has(p.id);
  if (plek.onderwerp) {
    const uit = producten.filter((p) => hier(p) || plek.genoemd.some((g) => g.id === p.id));
    return uit.some(hier) ? uit : plek.onderwerp.length ? plek.onderwerp : producten;
  }
  const erin = uniek([...plek.genoemd.filter(hier), ...producten.filter(hier), ...(plek.onder ?? [])], (p) => p.id);
  const samen = [...erin.slice(0, naElders), ...plek.genoemd.filter((p) => !hier(p)), ...erin.slice(naElders)];
  return samen.length ? samen : producten;
}

/** Producten van de site bij Shopify-ID's, in dezelfde volgorde. Een samengevoegd ontwerp komt één keer voor. */
async function productenVan(gids: (string | undefined)[]): Promise<Product[]> {
  const producten = await catalog.getProductsByIds(gids.filter((g): g is string => Boolean(g)).map(kortId));
  return uniek(producten, (p) => p.id);
}

/* ---------------- suggesties in het zoekveld ---------------- */

/** Wat het paneel van een product toont: niet de hele kaart naar de browser. */
export type Productsuggestie = Pick<CardProduct, "id" | "slug" | "title" | "brand" | "type" | "image" | "pricing" | "price" | "fromPrice">;

export type Zoeksuggesties = {
  products: Productsuggestie[];
  categories: Categoriesuggestie[];
  pages: Paginasuggestie[];
  opMaat?: OpMaat;
  /** Zoektermen die Shopify voorstelt (uit de catalogus en uit wat klanten zochten). */
  queries: string[];
};

type RawVoorspel = {
  predictiveSearch: {
    products: { id: string }[];
    collections: { handle: string }[];
    pages: { handle: string; title: string }[];
    queries: { text: string }[];
  } | null;
};

/**
 * "Tapijt woonkamer": de tien voorstellen van Shopify zijn allemaal behang, terwijl de resultatenpagina tapijten toont
 * (RT-46). Horen er te weinig bij de genoemde afdeling, dan kijken we in alle resultaten, zoals die pagina. Die blijven
 * even bewaard, dus Enter is daarna meteen klaar.
 */
async function genoegVoor(q: string, gevonden: Product[], opties: StorefrontOpties): Promise<Product[]> {
  const plek = await genoemdeLijst(q);
  if (!plek || plek.onder || gevonden.filter((p) => plek.ids.has(p.id)).length >= Math.min(MAX_SUGGESTIES, plek.ids.size)) return gevonden;
  try {
    return await productenVan(await bewaard(q, { timeoutMs: TIMEOUT_MS, ...opties }).ids);
  } catch {
    return gevonden;
  }
}

/** Suggesties tijdens het typen (Shopify Predictive Search). Gooit een fout als Shopify niet antwoordt. */
export async function zoekSuggesties(q: string, opties: StorefrontOpties = {}): Promise<Zoeksuggesties> {
  const { predictiveSearch: r } = await storefront<RawVoorspel>(VOORSPEL, { q }, { timeoutMs: TIMEOUT_MS, ...opties });
  const eigen = await wegenVoor(q, { typend: true });
  if (!r) return { products: [], ...eigen, queries: [] };
  const tree = await catalog.getTree();
  const gevonden = await productenVan(r.products.map((p) => p.id));
  // Zoals op de resultatenpagina: bij "tapijten" geen behang met "tapijt" in de naam.
  // Shopify geeft er maar tien: horen er daarvan te weinig bij, dan vult de lijst van de site aan.
  const lijst = await eigenLijst(q);
  const hoort = new Set(lijst?.map((p) => p.id));
  const producten = exacteTitelEerst(q, lijst ? uniek([...gevonden.filter((p) => hoort.has(p.id)), ...lijst], (p) => p.id) : await binnenAfdeling(q, await genoegVoor(q, gevonden, opties), MAX_SUGGESTIES - 1));
  return {
    products: producten.slice(0, MAX_SUGGESTIES).map((p) => {
      const { id, slug, title, brand, type, image, pricing, price, fromPrice } = kaartVan(p);
      return { id, slug, title, brand, type, image, pricing, price, fromPrice };
    }),
    ...metShopify(
      eigen,
      r.collections.map((c) => categorieVanCollectie(tree, c.handle)),
      r.pages.map((p) => paginaVanShopify(p.handle, p.title)),
    ),
    queries: uniek(r.queries.map((s) => s.text.trim()), (s) => s.toLowerCase()).filter((s) => s.toLowerCase() !== q.toLowerCase()).slice(0, 5),
  };
}

/* ---------------- resultaten ---------------- */

/** Alle product-ID's bij een zoekterm, de beste eerst, tot Shopify er geen meer geeft. */
async function haalIds(q: string, opties: StorefrontOpties): Promise<string[]> {
  const ids: string[] = [];
  let after: string | null = null;
  // De tijdslimiet geldt voor de hele reeks verzoeken samen: de bezoeker wacht op alles.
  const einde = Date.now() + TIMEOUT_MS;
  do {
    const { search }: { search: RawZoek } = await storefront<{ search: RawZoek }>(
      IDS,
      { q, first: PER_VERZOEK, after },
      { ...opties, timeoutMs: Math.max(1, einde - Date.now()) },
    );
    ids.push(...search.nodes.flatMap((n) => (n.id ? [n.id] : [])));
    after = search.pageInfo.hasNextPage ? search.pageInfo.endCursor : null;
  } while (after && ids.length < MAX_SHOPIFY);
  return ids;
}

type Bewaard = { tijd: number; ids: Promise<string[]> };
const BEWAARD = new Map<string, Bewaard>();

/** Het resultaat van een zoekterm, kort bewaard. Een mislukt verzoek blijft niet staan. */
function bewaard(q: string, opties: StorefrontOpties): Bewaard {
  const sleutel = q.toLowerCase();
  const nu = Date.now();
  const vorige = BEWAARD.get(sleutel);
  if (vorige && nu - vorige.tijd < BEWAAR_MS) return vorige;
  const nieuw: Bewaard = { tijd: nu, ids: haalIds(q, opties) };
  nieuw.ids.catch(() => BEWAARD.delete(sleutel));
  BEWAARD.delete(sleutel);
  BEWAARD.set(sleutel, nieuw);
  while (BEWAARD.size > MAX_BEWAARD) BEWAARD.delete(BEWAARD.keys().next().value!);
  return nieuw;
}

/**
 * De gevonden producten, de beste eerst. `afgekapt`: Shopify stopte bij zijn maximum en het totaal is niet gekend.
 *
 * Kent de site elk woord van de zoekterm, dan is het haar eigen lijst, in de volgorde van Shopify (eigenLijst in
 * ./wegen.ts). Is het enkel een kenmerk ("antraciet", "wasbaar"), dan vult die lijst aan wat Shopify vindt, want
 * dat kijkt niet in elk kenmerk. Anders is het wat Shopify vindt, binnen de afdeling die de klant noemt. Een filter of sortering verkleint of herschikt die lijst enkel:
 * er komt nooit iets bij.
 */
async function haalProducten(q: string, opties: StorefrontOpties): Promise<{ producten: Product[]; afgekapt: boolean }> {
  const { producten, afgekapt } = await haalLijst(q, opties);
  return { producten: exacteTitelEerst(q, producten), afgekapt };
}

async function haalLijst(q: string, opties: StorefrontOpties): Promise<{ producten: Product[]; afgekapt: boolean }> {
  const ids = await bewaard(q, opties).ids;
  const beste = await productenVan(ids);
  const vol = ids.length >= MAX_SHOPIFY;
  const eigen = await eigenLijst(q);
  if (!eigen) {
    const metKenmerk = await eigenLijst(q, { zonderAfdeling: true });
    if (!metKenmerk) {
      const binnen = await binnenAfdeling(q, beste, EERSTE_RIJ);
      // Beperkt tot een afdeling is de lijst volledig zoals ze er staat, ook als Shopify verderop nog iets anders had.
      return { producten: binnen, afgekapt: vol && binnen.length === beste.length };
    }
    // Stopte Shopify bij zijn maximum, dan is enkel de eigen lijst volledig.
    if (!vol) return { producten: uniek([...beste, ...metKenmerk], (p) => p.id), afgekapt: false };
    const kent = new Set(metKenmerk.map((p) => p.id));
    return { producten: uniek([...beste.filter((p) => kent.has(p.id)), ...metKenmerk], (p) => p.id), afgekapt: false };
  }
  const hoort = new Set(eigen.map((p) => p.id));
  return { producten: uniek([...beste.filter((p) => hoort.has(p.id)), ...eigen], (p) => p.id), afgekapt: false };
}

export type Zoekresultaat = {
  listing: ListingData;
  /** Is er een filter gekozen? Zonder producten toont de pagina dan de lijst (met "filters wissen") en niet de lege staat. */
  gefilterd: boolean;
  /** Bij een deel van het gevonden behang is de kleur nog niet ingevuld: de kleurfilter zegt dat erbij, zoals op de afdeling. */
  behangZonderKleur: boolean;
  /** "Bedoelt u …?": enkel bij een tikfout, en als er geen afdeling of dienst gevonden is. */
  bedoeld?: string;
} & Wegen;

type RawOverig = { predictiveSearch: { collections: { handle: string }[] } | null; search: { nodes: { handle?: string; title?: string }[] } };

/** Categorieën en pagina's bij de zoekterm. Bijzaak: lukt dit niet, dan toont de pagina gewoon de producten. */
async function zoekOverig(q: string, opties: StorefrontOpties): Promise<Wegen> {
  const eigen = await wegenVoor(q);
  try {
    const [r, tree] = await Promise.all([storefront<RawOverig>(OVERIG, { q }, opties), catalog.getTree()]);
    return metShopify(
      eigen,
      (r.predictiveSearch?.collections ?? []).map((c) => categorieVanCollectie(tree, c.handle)),
      r.search.nodes.map((p) => (p.handle ? paginaVanShopify(p.handle, p.title ?? p.handle) : undefined)),
    );
  } catch (e) {
    console.warn("[zoeken] categorieën en pagina's niet opgehaald:", (e as Error).message);
    return eigen;
  }
}

/**
 * De zoekresultaten voor /zoeken: zoekterm, filters, sortering en lengte van de lijst uit de URL. Gooit een
 * fout als Shopify niet antwoordt; de pagina toont dan een foutmelding.
 *
 * De zoekresultaten hebben geen losse pagina's (ze horen niet in de index): de lijst begint altijd vooraan
 * en "meer tonen" verlengt haar met ?tot= (ListState › lastPage, lib/catalog/filters.ts).
 */
export async function zoekResultaten(q: string, searchParams: SearchParamsRecord, opties: StorefrontOpties = {}): Promise<Zoekresultaat> {
  const o: StorefrontOpties = { timeoutMs: TIMEOUT_MS, ...opties };
  const zonderPagina: SearchParamsRecord = { ...searchParams, pagina: undefined };

  const tree = await catalog.getTree();
  const [{ producten, afgekapt }, rest] = await Promise.all([haalProducten(q, o), zoekOverig(q, o)]);
  const listing = buildListing(
    producten.map((p) => toListingItem(p, tree)),
    zonderPagina,
    facetLabelsFor(tree),
    undefined,
    undefined,
    ZOEK_SORTERINGEN,
  );
  const behang = new Set((await catalog.getProductsInCategory("c02")).map((p) => p.id));
  const gevondenBehang = producten.filter((p) => behang.has(p.id));
  const gefilterd = Object.keys(listing.state.selection).length > 0;
  const bedoeld = !gefilterd && !rest.opMaat && rest.categories.length + rest.pages.length === 0 ? await bedoeldeTerm(q) : undefined;
  return {
    listing: afgekapt
      ? { ...listing, total: null, afgekapt: true, groups: listing.groups.map((g) => ({ ...g, options: g.options.filter((x) => x.count !== 0 || listing.state.selection[g.def.key]?.includes(x.value)).map((x) => ({ ...x, count: undefined })) })) }
      : listing,
    gefilterd,
    behangZonderKleur: gevondenBehang.filter((p) => !p.facets.kleur?.length).length > gevondenBehang.length / 20,
    bedoeld,
    ...rest,
  };
}
