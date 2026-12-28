/**
 * Compacte weergavemodellen voor kaarten en lijsten. De server mapt een volledig
 * Product naar deze vorm; zo krijgen client-componenten enkel wat ze tonen/filteren.
 */
import type { Availability, ImageRef, Price, Product, ProductBadge, ProductImage } from "./types";
import { BIJZONDERE_VORM, fotoTrede, hoverVoor, imagesForVariant, isStaal, kleurOptie, standaardVariant } from "./product";
import { derivedFacetValues, variantWaarden, type VariantWaarden } from "./filters";
import { ancestry, type CategoryTree } from "./tree";
import { compactSrc } from "./cdn";
import { breedtesTekst, maatTekst } from "./rol";
import { kleurNaam } from "@/components/product/keuze";

const img = (i: ImageRef | undefined, alt = true): ImageRef | undefined => (i ? { src: compactSrc(i.src), alt: alt ? i.alt : "" } : undefined);

export type CardProduct = {
  /**
   * Vloer van de rol, gefilterd op breedte: de link opent op die breedte, maar de verlanglijst bewaart
   * enkel de kleur, zoals op de productpagina (de eerste variant van die kleur).
   */
  bewaarId?: string;
  id: string;
  slug: string;
  title: string;
  brand?: string;
  /** Producttype (Gordijnstof, Behang, Vasttapijt …) — titels zijn vaak enkel een modelnaam. */
  type?: string;
  /** Eén regel met wat dit product onderscheidt: "visgraat · rol 2, 3 of 4 m", "rol 53 cm × 10,05 m", "11 maten". Zonder merk. */
  kenmerk?: string;
  /** De getoonde variant, als dat niet de standaardvariant is: de link opent op de maat, kleur en prijs van de kaart. */
  variantId?: string;
  /** Vloer op rol in meer dan één breedte: de kaart kiest enkel de kleur, de breedte kiest de klant op de productpagina. */
  kiestBreedte?: true;
  /** De maat waarvoor de prijs geldt, bij een product in meer maten ("80 × 150 cm"). */
  prijsMaat?: string;
  image?: ImageRef;
  /** Enkel een foto in dezelfde kleur als `image`. */
  hoverImage?: ImageRef;
  badges: ProductBadge[];
  pricing: Product["pricing"];
  price: Price | null;
  fromPrice: boolean;
  availability: Availability;
  /** Kleurkeuze op de kaart: staal, en wat de kaart toont als dat staal gekozen is. */
  swatches: CardSwatch[];
  /** Totaal aantal kleuren (de kaart toont er max. 4 + "+N"). */
  swatchTotal: number;
};

export type CardSwatch = {
  value: string;
  /** Hoe de kleur op de productpagina heet, enkel als dat niet gewoon "Kleur: " + `value` is ("Kleur 1 van 5, nr. 4747"). */
  naam?: string;
  /** Een bolletje, als de kleur geen vlakke foto heeft. Anders toont de kaart `image` als staal. */
  swatch?: string;
  image?: ImageRef;
  /** De variant achter dit staal: de link opent daarop. */
  variantId?: string;
  /** Wat het hartje bewaart, als dat een andere variant is dan de link (zie CardProduct.bewaarId). */
  bewaarId?: string;
  /** De prijs bij dit staal. Enkel meegestuurd als die verschilt van de prijs op de kaart. */
  price?: Price | null;
  fromPrice?: boolean;
  /** Enkel samen met `price`: de maat waarvoor die prijs geldt. */
  prijsMaat?: string;
};

/** Subcategorieën waar de kaart de foto in die vorm toont (id = "s-" + Shopify-handle). */
export const VORM_VAN_CATEGORIE: Record<string, string> = {
  "s-tapijten-rond": "Rond",
  "s-tapijten-speciale-vormen": "Organisch",
};

/** Eén variant in een lijst (enkel op de server): waaruit de kaart haar toonvariant kiest. */
export type VariantKaart = {
  id: string;
  kleur?: string;
  vorm?: string;
  waarden: VariantWaarden;
  price: Price | null;
  availability: Availability;
  staal: boolean;
  /** Het eerste beeld op de productpagina van deze variant en het hoverbeeld daarbij. */
  beeld?: ImageRef;
  hover?: ImageRef;
  /** Hoe goed dat beeld is: 0 = bruikbaar, 1 = sfeerfoto, 2 = rolfoto, 3 = geen beeld (fotoTrede). */
  trede: number;
  /** Het beeld toont de bijzondere vorm van deze variant. */
  beeldInVorm: boolean;
  /** Kleinste zijde van het beeld in px, als die bekend is. */
  px?: number;
  /** De maat, enkel bij een product in meer maten. */
  maat?: string;
};

