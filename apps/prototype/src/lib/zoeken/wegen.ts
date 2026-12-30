/**
 * De afdelingen en diensten bij een zoekterm. Shopify Search vindt producten, maar geen diensten en
 * weinig categorieën ("rolgordijn" gaf enkel gordijnstoffen). Dit vult dat aan en raakt de producten
 * niet: welke er komen en in welke volgorde, blijft van Shopify (./zoeken.ts).
 *
 * Er is geen eigen woordenlijst: de woorden komen uit de categorieboom, de productsoorten, de merken,
 * de diensten en de links in de voettekst. Twee uitzonderingen hieronder: OP_MAAT (wat klanten als
 * product zoeken, maar wat Brunic enkel op maat levert) en ANDERE_NAAM (wat klanten anders noemen dan
 * de site). Enkel serverzijdig.
 */
import { SERVICES } from "@/data/content";
import { MERK_ONDER } from "@/data/merken";
import { brandSlug, getBrands, merkVan } from "@/lib/catalog/brands";
import { toMegaMenu } from "@/lib/catalog/menu-data";
import type { MenuNode } from "@/lib/catalog/menu";
import { catalog } from "@/lib/catalog/repository";
import { ancestry, type CategoryTree } from "@/lib/catalog/tree";
import type { Product } from "@/lib/catalog/types";
import { FOOTER_COLUMNS, HULP_NAV } from "@/lib/site/navigation";
import { routes } from "@/lib/routes";
import { STREEK } from "@/lib/site/teksten";
import type { Paginasuggestie } from "./paginas";

/** Een afdeling of categorie van de site; `trail` is het pad erboven. */
export type Categoriesuggestie = { id: string; name: string; href: string; trail: string };

/** Wat Brunic enkel op maat levert: de kaart naar de dienst en de zin die dat zegt. */
export type OpMaat = { title: string; href: string; zin: string };

export type Wegen = { opMaat?: OpMaat; categories: Categoriesuggestie[]; pages: Paginasuggestie[] };

const RAAM = routes.service("raamdecoratie-op-maat");
const GORDIJNEN = routes.service("gordijnen-op-maat");

/** Enkel wat Brunic bevestigde (docs/vragen-aan-brunic.md, vraag 19). `naam` staat in het meervoud. */
const OP_MAAT: { woorden: string[]; naam: string; href: string }[] = [
  { woorden: ["rolgordijn"], naam: "Rolgordijnen", href: `${RAAM}#rolgordijnen` },
  { woorden: ["plissé", "plisségordijn"], naam: "Plissés", href: `${RAAM}#plisses` },
  { woorden: ["jaloezie"], naam: "Jaloezieën", href: `${RAAM}#jaloezieen` },
  { woorden: ["vouwgordijn"], naam: "Vouwgordijnen", href: `${RAAM}#vouwgordijnen` },
  { woorden: ["raamdecoratie", "zonwering", "raambekleding"], naam: "Raamdecoratie", href: RAAM },
  { woorden: ["overgordijn"], naam: "Overgordijnen", href: GORDIJNEN },
  { woorden: ["inbetween", "inbetweens"], naam: "Lichtdoorlatende gordijnen", href: GORDIJNEN },
];

/** Een ander woord voor een categorie die op de site al bestaat. `categorie` is haar id. */
const ANDERE_NAAM: { woorden: string[]; categorie: string }[] = [
  { woorden: ["brandvertragend", "brandvrij", "brandwerend"], categorie: "s-stoffen-brandvrij" },
  // "Isolerend" staat er niet bij: dat zoekt een klant ook bij vinyl en ondertapijt.
  { woorden: ["verduisterend", "verduistering", "lichtdempend"], categorie: "s-stoffen-isolerend-verduisterend" },
  { woorden: ["tapis plein", "vast tapijt"], categorie: "s-vloerbekleding-vasttapijt" },
  { woorden: ["click vinyl", "clickvinyl", "klikvinyl", "klik vinyl", "pvc vloer", "lvt"], categorie: "s-vloerbekleding-click-vinyl" },
  { woorden: ["behangpapier", "wandbekleding"], categorie: "c02" },
  { woorden: ["tuintapijt", "tuin tapijt", "terrastapijt", "terras tapijt", "balkontapijt", "balkon tapijt"], categorie: "s-tapijten-binnen-buiten" },
];

/** Een ander woord voor een productsoort zonder eigen categorie. Muurstickers zijn van vinyl: zonder dit geeft "vinyl muursticker" vinylvloeren (RT-48). */
const ANDERE_SOORT: Record<string, string[]> = { Wanddecoratie: ["muursticker", "wandsticker", "sticker"] };

