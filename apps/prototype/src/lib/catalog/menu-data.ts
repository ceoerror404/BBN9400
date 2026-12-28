/**
 * Het megamenu (enkel serverzijdig): de menuboom uit menu.ts, aangevuld met het productaantal
 * per categorie, één sfeerfoto per afdeling, de merken per afdeling en een dienstkaart die bij de
 * afdeling past. Apart van menu.ts, zodat client-componenten dat bestand veilig kunnen
 * importeren (deze module leest de catalogus).
 */
import { catalog } from "./repository";
import { getBrands, merkVan } from "./brands";
import { compactSrc } from "./cdn";
import { applyFilters, waardeId } from "./filters";
import { sfeerfotos } from "./imagery";
import { toMenu, type MenuNode } from "./menu";
import type { CategoryTree } from "./tree";
import type { CategoryId, CategoryNode, Product } from "./types";
import { BEELD, type TegelBeeld } from "@/data/beelden";
import { REKENHULP } from "@/data/rekenhulp";
import { ingangFoto } from "@/lib/inhoud/home";
import { routes } from "@/lib/routes";
import { SITE } from "@/lib/site/config";
import { maatwerkVoor, type Maatwerk } from "@/lib/site/maatwerk";
import { RAAMDECORATIE } from "@/lib/site/navigation";
import { STREEK } from "@/lib/site/teksten";

const DIENST: Record<Maatwerk, NonNullable<MenuNode["dienst"]>> = {
  stoffen: { titel: "Gratis opmeting aan huis", tekst: `${STREEK[0].toUpperCase()}${STREEK.slice(1)}. De opmeting verplicht u tot niets.`, href: routes.measurement(), icon: "ruler" },
  tapijten: { titel: "Tapijt op maat", tekst: "Staat uw maat er niet bij? Vraag een offerte.", href: routes.service("tapijt-op-maat"), icon: "ruler" },
  vloer: { titel: "Vasttapijt laten leggen", tekst: `Wij komen gratis opmeten ${STREEK}. Vakmannen leggen uw vasttapijt.`, href: routes.service("vasttapijt-en-vloeren"), icon: "home" },
  behang: { titel: "Stalenboeken en opmeting", tekst: `Bekijk de collecties in ${SITE.address.city} of vraag een gratis opmeting aan huis aan.`, href: routes.service("behang-en-fotobehang"), icon: "grid" },
  winkel: { titel: "Stalenboeken in de winkel", tekst: `Bekijk de collecties in het echt in ${SITE.address.city}, ${SITE.hoursShort}.`, href: routes.store(), icon: "grid" },
};

const AFDELING_BEELD: Record<CategoryId, TegelBeeld> = {
  c05: BEELD.ingangGordijnen,
  c02: BEELD.ingangBehang,
  c04: BEELD.ingangVloer,
  c03: BEELD.ingangTapijten,
};

/**
 * Wat klanten bij naam zoeken maar in Shopify geen (volledige) collectie heeft: een link naar de
 * gefilterde lijst van de afdeling. Enkel getoond als de lijst producten heeft. Bestaat er al een
 * subcategorie met die naam, dan wijst die naar de lijst met de meeste producten.
 */
type Gefilterd = { onder: CategoryId; name: string; filter: string; waarde: string };
const GEFILTERD: Gefilterd[] = [
  { onder: "c05", name: "Effen stoffen", filter: "motief", waarde: "Effen" },
  { onder: "c02", name: "Fotobehang", filter: "type", waarde: "Fotobehang" },
  { onder: "c02", name: "Fotobehang op maat", filter: "type", waarde: "Fotobehang op maat" },
  { onder: "c04", name: "Tapijttegels", filter: "type", waarde: "Tapijttegel" },
];

const klein = (i: TegelBeeld | undefined): TegelBeeld | undefined => (i ? { src: compactSrc(i.src), alt: "", ...(i.onderaan ? { onderaan: true } : {}) } : undefined);

/** De gefilterde lijst van de afdeling (`producten`), als ze meer toont dan de eigen subcategorie (`eigen` producten, 0 = bestaat niet). */
function gefilterdeLijst(g: Gefilterd, afdelingHref: string, producten: Product[], eigen: number): { id: string; href: string; producten: Product[] } | undefined {
  const id = waardeId(g.waarde);
  const gevonden = applyFilters(producten.map((p) => ({ ...p, price: null })), { [g.filter]: [id] }, false);
  return gevonden.length > eigen ? { id, href: `${afdelingHref}?${g.filter}=${id}`, producten: gevonden } : undefined;
}

/**
 * Waar een link naar een subcategorie naartoe gaat, overal op de site: haar eigen lijst, of de
 * gefilterde lijst van de afdeling als die meer producten toont. Zonder deze functie gaf
 * "Effen stoffen" in het menu 129 producten en elders 4.
 */