export type ListingItem = CardProduct & {
  facets: Record<string, string[]>;
  createdAt: string;
  popularity: number;
  varianten: VariantKaart[];
  kleuren: CardSwatch[];
  standaardId?: string;
  /** De foto op de kaart is te klein (of ontbreekt): niet vooraan in de lijst. */
  kleineFoto?: boolean;
};

/** Kleiner dan dit is een foto wazig op een kaart. */
const FOTO_MIN_PX = 600;
export const isKleineFoto = (v: Pick<VariantKaart, "beeld" | "px"> | undefined) => !v?.beeld || (v.px !== undefined && v.px < FOTO_MIN_PX);

const AVAIL_RANK: Availability[] = ["beschikbaar", "beperkt", "op-bestelling", "uitverkocht"];

/** Liefst beschikbaar en geen staal. */
export function liefstVerkoopbaar(lijst: VariantKaart[]): VariantKaart[] {
  const beschikbaar = lijst.filter((v) => v.availability !== "uitverkocht");
  const verkoopbaar = beschikbaar.filter((v) => !v.staal);
  return verkoopbaar.length ? verkoopbaar : beschikbaar.length ? beschikbaar : lijst;
}

const bedrag = (v: VariantKaart) => v.price?.amount.amount ?? Infinity;

/** De goedkoopste variant uit een lijst, en of "vanaf" erbij hoort. Bij gelijke prijs of op aanvraag: de eerste. */
export function goedkoopste(lijst: VariantKaart[]): { variant: VariantKaart; vanaf: boolean } {
  const prijzen = new Set(lijst.map((v) => v.price?.amount.amount).filter((a) => a !== undefined));
  return { variant: lijst.reduce((a, b) => (bedrag(b) < bedrag(a) ? b : a)), vanaf: prijzen.size > 1 };
}

/**
 * De variant achter een kaart of een kleur. De prijs op de kaart is die van deze variant, en de link opent
 * erop: wie "vanaf € 79 · 80 × 150 cm" aanklikt, komt op die maat uit. Een gewone maat gaat voor op een
 * ronde of een loper, dan het beste beeld, dan de laagste prijs; bij gelijke prijs de voorkeursvariant.
 */
export function kiesToon(lijst: VariantKaart[], standaard: VariantKaart | undefined, bijzondereVormMag = false): { variant: VariantKaart; vanaf: boolean } {
  const keuze = liefstVerkoopbaar(lijst);
  const gewoon = bijzondereVormMag ? keuze : keuze.filter((v) => !BIJZONDERE_VORM.has(v.vorm ?? ""));
  const vorm = gewoon.length ? gewoon : keuze;
  const trede = Math.min(...vorm.map((v) => v.trede));
  const beste = vorm.filter((v) => v.trede === trede);
  const voorkeur = (v: VariantKaart) => (v.id === standaard?.id ? 0 : v.kleur === standaard?.kleur ? 1 : 2);
  const { variant } = goedkoopste([...beste].sort((a, b) => voorkeur(a) - voorkeur(b)));
  return { variant, vanaf: new Set(keuze.map((v) => v.price?.amount.amount).filter((a) => a !== undefined)).size > 1 };
}

const zelfdePrijs = (a: Price | null, b: Price | null) => a?.amount.amount === b?.amount.amount && a?.compareAt?.amount === b?.compareAt?.amount;

/**
 * Prijs op een staal, enkel als die iets anders zegt dan de kaart: er staan 48 kaarten per pagina,
 * en bij de meeste producten kost elke kleur evenveel.
 */
export function staalPrijs(staal: { variant: VariantKaart; vanaf: boolean }, kaart: Pick<CardProduct, "price" | "fromPrice" | "prijsMaat">): Pick<CardSwatch, "price" | "fromPrice" | "prijsMaat"> {
  const { variant, vanaf } = staal;
  const getoond = variant.price ?? kaart.price;
  if (zelfdePrijs(getoond, kaart.price) && vanaf === kaart.fromPrice && variant.maat === kaart.prijsMaat) return {};
  return { price: getoond, fromPrice: vanaf, ...(variant.maat ? { prijsMaat: variant.maat } : {}) };
}

/** Fotobehang herkent de klant aan de kamer, niet aan het motief alleen. */
const toontKamer = (p: Product) => /^Fotobehang/.test(p.facets.type?.[0] ?? "");