/** Woorden zonder betekenis voor de keuze van een afdeling. */
const VULWOORDEN = new Set("op maat en de het een met voor van in uit aan huis of te bij".split(" "));

/* ---------------- woorden ---------------- */

const plat = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const woordenVan = (s: string) => (plat(s).match(/[a-z0-9]+/g) ?? []).filter((w) => !VULWOORDEN.has(w));

/** Een verbogen kleur die anders klinkt dan ze eindigt: "grijze tapijten" is "grijs tapijt". "blauwe" en "witte" lukken met de gewone stam. */
const VERBOGEN = new Map(Object.entries({ groene: "groen", gele: "geel", grijze: "grijs", paarse: "paars", rode: "rood", gouden: "goud", goude: "goud", zilveren: "zilver" }));

/** Ruwe stam: meervoud en verbuiging eraf, dubbele letters enkel. "gordijnstoffen" en "gordijnstof" worden gelijk. */
function stam(woord: string): string {
  let w = VERBOGEN.get(woord) ?? woord;
  if (w.length > 4) w = w.replace(/(en|s)$/, "");
  if (w.length > 4) w = w.replace(/e$/, "");
  return w.replace(/(.)\1+/g, "$1");
}
const stammen = (s: string) => woordenVan(s).map(stam);

/** Aantal tikfouten tussen twee woorden; twee letters omwisselen telt als één. */
function afstand(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

/* ---------------- de bestemmingen ---------------- */

/**
 * De namen waaronder een klant een afdeling met "&" zoekt. "Gordijnen & stoffen" is "gordijnen" of "stoffen",
 * "Binnen- & buitentapijten" ook "buitentapijt" en "tapijt voor buiten", "Isolerende & verduisterende stoffen"
 * ook "verduisterende gordijnen" (stoffen en gordijnen zijn daar één afdeling). "Tapijt voor binnen" is geen keuze: dat
 * is elk tapijt. Enkel "binnentapijt" in één woord telt (AUD-07).
 */
function namenVan({ name, trail }: Categoriesuggestie): string[] {
  const delen = name.split(" & ");
  if (delen.length === 1 || !trail) return [name, ...delen];
  const afdeling = trail.split(" › ")[0].toLowerCase().split(" & ");
  const einde = afdeling.find((a) => name.toLowerCase().endsWith(a));
  if (!einde) return [name];
  const los = name.toLowerCase().endsWith(` ${einde}`);
  const voor = delen.map((d) => d.toLowerCase().replace(einde, "").replace(/-$/, "").trim());
  const apart = [voor.join(" "), ...voor.filter((v) => v !== "binnen")];
  return [name, ...(los ? [] : voor.map((v) => v + einde)), ...apart.flatMap((v) => afdeling.map((a) => `${v} ${a}`))];
}

/** Een onderwerp met de afdeling in zijn naam: "Babybehang", "Kindertapijten". */
const heetNaarAfdeling = ({ name, trail }: Categoriesuggestie) => !name.includes(" ") && trail.split(" › ")[0].toLowerCase().split(" & ").some((a) => name.toLowerCase().endsWith(a));

/**
 * `bij`: woorden die ook mogen, maar alleen niet volstaan ("brandvrije gordijnen" is Brandvertragende stoffen, "gordijnen" niet).
 * `andereNaam`: komt uit ANDERE_NAAM, voluit geschreven. Die telt enkel als heel woord: "brandweer" is geen "brandwerend".
 */
type Bestemming = { stammen: string[]; bij?: string[]; andereNaam?: string; gewicht: number } & ({ categorie: Categoriesuggestie } | { pagina: Paginasuggestie });
/** Een merk met de naam waarop de klant zoekt, als slug: "louis-de-poortere". */
type Merk = { slug: string; pagina: Paginasuggestie };
type Kaart = { bestemmingen: Bestemming[]; merken: Merk[]; woorden: string[]; bekend: Set<string>; stoffen?: Categoriesuggestie };

/** De productsoort ("Vloerkleed") wijst naar de kleinste categorie waarin de meeste producten van die soort staan. */
async function soorten(tree: CategoryTree, nodes: MenuNode[]): Promise<Map<string, string>> {
  const beste = new Map<string, { id: string; aantal: number; grootte: number }>();
  for (const n of nodes) {
    if (!tree.byId.has(n.id)) continue;
    const producten = await catalog.getProductsInCategory(n.id);
    const telling = new Map<string, number>();
    for (const p of producten) for (const t of p.facets.type ?? []) telling.set(t, (telling.get(t) ?? 0) + 1);
    for (const [t, aantal] of telling) {
      const b = beste.get(t);
      if (!b || aantal > b.aantal || (aantal === b.aantal && producten.length < b.grootte)) beste.set(t, { id: n.id, aantal, grootte: producten.length });
    }
  }
  return new Map([...beste].map(([t, b]) => [t, b.id]));
}

let cache: { tree: CategoryTree; kaart: Promise<Kaart> } | undefined;

async function kaart(): Promise<Kaart> {
  const tree = await catalog.getTree();
  if (cache?.tree !== tree) {
    const nieuw = maakKaart(tree);
    cache = { tree, kaart: nieuw };
    // Mislukt het, dan niet onthouden: de volgende zoekopdracht probeert het opnieuw.
    nieuw.catch(() => (cache = undefined));
  }
  return cache!.kaart;
}

async function maakKaart(tree: CategoryTree): Promise<Kaart> {
  const uit: Bestemming[] = [];
  const nodes: MenuNode[] = [];
  const perId = new Map<string, Categoriesuggestie>();
  const loop = (n: MenuNode, boven: string[]) => {
    if (n.count) {
      const categorie = { id: n.id, name: n.name, href: n.href, trail: boven.join(" › ") };
      nodes.push(n);
      perId.set(n.id, categorie);
      uit.push({ stammen: stammen(n.name), gewicht: n.count, categorie });
    }
    for (const c of n.children) loop(c, [...boven, n.name]);
  };
  for (const n of await toMegaMenu()) loop(n, []);
  for (const [soort, id] of await soorten(tree, nodes)) {
    const categorie = perId.get(id);
    if (categorie) uit.push({ stammen: stammen(soort), gewicht: 0, categorie });
  }
  for (const { woorden, categorie: id } of ANDERE_NAAM) {
    const categorie = perId.get(id);
    if (categorie) for (const w of woorden) uit.push({ stammen: stammen(w), andereNaam: plat(w), bij: stammen(`${categorie.name} ${categorie.trail}`), gewicht: 0, categorie });
  }
  for (const s of SERVICES) uit.push({ stammen: stammen(s.slug), gewicht: 0, pagina: { href: routes.service(s.slug), title: s.title } });
  const hulp = [...HULP_NAV, { label: "Contact en route", href: routes.store() }, ...(FOOTER_COLUMNS.find((k) => k.title === "Klantenservice")?.links ?? [])];
  for (const l of hulp) uit.push({ stammen: stammen(l.label), gewicht: 0, pagina: { href: l.href, title: hulp.find((h) => h.href === l.href)!.label } });

  const namen = [...perId.values()].map((c) => c.name);
  const merken: Merk[] = (await getBrands()).flatMap((b) => {
    const href = routes.brand(b.slug);
    // Een submerk staat op de pagina van zijn moedermerk: "Desso (Tarkett)".
    const onder = Object.keys(MERK_ONDER).filter((m) => MERK_ONDER[m] === b.name);
    return [{ slug: b.slug, pagina: { href, title: b.name } }, ...onder.map((m) => ({ slug: brandSlug(m), pagina: { href, title: `${m} (${b.name})` } }))];
  });
  const alles = [...namen, ...(await soorten(tree, nodes)).keys(), ...SERVICES.map((s) => s.slug), ...hulp.map((l) => l.label), ...merken.map((m) => m.pagina.title), ...OP_MAAT.flatMap((o) => [...o.woorden, o.naam]), ...ANDERE_NAAM.flatMap((a) => a.woorden)];
  const woorden = [...new Set(alles.flatMap(woordenVan))];
  // Ook elk woord uit een producttitel, kleur of kenmerk is juist gespeld: daar komt geen "Bedoelt u …?" bij.
  const bekend = new Set(woorden.map(stam));
  for (const p of await catalog.getAllProducts()) for (const s of [...stammen(p.title), ...Object.values(p.facets).flat().flatMap(stammen)]) bekend.add(s);
  return { bestemmingen: uit, merken, woorden, bekend, stoffen: perId.get("c05") };
}

/* ---------------- zoeken ---------------- */

/** Zo goed past een woord bij een bestemming: 2 = hetzelfde woord, 1 = een deel ervan of het begin, 0 = niet. */
function past(woord: string, doel: string, begin: boolean): number {
  if (woord === doel) return 2;
  if (woord.length >= 5 && doel.includes(woord)) return 1;
  return begin && woord.length >= 3 && doel.startsWith(woord) ? 1 : 0;
}

function vindOpMaat(q: string, typend: boolean): OpMaat | undefined {
  const woorden = woordenVan(q);
  const o = OP_MAAT.find((x) =>
    x.woorden.map((w) => stam(plat(w))).some((doel) =>
      woorden.some((w, i) => {
        const s = stam(w);
        if (s === doel || (s.length >= 7 && afstand(s, doel) <= 1)) return true;
        return typend && i === woorden.length - 1 && w.length >= 3 && doel.startsWith(s);
      }),
    ),
  );
  if (!o) return undefined;
  const zin =
    o.href === GORDIJNEN
      ? `Voor gordijnen op maat komen wij gratis opmeten ${STREEK}. Daarna krijgt u een offerte.`
      : `${o.naam} kunt u niet online bestellen. Wij komen gratis opmeten ${STREEK}. Daarna krijgt u een offerte.`;
  return { title: `${o.naam} op maat`, href: o.href, zin };
}

/** Een merknaam zonder spaties en zonder "&" of "en": "loft 79" is Loft79, "sanders en sanders" is Sanders & Sanders. */
const kaal = (slug: string) => slug.split("-").filter((w) => w !== "en").join("");
const zelfdeMerk = (q: string, naam: string) => kaal(brandSlug(q)) === kaal(brandSlug(naam)) || (stammen(q).length > 0 && stammen(q).join() === stammen(naam).join());

/**
 * De merkpagina als de zoekterm een merk is: de volledige naam, of de eerste of laatste woorden ervan. Het begin
 * van een woord telt tijdens het typen vanaf drie tekens, daarna vanaf vijf ("arte" is nog geen Artelux).
 */
function vindMerk(q: string, merken: Merk[], typend: boolean): Paginasuggestie | undefined {
  const s = brandSlug(q);
  if (s.length < 3) return undefined;
  const lang = typend || s.length >= 5;
  const gevonden =
    merken.find((m) => m.slug === s) ??
    merken.find((m) => zelfdeMerk(q, m.slug)) ??
    merken.find((m) => m.slug.startsWith(`${s}-`) || (lang && (m.slug.startsWith(s) || m.slug.endsWith(`-${s}`))));
  return gevonden?.pagina;
}

/**
 * Afdelingen, diensten en pagina's bij een zoekterm, de best passende eerst. `typend`: het laatste
 * woord is misschien nog niet af (suggesties in het zoekveld).
 */
export async function wegenVoor(q: string, { typend = false } = {}): Promise<Wegen> {
  const { bestemmingen: alleBestemmingen, merken, stoffen } = await kaart();
  const merk = vindMerk(q, merken, typend);
  const opMaat = vindOpMaat(q, typend);
  const gevraagd = stammen(q);
  const ruw = woordenVan(q);
  const beste = (w: string, i: number, doelen: string[] = []) => Math.max(0, ...doelen.map((d) => past(w, d, typend && i === gevraagd.length - 1)));
  const score = (w: string, i: number, b: Bestemming) => {
    if (b.andereNaam === undefined) return beste(w, i, b.stammen);
    if (b.stammen.includes(w)) return 2;
    return typend && i === gevraagd.length - 1 && ruw[i].length >= 3 && b.andereNaam.split(" ").some((x) => x.startsWith(ruw[i])) ? 1 : 0;
  };
  const zoek = (bestemmingen: Bestemming[]) => {
    // Een woord dat nergens in een naam voorkomt (kleur, ontwerp, merk) telt niet mee.
    const bekend = gevraagd.map((w, i) => ({ w, i })).filter(({ w, i }) => bestemmingen.some((b) => score(w, i, b) > 0));
    const treffers =
      bekend.length === 0
        ? []
        : bestemmingen
            .flatMap((b) => {
              const eigen = bekend.map(({ w, i }) => score(w, i, b));
              const scores = eigen.map((s, k) => s || beste(bekend[k].w, bekend[k].i, b.bij));
              if (scores.includes(0) || eigen.every((s) => s === 0)) return [];
              const volledig = b.stammen.every((d) => bekend.some(({ w }) => w === d));
              return [{ b, punten: Math.min(...scores) + (volledig ? 1 : 0) }];
            })
            .sort((x, y) => y.punten - x.punten || y.b.gewicht - x.b.gewicht);
    return { bekend, treffers };
  };
  // "Brandvrij behang": de andere naam hoort bij de stoffen, behang is een andere afdeling. Dan telt enkel de afdeling.
  let { bekend, treffers } = zoek(alleBestemmingen);
  if (bekend.length && !treffers.length) ({ bekend, treffers } = zoek(alleBestemmingen.filter((b) => b.andereNaam === undefined)));
  // Zegt de zoekterm meer dan de afdeling ("grijs vloerkleed"), dan volstaat de best passende.
  const max = bekend.length < gevraagd.length ? 1 : 3;
  const categories = uniek(treffers.flatMap(({ b }) => ("categorie" in b ? [b.categorie] : [])), (c) => c.href).slice(0, max);
  const pages = uniek([merk, ...treffers.flatMap(({ b }) => ("pagina" in b ? [b.pagina] : []))], (p) => p.href.split("#")[0]).slice(0, max);
  if (!opMaat) return { categories, pages };
  return {
    opMaat,
    categories: categories.length || !stoffen ? categories : [stoffen],
    pages: pages.filter((p) => p.href !== opMaat.href.split("#")[0]),
  };
}

/** Kenmerken die een klant als gewoon woord bij een afdeling typt: "blauw behang", "vinyl eik". Geen maten of klassen. */
const KENMERKEN = ["kleur", "motief", "stijl", "materiaal", "eigenschappen", "ruimte", "vorm", "look", "lichtdoorlatendheid", "type", "merk"] as const;

/**
 * Een kleur of motief in de titel, voor producten waarvan dat kenmerk nog niet ingevuld is: "Vintage Blue" is blauw,
 * "Behang donkergroen" is groen. Vooral Boråstapeter (Engelse namen) en een deel van ESTAhome. Enkel woorden die maar
 * één ding betekenen: "rose" is ook een roos en staat er niet bij.
 */
const IN_TITEL: { kenmerk: "kleur" | "motief"; woord: RegExp; naam: string }[] = [
  { kenmerk: "kleur", woord: /blauw$|^(blue|indigo|navy)$/, naam: "blauw" },
  { kenmerk: "kleur", woord: /groen$|^(green|sage)$/, naam: "groen" },
  { kenmerk: "kleur", woord: /grijs$|^(grey|gray)$/, naam: "grijs" },
  { kenmerk: "kleur", woord: /roze$|^pink$/, naam: "roze" },
  { kenmerk: "kleur", woord: /bruin$|^brown$/, naam: "bruin" },
  { kenmerk: "kleur", woord: /geel$|^yellow$/, naam: "geel" },
  { kenmerk: "kleur", woord: /beige$/, naam: "beige" },
  { kenmerk: "kleur", woord: /^(donker|wijn)?rood$|^red$/, naam: "rood" },
  { kenmerk: "kleur", woord: /^(wit|white)$/, naam: "wit" },
  { kenmerk: "kleur", woord: /^(zwart|black)$/, naam: "zwart" },
  { kenmerk: "kleur", woord: /paars$|^(lila|purple|lilac)$/, naam: "paars" },
  { kenmerk: "kleur", woord: /^(oranje|orange)$/, naam: "oranje" },
  { kenmerk: "kleur", woord: /^(goud|gouden|gold|golden)$/, naam: "goud" },
  { kenmerk: "kleur", woord: /^(zilver|zilveren|silver)$/, naam: "zilver" },
  { kenmerk: "motief", woord: /bloem|^(flowers?|floral|blossom)$/, naam: "bloemen" },
  { kenmerk: "motief", woord: /^(leaf|leaves|foliage)$/, naam: "bladeren" },
  { kenmerk: "motief", woord: /^stripes?$/, naam: "strepen" },
  { kenmerk: "motief", woord: /^forest$/, naam: "bos" },
  { kenmerk: "motief", woord: /^clouds?$/, naam: "wolken" },
  { kenmerk: "motief", woord: /^landscape$/, naam: "landschap" },
];

/** De stammen van een product: van de titel, en van elke waarde van zijn kenmerken. Eén keer per product berekend, want elke zoekopdracht loopt ze allemaal af. */
type Woordenschat = { titel: Set<string>; waarden: string[][] };
const WOORDENSCHAT = new WeakMap<Product, Woordenschat>();
function woordenschat(p: Product): Woordenschat {
  let w = WOORDENSCHAT.get(p);
  if (!w) {
    const inTitel = woordenVan(p.title);
    const afgeleid = IN_TITEL.filter(({ kenmerk, woord }) => !p.facets[kenmerk]?.length && inTitel.some((x) => woord.test(x))).map(({ naam }) => naam);
    // "Goud/metallic" en "Steen / beton" zijn twee namen voor hetzelfde: één ervan volstaat.
    const waarden = [...KENMERKEN.flatMap((k) => p.facets[k] ?? []).flatMap((x) => x.split("/")), ...(p.brand ? [p.brand] : []), ...afgeleid];
    w = { titel: new Set(inTitel.map(stam)), waarden: waarden.map(stammen).filter((s) => s.length > 0) };
    WOORDENSCHAT.set(p, w);
  }
  return w;
}

/**
 * Producten waarvan de titel precies de zoekterm is, vooraan: wie "Dino" of "Grafisch" typt, zoekt dat ontwerp. De
 * soort en het merk tellen niet mee ("Behang Dino"). De rest blijft in de volgorde van Shopify.
 */
export function exacteTitelEerst(q: string, producten: Product[]): Product[] {
  const zelfde = (a: Set<string>, b: Set<string>) => a.size > 0 && a.size === b.size && [...a].every((x) => b.has(x));
  const gevraagd = new Set(stammen(q));
  const exact = new Set(
    producten.filter((p) => {
      const { titel } = woordenschat(p);
      if (zelfde(gevraagd, titel)) return true;
      const bijzaak = new Set([...(p.facets.type ?? []), p.brand ?? ""].flatMap(stammen));
      const kern = (s: Set<string>) => new Set([...s].filter((x) => !bijzaak.has(x)));
      return zelfde(kern(gevraagd), kern(titel));
    }),
  );
  return exact.size ? [...exact, ...producten.filter((p) => !exact.has(p))] : producten;
}

/**
 * De lijst van de site zelf, als elk woord van de zoekterm iets is wat de site kent: een afdeling, merk of
 * productsoort ("tapijten", "tarkett"), eventueel met kenmerken erbij ("blauw behang", "behang met bloemen").
 * Dan staat er precies wat op die pagina staat, met dezelfde filters en aantallen. Shopify zoekt ook in namen
 * en op betekenis: "tapijten" gaf 147 keer behang en miste vier tapijten (./zoeken.ts).
 *
 * `zonderAfdeling`: ook als er enkel kenmerken staan ("wit"), over de hele catalogus.
 */
export async function eigenLijst(q: string, opties: { zonderAfdeling?: boolean } = {}): Promise<Product[] | undefined> {
  const lijst = await zoekEigen(q, opties);
  if (lijst || opties.zonderAfdeling) return lijst;
  // "Donkergrijze tapijten": de site kent bij tapijten enkel grijs. Dan die, in de volgorde van Shopify.
  const gewoon = gewoneKleur(q);
  return gewoon === plat(q) ? undefined : zoekEigen(gewoon, opties);
}

/** Elke samengestelde kleur als haar gewone kleur: "mintgroene gordijnen" wordt "groen gordijnen". */
const gewoneKleur = (q: string) =>
  plat(q)
    .split(/\s+/)
    .map((w) => {
      const recht = w.replace(/groene$/, "groen").replace(/grijze$/, "grijs").replace(/gele$/, "geel").replace(/paarse$/, "paars").replace(/rode$/, "rood").replace(/(blauw|bruin)e$/, "$1");
      return IN_TITEL.find(({ kenmerk, woord }) => kenmerk === "kleur" && woord.test(recht))?.naam ?? w;
    })
    .join(" ");

/**
 * De producten van de afdeling, soort of het merk dat de zoekterm noemt, ook als de site de rest niet kent ("tapijt
 * woonkamer", "gouden gordijnen"). Wat Shopify vindt, blijft dan daarbinnen (./zoeken.ts). Noemt de klant twee
 * afdelingen ("behang en gordijnen") of geen, dan undefined: dan is er niets te beperken.
 *
 * `genoemd`: producten met precies de naam die overblijft. "Behang papercut" is het tapijt Papercut, dat Shopify dan niet geeft.
 * `onder`: de producten zelf, als de klant een onderverdeling met "&" noemt. Shopify kent "buitentapijt" niet en vindt
 * er bij "buitentapijt balkon" hoogstens één: dan volgt de rest van de onderverdeling (AUD-08).
 * `onderwerp`: de term noemt de afdeling enkel in een samenstelling ("kindertapijt", "babybehang") of als "muursticker". Dan
 * blijft de volgorde van Shopify staan, ook voor een ontwerp van elders: "kindertapijt playcity" is een vasttapijt (RT-49).
 * Dit zijn de producten van dat onderwerp, voor als Shopify er geen enkel vindt ("kindertapijten jongens").
 */
export async function genoemdeLijst(q: string): Promise<{ ids: Set<string>; genoemd: Product[]; onder?: Product[]; onderwerp?: Product[] } | undefined> {
  const gevraagd = new Set(stammen(q));
  const [{ bestemmingen }, tree, alle] = await Promise.all([kaart(), catalog.getTree(), catalog.getAllProducts()]);
  const gebruikt = new Set<string>();
  const alleIn = (s: string[]) => {
    const ja = s.length > 0 && s.every((x) => gevraagd.has(x));
    if (ja) for (const x of s) gebruikt.add(x);
    return ja;
  };
  const noemt = (naam: string) => alleIn(stammen(naam));
  // Enkel de afdelingen zelf en de categorieën van een soort (Vinyl, Vasttapijt). "Babybehang" is een onderwerp: dat noemt
  // enkel zijn afdeling, zodat "babybehang vinyl" geen vinylvloeren geeft (RT-48).
  const plaatsen = new Set<string>();
  let onderId: string | undefined;
  let onderwerp: Product[] | undefined;
  for (const b of bestemmingen) {
    if (!("categorie" in b) || !tree.byId.has(b.categorie.id)) continue;
    const { id, name, trail } = b.categorie;
    if (b.andereNaam !== undefined ? alleIn(b.stammen) : !trail || name.includes(" & ") ? namenVan(b.categorie).some(noemt) : b.gewicht === 0 && noemt(name)) {
      if (trail && name.includes(" & ")) onderId = id;
      else plaatsen.add(id);
    } else if (trail && heetNaarAfdeling(b.categorie) && noemt(name)) {
      plaatsen.add(ancestry(tree, id)[0].id);
      onderwerp = await catalog.getProductsInCategory(id);
    }
  }
  const idsVan = async (id: string) => new Set((await catalog.getProductsInCategory(id)).map((p) => p.id));
  const lijsten = await Promise.all([...plaatsen].map(idsVan));
  for (const soort of new Set(alle.flatMap((p) => p.facets.type ?? []))) {
    const anders = (ANDERE_SOORT[soort] ?? []).filter(noemt).length > 0;
    if (!noemt(soort) && !anders) continue;
    const lijst = alle.filter((p) => p.facets.type?.includes(soort));
    lijsten.push(new Set(lijst.map((p) => p.id)));
    if (anders) onderwerp = lijst;
  }
  const merken = new Set(alle.flatMap((p) => (p.brand ? [p.brand, merkVan(p.brand)] : [])).filter(noemt));
  if (merken.size) lijsten.push(new Set(alle.filter((p) => p.brand && (merken.has(p.brand) || merken.has(merkVan(p.brand)))).map((p) => p.id)));
  if (lijsten.length === 0 && !onderId) return undefined;
  // De doorsnede: "tapijt" en "vasttapijt" samen geeft vasttapijt. Leeg = twee verschillende afdelingen.
  const doorsnede = (l: Set<string>[]) => l.reduce((a, b) => new Set([...a].filter((id) => b.has(id))));
  let samen = doorsnede(onderId ? [...lijsten, await idsVan(onderId)] : lijsten);
  // "Ragolle buitentapijt": dat merk heeft er geen. Dan de tapijten van Ragolle, niet heel de winkel (AUD-06).
  if (!samen.size && onderId) {
    onderId = undefined;
    samen = doorsnede(lijsten);
  }
  if (!samen.size) return undefined;
  const rest = [...gevraagd].filter((x) => !gebruikt.has(x));
  const heet = (p: Product) => {
    const { titel } = woordenschat(p);
    const bijzaak = new Set([...(p.facets.type ?? []), p.brand ?? ""].flatMap(stammen));
    return rest.length > 0 && rest.every((x) => titel.has(x)) && [...titel].every((x) => bijzaak.has(x) || rest.includes(x));
  };
  const genoemd = alle.filter(heet);
  if (!onderId) return { ids: samen, genoemd, onderwerp: onderwerp?.filter((p) => samen.has(p.id)) };
  // Een naam uit een andere afdeling ("Terras" is ook een gordijnstof) hoort niet bij "buitentapijt terras".
  const afdeling = await idsVan(ancestry(tree, onderId)[0].id);
  return { ids: samen, genoemd: genoemd.filter((p) => afdeling.has(p.id)), onder: alle.filter((p) => samen.has(p.id)) };
}

async function zoekEigen(q: string, { zonderAfdeling = false }: { zonderAfdeling?: boolean }): Promise<Product[] | undefined> {
  const gevraagd = new Set(stammen(q));
  if (gevraagd.size === 0) return undefined;
  const tree = await catalog.getTree();
  const [{ bestemmingen }, alle] = await Promise.all([kaart(), catalog.getAllProducts()]);

  // De naam die de meeste woorden van de zoekterm dekt: "ronde tapijten" vóór "tapijten". Bij gelijke stand eerst
  // de afdeling, dan het merk, dan de soort. Staat er "op maat", dan telt een naam met die woorden erin voor.
  const voluit = plat(q);
  type Basis = { stammen: Set<string>; voluit: boolean; lijst: () => Product[] | Promise<Product[]> };
  let basis: Basis | undefined;
  /** Elke afdeling en soort die de klant noemt, ook als ze de basis niet wordt. */
  const genoemd: Basis[] = [];
  const kandidaat = (naam: string, lijst: Basis["lijst"], isMerk = false) => {
    const s = isMerk && zelfdeMerk(q, naam) ? gevraagd : new Set(stammen(naam));
    if (s.size === 0 || ![...s].every((x) => gevraagd.has(x))) return;
    const isVoluit = / op maat/.test(voluit) && plat(naam) === voluit;
    if (!isMerk) genoemd.push({ stammen: s, voluit: isVoluit, lijst });
    if (!basis || s.size > basis.stammen.size || (s.size === basis.stammen.size && isVoluit && !basis.voluit)) basis = { stammen: s, voluit: isVoluit, lijst };
  };
  for (const b of bestemmingen) {
    // Een menupunt met een filter ("Fotobehang") is geen categorie in de boom: dat is een productsoort, verderop.
    if (!("categorie" in b) || !tree.byId.has(b.categorie.id)) continue;
    const { id } = b.categorie;
    for (const naam of namenVan(b.categorie)) kandidaat(naam, () => catalog.getProductsInCategory(id));
  }
  for (const { woorden, categorie: id } of ANDERE_NAAM) if (tree.byId.has(id)) for (const x of woorden) kandidaat(x, () => catalog.getProductsInCategory(id));
  for (const merk of new Set(alle.flatMap((p) => (p.brand ? [p.brand, merkVan(p.brand)] : [])))) kandidaat(merk, () => alle.filter((p) => p.brand === merk || (p.brand && merkVan(p.brand) === merk)), true);
  for (const soort of new Set(alle.flatMap((p) => p.facets.type ?? []))) {
    // "Fotobehang" is ook Fotobehang op maat, tenzij de klant dat laatste voluit schrijft.
    const zelfde = (t: string) => (plat(soort) === voluit && / op maat/.test(voluit) ? t === soort : stammen(t).join() === stammen(soort).join());
    kandidaat(soort, () => alle.filter((p) => p.facets.type?.some(zelfde)));
  }
  if (!basis && !zonderAfdeling) return undefined;

  const lijst = basis ? await basis.lijst() : alle;
  const rest = [...gevraagd].filter((x) => !basis?.stammen.has(x));
  if (rest.length === 0) return lijst.length ? lijst : undefined;
  // "Vinyl behang" noemt twee afdelingen die niets gemeen hebben. Vinyl is dan geen kenmerk: enkel de muurstickers bij
  // Behang zijn van vinyl, en die vraagt de klant niet. Shopify weet het dan beter (RT-48).
  const erin = new Set(lijst.map((p) => p.id));
  for (const g of genoemd) if (![...g.stammen].every((x) => basis?.stammen.has(x)) && !(await g.lijst()).some((p) => erin.has(p.id))) return undefined;
  /** De woorden van de zoekterm die een kenmerk van dit product zijn. Een kenmerk van twee woorden telt enkel volledig. */
  const kenmerken = (p: Product) =>
    new Set(
      woordenschat(p).waarden.flatMap((s) => (s.every((x) => gevraagd.has(x)) ? s : [])),
    );
  const metKenmerken = lijst.map((p) => ({ p, heeft: kenmerken(p) }));
  // Eén woord dat geen enkel product als kenmerk heeft ("berber", een ontwerpnaam): dan weet Shopify het beter.
  if (!rest.every((x) => metKenmerken.some(({ heeft }) => heeft.has(x)))) return undefined;
  const uit = metKenmerken.filter(({ p, heeft }) => {
    const inTitel = woordenschat(p).titel;
    return rest.every((x) => heeft.has(x) || inTitel.has(x));
  });
  return uit.length ? uit.map(({ p }) => p) : undefined;
}

export function uniek<T>(lijst: (T | undefined)[], sleutel: (x: T) => string): T[] {
  const gezien = new Set<string>();
  return lijst.filter((x): x is T => x !== undefined && !gezien.has(sleutel(x)) && Boolean(gezien.add(sleutel(x))));
}

/**
 * "Bedoelt u …?" bij een zoekterm met een tikfout: elk onbekend woord wordt vervangen door het
 * dichtstbijzijnde woord van de site. Lijkt er geen genoeg op, dan is er geen voorstel.
 */
export async function bedoeldeTerm(q: string): Promise<string | undefined> {
  const { woorden, bekend } = await kaart();
  let anders = false;
  const uit = plat(q)
    .split(/\s+/)
    .map((w) => {
      if (w.length < 4 || VULWOORDEN.has(w) || bekend.has(stam(w))) return w;
      const marge = w.length >= 8 ? 2 : 1;
      // Een andere eerste letter is zelden een tikfout: "linnen" is geen "binnen".
      const [beste] = woorden.filter((k) => k.length >= 4 && k[0] === w[0]).map((k) => ({ k, d: afstand(w, k) })).filter((x) => x.d <= marge).sort((a, b) => a.d - b.d);
      if (!beste) return w;
      anders = true;
      return beste.k;
    })
    .join(" ");
  return anders ? uit : undefined;
}