export async function categorieDoel(node: CategoryNode): Promise<string> {
  const g = GEFILTERD.find((x) => x.onder === node.parentId && waardeId(x.name) === waardeId(node.name));
  const afdeling = g && (await catalog.getTree()).byId.get(g.onder);
  if (!g || !afdeling) return routes.category(node);
  const [alle, eigen] = await Promise.all([catalog.getProductsInCategory(afdeling.id), catalog.getProductsInCategory(node.id)]);
  return gefilterdeLijst(g, routes.category(afdeling), alle, eigen.length)?.href ?? routes.category(node);
}

/**
 * De menunaam van een gefilterde lijst ("Fotobehang", "Tapijttegels", "Effen stoffen"), voor de titel
 * van die pagina. Enkel als precies dat ene filter gekozen is; anders is het gewoon de afdeling met filters.
 */
export function filterNaam(afdeling: CategoryId, selectie: Record<string, string[] | undefined>): string | undefined {
  const gekozen = Object.entries(selectie).flatMap(([filter, waarden]) => (waarden ?? []).map((waarde) => ({ filter, waarde })));
  if (gekozen.length !== 1) return undefined;
  return GEFILTERD.find((g) => g.onder === afdeling && g.filter === gekozen[0].filter && waardeId(g.waarde) === gekozen[0].waarde)?.name;
}

function metGefilterd(afdeling: MenuNode, producten: Product[]): MenuNode[] {
  const uit = [...afdeling.children];
  for (const g of GEFILTERD.filter((x) => x.onder === afdeling.id)) {
    const bestaand = uit.findIndex((c) => waardeId(c.name) === waardeId(g.name));
    const lijst = gefilterdeLijst(g, afdeling.href, producten, uit[bestaand]?.count ?? 0);
    if (!lijst) continue;
    const rij: MenuNode = { id: `f-${afdeling.id}-${lijst.id}`, name: g.name, slug: lijst.id, href: lijst.href, image: klein(sfeerfotos(lijst.producten, 1)[0]), count: lijst.producten.length, children: [] };
    if (bestaand >= 0) uit[bestaand] = rij;
    else uit.push(rij);
  }
  if (afdeling.id === "c05") uit.push({ id: "raamdecoratie-op-maat", name: RAAMDECORATIE.label, slug: "raamdecoratie-op-maat", href: RAAMDECORATIE.href, children: [] });
  return uit;
}

let cache: { tree: CategoryTree; menu: MenuNode[] } | undefined;

export async function toMegaMenu(): Promise<MenuNode[]> {
  const tree = await catalog.getTree();
  if (cache?.tree === tree) return metFotos(cache.menu, tree);

  // Merken per afdeling (hoofdcategorie van het product), meeste producten eerst.
  const perAfdeling = new Map<CategoryId, Map<string, number>>();
  for (const p of await catalog.getAllProducts()) {
    if (!p.brand) continue;
    const root = (await catalog.getCategoryTrail(p.primaryCategoryId))[0]?.id;
    if (!root) continue;
    const m = perAfdeling.get(root) ?? new Map<string, number>();
    m.set(merkVan(p.brand), (m.get(merkVan(p.brand)) ?? 0) + 1);
    perAfdeling.set(root, m);
  }
  const merkInfo = new Map((await getBrands()).map((b) => [b.name, b]));

  const verrijk = async (n: MenuNode, diepte: number): Promise<MenuNode> => {
    const producten = await catalog.getProductsInCategory(n.id);
    const node: MenuNode = { ...n, image: undefined, count: producten.length, children: await Promise.all(n.children.map((c) => verrijk(c, diepte + 1))) };
    if (diepte > 1) return node;
    node.children = metGefilterd(node, producten);
    node.merken = [...(perAfdeling.get(n.id) ?? new Map<string, number>()).entries()]
      .sort((a, b) => b[1] - a[1])
      .flatMap(([naam]) => {
        const b = merkInfo.get(naam);
        return b ? [{ name: b.name, href: routes.brand(b.slug), logo: b.logo?.src }] : [];
      });
    const soort = maatwerkVoor(n.id);
    node.dienst =
      soort === "behang" && REKENHULP.aan
        ? { titel: "Hoeveel rollen hebt u nodig?", tekst: "Bij veel behangen rekent u het uit op de productpagina, met de maten van uw muur.", href: n.href, icon: "ruler" }
        : DIENST[soort];
    return node;
  };

  const menu = await Promise.all(toMenu(tree).map((n) => verrijk(n, 1)));
  cache = { tree, menu };
  return metFotos(menu, tree);
}

/**
 * De foto per afdeling, buiten de cache: Brunic kan ze in Shopify wisselen zonder nieuwe build.
 * Subcategorieën zijn tekstlinks; een gefilterde rij draagt een foto voor de zoekpagina.
 */
const metFotos = (menu: MenuNode[], tree: CategoryTree) =>
  Promise.all(menu.map(async (n) => ({ ...n, image: klein(await ingangFoto(tree.byId.get(n.id), AFDELING_BEELD[n.id])) })));