/**
 * Beeld en hoverbeeld van een kaart: het eerste beeld op de productpagina, en een sfeerfoto in dezelfde
 * kleur als hoverbeeld. Bij fotobehang omgekeerd: de kamerfoto vooraan, als die groot genoeg is.
 */
function kaartBeelden(p: Product, kleur: string | undefined, eerste: ProductImage | undefined): [ProductImage | undefined, ProductImage | undefined] {
  const hover = hoverVoor(p, kleur, eerste);
  if (toontKamer(p) && hover?.soort === "sfeer" && (hover.px ?? FOTO_MIN_PX) >= FOTO_MIN_PX) return [hover, eerste];
  return [eerste, hover];
}

/** De optie met de maten van een vloerkleed. */
const maatOptie = (p: Product) => p.options.find((o) => /^(maat|afmeting|formaat)/i.test(o.name));

/** Per variant wat de kaart toont: eerste beeld en hoverbeeld, zoals de productpagina. Veel varianten delen ze. */
function variantKaarten(p: Product): VariantKaart[] {
  const ko = kleurOptie(p);
  const waarden = variantWaarden(p);
  const gedeeld = new Map<string, Pick<VariantKaart, "beeld" | "hover" | "trede" | "px">>();
  const mo = maatOptie(p);
  const meerMaten = (mo?.values.length ?? 0) > 1;
  return p.variants.map((v, i) => {
    const kleur = ko ? v.options[ko.name] : undefined;
    // Geen eigen en geen gedeeld beeld: niet terugvallen op een foto van een andere kleur.
    const heeftBeeld = !ko || p.images.some((x) => !x.optionValue || x.optionValue === kleur);
    const eerste = heeftBeeld ? imagesForVariant(p, v)[0] : undefined;
    const sleutel = `${kleur ?? ""}|${eerste?.src ?? ""}`;
    let beelden = gedeeld.get(sleutel);
    if (!beelden) {
      const [beeld, hover] = kaartBeelden(p, kleur, eerste);
      beelden = { beeld: img(beeld), hover: img(hover, false), trede: eerste ? fotoTrede(eerste) : 3, ...(beeld?.px ? { px: beeld.px } : {}) };
      gedeeld.set(sleutel, beelden);
    }
    return {
      id: v.id,
      ...(kleur !== undefined ? { kleur } : {}),
      ...(v.vorm ? { vorm: v.vorm } : {}),
      ...(mo && meerMaten && v.options[mo.name] ? { maat: v.options[mo.name] } : {}),
      waarden: waarden[i],
      price: v.price,
      availability: v.availability,
      staal: isStaal(v),
      ...beelden,
      beeldInVorm: Boolean(eerste?.vorm && eerste.vorm === v.vorm),
    };
  });
}

/** Per kleur van het product: het staal en wat de kaart toont als dat staal gekozen is. */
function kleurStalen(p: Product, varianten: VariantKaart[], kaart: { variant: VariantKaart; vanaf: boolean } | undefined): CardSwatch[] {
  const ko = kleurOptie(p);
  if (!ko || !kaart) return [];
  const opKaart = { price: kaart.variant.price, fromPrice: kaart.vanaf, prijsMaat: kaart.variant.maat };
  return ko.values.map((waarde) => {
    const vanKleur = varianten.filter((v) => v.kleur === waarde.value);
    // De kleur van de kaart opent op dezelfde variant als de kaart.
    const keuze = vanKleur.length ? kiesToon(vanKleur, kaart.variant) : undefined;
    const beeld = keuze?.variant.beeld;
    // Staal = kleurcode of (meestal) het kleurbeeld zelf: dan niet dubbel meesturen, de kaart leidt het af.
    // Een kamerfoto zegt in een bolletje niets over de kleur: dan blijft het eigen staal.
    const swatch = waarde.swatch?.startsWith("url(") && beeld && !toontKamer(p) ? undefined : waarde.swatch;
    const naam = kleurNaam(p, waarde.value).voluit;
    return {
      value: waarde.value,
      ...(naam !== `Kleur: ${waarde.value}` ? { naam } : {}),
      ...(swatch ? { swatch } : {}),
      image: beeld ? { src: beeld.src, alt: "" } : undefined,
      variantId: keuze?.variant.id,
      ...(keuze && keuze.variant !== kaart.variant ? staalPrijs(keuze, opKaart) : {}),
    };
  });
}

/**
 * De kenmerkregel van de kaart: waarop een klant in deze soort eerst kiest. Enkel wat in de
 * gegevens staat; ontbreekt het, dan staat er enkel het merk.
 */
