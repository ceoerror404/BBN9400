/**
 * Homepage-inhoud: teksten, links en de herofoto komen uit de code (src/data/home.ts en STANDAARD hieronder).
 * Beslist op 28/12/2026. Het metaobject `pagina_home` in Shopify wordt niet meer gelezen:
 * wat daar staat, verandert niets op de site.
 */
import type { TegelBeeld } from "@/data/beelden";
import { HERO, INGANGEN, ONLINE_BESTELLEN } from "@/data/home";
import { viaOfferte } from "@/lib/catalog/product";
import { catalog } from "@/lib/catalog/repository";
import type { CategoryNode, ImageRef, Product } from "@/lib/catalog/types";
import { SITE } from "@/lib/site/config";
import { resolveDoel } from "@/lib/site/doel";
import { categorieInhoud } from "./categorie";
import { isVroegereFoto } from "./vroeger";

type Knop = { label: string; href: string };

export type HeroProduct = Knop & { soort: "stof" | "tapijt" | "behang"; kort: string; naam: string; staal: string };

export type HomeInhoud = {
  hero: { label?: string; title: string; titelRegels?: string[]; subtitle?: string; cta: Knop; secondary?: Knop; image: ImageRef; producten?: HeroProduct[] };
  ingangen: { title: string; subtitle?: string };
  online: { title: string; link: string };
  winkel: { label?: string; title: string; text: string; knopRoute: string };
  hulp: { title: string };
  merken: { title: string; cta: string };
};

const STANDAARD: Omit<HomeInhoud, "hero"> = {
  ingangen: { title: "Wat zoekt u?" },
  online: { title: "Meteen online te bestellen", link: "Volledig aanbod" },
  winkel: { title: `Onze winkel in ${SITE.address.city}`, text: "Kom stalen van gordijnstof, behang en vloeren bekijken en voelen. Breng de maten van uw raam, muur of vloer mee. Komt u voor één bepaald staal, bel dan eerst.", knopRoute: "Route" },
  hulp: { title: "Hulp bij het kiezen" },
  merken: { title: "Onze merken", cta: "Alle merken" },
};

export async function getHome(): Promise<HomeInhoud> {
  // Bestaat een product niet meer, dan valt enkel zijn kaartje weg.
  const producten = (
    await Promise.all(
      HERO.producten.map(async ({ product, variant, ...p }) => {
        const href = await resolveDoel({ product });
        return href ? [{ ...p, href: variant ? `${href}?variant=${variant}` : href }] : [];
      }),
    )
  ).flat();
  const hero: HomeInhoud["hero"] = {
    label: HERO.label,
    title: HERO.title,
    titelRegels: HERO.titelRegels,
    subtitle: HERO.subtitle,
    cta: HERO.cta,
    secondary: HERO.secondary,
    image: HERO.image,
    producten,
  };
  return { hero, ...STANDAARD };
}

/* ---------------- ingangen ---------------- */

export type Ingang = { title: string; href: string; image?: TegelBeeld };

/** De foto die Brunic zelf bij een categorie zette, anders `standaard`. */
export async function ingangFoto(node: CategoryNode | undefined, standaard: TegelBeeld | undefined): Promise<TegelBeeld | undefined> {
  if (!node) return standaard;
  const foto = (await categorieInhoud(node)).image;
  const eigen = foto && foto.src !== node.image?.src && !isVroegereFoto(foto);
  return eigen ? foto : (standaard ?? foto);
}

/** De ingangen van "Wat zoekt u?", enkel wat bestaat. Ook onder een zoekopdracht zonder resultaat. */
export async function getIngangen(): Promise<Ingang[]> {
  const tree = await catalog.getTree();
  const uit = await Promise.all(
    INGANGEN.map(async ({ title, doel, image }) => {
      const href = await resolveDoel(doel);
      const node = "categoryId" in doel ? tree.byId.get(doel.categoryId) : undefined;
      return href && !node?.hidden ? { title, href, image: await ingangFoto(node, image) } : undefined;
    }),
  );
  return uit.filter((i) => i !== undefined);
}

/* ---------------- meteen online te bestellen ---------------- */

const AANTAL_ONLINE = 8;
const teKoop = (p: Product | undefined): p is Product => Boolean(p && p.pricing === "fixed" && !viaOfferte(p) && p.images[0]?.src && p.variants.some((v) => v.price && v.availability !== "uitverkocht"));

/**
 * De producten uit data/home.ts die een prijs en een foto hebben. Valt er een weg, dan komt er een
 * ander product in de plaats: het meest aanbevolen van een merk en soort dat er nog niet bij staat.
 */
export async function getOnlineBestellen(): Promise<Product[]> {
  const gekozen = (await Promise.all(ONLINE_BESTELLEN.map((s) => catalog.getProductBySlug(s)))).filter(teKoop);
  if (gekozen.length < AANTAL_ONLINE) {
    const sleutel = (p: Product) => `${p.brand}|${p.facets.type?.[0]}`;
    const gezien = new Set(gekozen.map(sleutel));
    for (const p of [...(await catalog.getAllProducts())].sort((a, b) => b.popularity - a.popularity)) {
      if (gekozen.length >= AANTAL_ONLINE) break;
      if (gezien.has(sleutel(p)) || !teKoop(p)) continue;
      gezien.add(sleutel(p));
      gekozen.push(p);
    }
  }
  return gekozen.slice(0, AANTAL_ONLINE);
}