function kenmerkVan(p: Product): string | undefined {
  const delen: (string | undefined)[] = [];
  const type = p.facets.type?.[0] ?? "";
  const spec = (label: string) => [...p.dimensions, ...p.specs].find((s) => s.label.toLowerCase() === label)?.value;
  const maten = maatOptie(p)?.values.filter((v) => !/staal/i.test(v.value)).length ?? 0;
  if (type === "Vinylvloer") delen.push(vinylUitzicht(p, spec("dessin")));
  else if (type === "Vasttapijt" || type === "Tapijttegel") delen.push(eerste(POOL, spec("structuur")));
  if (p.rol?.soort === "vloer") {
    if (p.rol.breedtes.length) delen.push(`rol ${breedtesTekst(p.rol.breedtes)}`);
  } else if (p.rol?.soort === "behang") {
    if (p.rol.breedteCm && p.rol.lengteCm) delen.push(`rol ${maatTekst(p.rol.breedteCm)} × ${maatTekst(p.rol.lengteCm)}`);
  } else if (type === "Gordijnstof") {
    delen.push(LICHT.find(([waarde]) => p.facets.lichtdoorlatendheid?.includes(waarde))?.[1]);
    const cm = spec("stofbreedte")?.match(/\d+(?:[.,]\d+)?/)?.[0];
    if (cm && /cm/i.test(spec("stofbreedte") ?? "")) delen.push(`${cm}\u00a0cm breed`);
  } else if (type === "Tapijttegel") {
    delen.push(maatUit(spec("formaat")));
  } else if (type === "Fotobehang" || type === "Wanddecoratie") {
    delen.push(maatUit(spec("afmetingen")));
  }
  if (maten > 1) delen.push(`${maten} maten`);
  return delen.filter(Boolean).join(" · ") || undefined;
}

type Woord = [RegExp, string];
const eerste = (lijst: Woord[], tekst: string | undefined) => (tekst ? lijst.find(([re]) => re.test(tekst))?.[1] : undefined);

/** Het dessin van een vinylvloer zoals de leverancier het noemt → het woord dat een klant gebruikt. Eerste treffer wint. */
const DESSIN: Woord[] = [
  [/visgraat/i, "visgraat"],
  [/hongaarse punt/i, "hongaarse punt"],
  [/mozaïek/i, "mozaïekparket"],
  [/cementtegel/i, "cementtegels"],
  [/terrazzo/i, "terrazzo"],
  [/beton/i, "beton"],
  [/kassei/i, "kasseien"],
  [/spikkel/i, "gespikkeld"],
];
const LOOK: Record<string, string> = { Planken: "planken", Tegels: "tegels", "Steen / beton": "steen", "Effen / gespikkeld": "effen" };

/** "visgraat", "planken", "terrazzo": enkel als het in het dessin, de titel of de look staat. Een restgroep zegt niets en valt weg. */
const vinylUitzicht = (p: Product, dessin: string | undefined) => eerste(DESSIN, dessin) ?? eerste(DESSIN.slice(0, 2), p.title) ?? LOOK[p.facets.look?.[0] ?? ""];

/** De pool van tapijt: de leverancier schrijft "Getuft tapijt, Saxony frise" of "Lussenpool". */
const POOL: Woord[] = [
  [/gesneden.*(lus|en lussen)/i, "gesneden pool en lussen"],
  [/shaggy|hoogpolig/i, "hoogpolig"],
  [/fris[eé]/i, "frisé"],
  [/saxony/i, "saxony"],
  [/velours/i, "velours"],
  [/lus/i, "lussenpool"],
  [/gesneden pool/i, "gesneden pool"],
];

/** Lichtdoorlatendheid (filterwaarde → kaart), de sterkste eerst: een verduisterende stof is ook gesloten. */
const LICHT: [string, string][] = [
  ["Verduisterend (black-out)", "verduisterend"],
  ["Lichtdempend (dim-out)", "lichtdempend"],
  ["Gesloten", "gesloten"],
  ["Lichtdoorlatend", "lichtdoorlatend"],
  ["Transparant", "transparant"],
];

/** "Tegels 50x50cm", "372 x 270 cm", "Ø 70 cm" → "50 × 50 cm", "372 × 270 cm", "Ø 70 cm". */
function maatUit(tekst: string | undefined): string | undefined {
  const m = tekst?.match(/(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(cm|m)\b/i);
  if (m) return `${m[1]} × ${m[2]}\u00a0${m[3].toLowerCase()}`;
  const d = tekst?.match(/ø\s*(\d+(?:[.,]\d+)?)\s*cm/i);
  return d ? `Ø ${d[1]}\u00a0cm` : undefined;
}

export function toCard(p: Product): CardProduct {
  const best = [...p.variants].sort((a, b) => AVAIL_RANK.indexOf(a.availability) - AVAIL_RANK.indexOf(b.availability))[0];
  const color = p.options.find((o) => o.name === "Kleur");
  const { toon, vanaf, standaardId, kleuren } = lijstGegevens(p);
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    brand: p.brand,
    type: p.facets.type?.[0],
    kenmerk: kenmerkVan(p),
    ...(toon && toon.id !== standaardId ? { variantId: toon.id } : {}),
    ...(p.rol?.soort === "vloer" && p.rol.optie && p.rol.breedtes.length > 1 ? { kiestBreedte: true as const } : {}),
    // Beeld, prijs en link komen van dezelfde variant.
    image: toon?.beeld,
    hoverImage: toon?.hover,
    badges: p.badges,
    pricing: p.pricing,
    price: toon?.price ?? null,
    fromPrice: vanaf,
    ...(toon?.maat && toon.price ? { prijsMaat: toon.maat } : {}),
    availability: best?.availability ?? "op-bestelling",
    swatchTotal: color?.values.length ?? 0,
    // De kleur van de kaart altijd vooraan: de kaart toont maar vier stalen.
    swatches: color
      ? [...kleuren].sort((a, b) => Number(b.value === toon?.kleur) - Number(a.value === toon?.kleur)).slice(0, 4)
      : [],
  };
}

/** Variant- en kleurgegevens per product één keer berekenen: de lijsten vragen ze bij elke aanvraag. */
type LijstGegevens = Pick<ListingItem, "varianten" | "kleuren" | "standaardId"> & {
  /** De variant die de kaart toont zolang er niets gekozen is, en of er "vanaf" bij de prijs hoort. */
  toon?: VariantKaart;
  vanaf: boolean;
};
const LIJST_GEGEVENS = new WeakMap<Product, LijstGegevens>();
const KAARTEN = new WeakMap<Product, CardProduct>();

function lijstGegevens(p: Product): LijstGegevens {
  let g = LIJST_GEGEVENS.get(p);
  if (!g) {
    const varianten = variantKaarten(p);
    const standaardId = standaardVariant(p)?.id;
    const kaart = varianten.length ? kiesToon(varianten, varianten.find((v) => v.id === standaardId)) : undefined;
    g = { varianten, kleuren: kleurStalen(p, varianten, kaart), standaardId, toon: kaart?.variant, vanaf: kaart?.vanaf ?? false };
    LIJST_GEGEVENS.set(p, g);
  }
  return g;
}

/** `toCard`, één keer berekend per product (lijsten en zoekresultaten vragen dezelfde kaarten telkens opnieuw). */
export function kaartVan(p: Product): CardProduct {
  let k = KAARTEN.get(p);
  if (!k) {
    k = toCard(p);
    KAARTEN.set(p, k);
  }
  return k;
}

/**
 * `tree` erbij → ook de hoofdcategorie als filterwaarde (voor gemengde lijsten zoals
 * Aanbiedingen). Waarde = slug (stabiel in de URL); het label komt uit `facetLabelsFor`.
 */
export function toListingItem(p: Product, tree?: CategoryTree): ListingItem {
  const facets = derivedFacetValues(p);
  if (tree) {
    facets.categorie = [...new Set(p.categoryIds.map((id) => ancestry(tree, id)[0]?.slug).filter((n): n is string => Boolean(n)))];
  }
  // Lege filterwaarden niet meesturen (lange lijsten: elke byte telt × duizenden producten).
  for (const k of Object.keys(facets)) if (facets[k].length === 0) delete facets[k];
  const { varianten, kleuren, standaardId, toon } = lijstGegevens(p);
  return {
    ...kaartVan(p),
    facets,
    createdAt: p.createdAt,
    popularity: p.popularity,
    varianten,
    kleuren,
    standaardId,
    ...(isKleineFoto(toon) ? { kleineFoto: true } : {}),
  };
}

/** Leesbare labels voor filterwaarden die geen tekst zijn (hoofdcategorie-slug → naam). */
export type FacetLabels = Record<string, Record<string, string>>;

export function facetLabelsFor(tree: CategoryTree): FacetLabels {
  return { categorie: Object.fromEntries(tree.roots.map((r) => [r.slug, r.name])) };
}
