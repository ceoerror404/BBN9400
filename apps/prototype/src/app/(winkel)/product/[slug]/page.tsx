import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { categorieDoel } from "@/lib/catalog/menu-data";
import { catalog } from "@/lib/catalog/repository";
import type { Product } from "@/lib/catalog/types";
import { visibleChildren } from "@/lib/catalog/tree";
import { toCard } from "@/lib/catalog/view";
import { routes } from "@/lib/routes";
import { isIndexable } from "@/lib/catalog/product";
import { brandSlug, merkVan } from "@/lib/catalog/brands";
import { breadcrumbJsonLd, categoryCrumbs, productJsonLd, productMetaDescription, productMetaTitle } from "@/lib/site/seo";
import { JsonLd } from "@/components/seo/json-ld";
import { maatwerkVoor } from "@/lib/site/maatwerk";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Carousel } from "@/components/ui/carousel";
import { SectieKop } from "@/components/ui/sectie-kop";
import { ProductCard } from "@/components/catalog/product-card";
import { ProductView } from "@/components/product/product-view";
import { ProductInfo } from "@/components/product/product-info";
import { RecentlyViewed } from "@/components/commerce/recently-viewed";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  // ± 2.400 producten (straks 14k): niet vooraf bouwen maar bij het eerste bezoek, daarna gecachet.
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await catalog.getProductBySlug(decodeURIComponent((await params).slug));
  if (!p) return { title: "Product niet gevonden" };
  return {
    title: productMetaTitle(p, await catalog.getAllProducts()),
    description: productMetaDescription(p),
    alternates: { canonical: routes.product(p.slug) },
    openGraph: { images: p.images.slice(0, 1).map((i) => ({ url: `${i.src}${i.src.includes("?") ? "&" : "?"}width=1200`, alt: i.alt })) },
    // Fotoloze producten blijven uit de index tot ze verrijkt zijn (architectuur.md).
    ...(isIndexable(p) ? {} : { robots: { index: false, follow: true } }),
  };
}

/** Afstanden in de rangschikking van de categorie: dichtbij én verder weg, zodat elk product snel bereikbaar is. */
const SPREIDING = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233];

/** Andere ontwerpen uit dezelfde collectie van hetzelfde merk, de populairste eerst. */
const uitCollectie = (product: Product, all: Product[]) =>
  product.line ? all.filter((p) => p.line === product.line && p.brand === product.brand && p.id !== product.id).sort((a, b) => b.popularity - a.popularity) : [];

/** Vanaf zoveel andere ontwerpen krijgt de collectie een eigen rij; minder staan vooraan bij de verwante producten. */
const EIGEN_RIJ = 3;

/**
 * "Andere producten uit deze afdeling": eerst `vooraan` (een kleine collectie zonder eigen rij), dan
 * producten uit dezelfde (sub)categorie op gespreide afstand in de rangschikking,
 * aangevuld met de populairste van de afdeling. Vroeger toonde elke productpagina dezelfde tien
 * populairste: ±3.100 van de 4.100 producten kregen zo geen enkele interne link (enkel de
 * sitemap). Nu is elk product via interne links bereikbaar, in hoogstens ±8 klikken.
 */
function ookLeuk(product: Product, all: Product[], afdeling: Product[], vooraan: Product[], alGetoond: Product[]): Product[] {
  const opPopulariteit = (a: Product, b: Product) => b.popularity - a.popularity;
  const rij = all.filter((p) => p.primaryCategoryId === product.primaryCategoryId).sort(opPopulariteit);
  const plaats = rij.findIndex((p) => p.id === product.id);
  const gespreid = SPREIDING.filter((k) => k < rij.length).map((k) => rij[(plaats + k) % rij.length]);
  const populair = afdeling
    .filter((p) => p.id !== product.id)
    .sort((a, b) => Number(b.categoryIds.includes(product.primaryCategoryId)) - Number(a.categoryIds.includes(product.primaryCategoryId)) || opPopulariteit(a, b));
  const weg = new Set(alGetoond.map((p) => p.id));
  return [...new Map([...vooraan, ...gespreid, ...populair].filter((p) => !weg.has(p.id)).map((p) => [p.id, p])).values()].slice(0, 10);
}

/**
 * Productdetail. Plat pad /product/<slug> (architectuur.md §URL-structuur): het
 * kruimelpad volgt de primaire categorie, niet de URL.
 */
export default async function ProductPage({ params }: Props) {
  // Oude WooCommerce-URL's komen hier niet: src/proxy.ts stuurt ze door (lib/site/oude-urls.ts).
  const product = await catalog.getProductBySlug(decodeURIComponent((await params).slug));
  if (!product) notFound();

  const trail = await catalog.getCategoryTrail(product.primaryCategoryId);
  const primary = trail[trail.length - 1];
  // De zichtbare links gaan naar dezelfde lijst als het menu; de JSON-LD houdt het adres van de categorie zelf.
  const doelen = await Promise.all(trail.map(categorieDoel));
  const maatwerk = maatwerkVoor(trail[0]?.id);
  const all = await catalog.getAllProducts();
  const collectie = uitCollectie(product, all);
  const eigenRij = collectie.length >= EIGEN_RIJ ? collectie.slice(0, 10) : [];
  const related = ookLeuk(product, all, await catalog.getProductsInCategory(trail[0].id), eigenRij.length ? [] : collectie, eigenRij).map(toCard);

  // "Ontdek ook" (referentie: "Découvrez aussi"): het kruimelpad, de zustercategorieën
  // en het merk.
  const tree = await catalog.getTree();
  const parent = primary?.parentId ? tree.byId.get(primary.parentId) : undefined;
  const categorieen = [...trail, ...(parent ? visibleChildren(parent).filter((c) => c.id !== primary.id) : [])];
  const discover = [
    ...(await Promise.all(categorieen.map(async (c) => ({ label: c.name, href: await categorieDoel(c) })))),
    ...(product.brand ? [{ label: `Meer van ${merkVan(product.brand)}`, href: routes.brand(brandSlug(merkVan(product.brand))) }] : []),
  ];

  return (
    <div className="shell">
      <JsonLd data={productJsonLd(product, primary?.name)} />
      <JsonLd data={breadcrumbJsonLd([...categoryCrumbs(trail), { name: product.title, path: routes.product(product.slug) }])} />
      <Breadcrumbs items={[{ label: "Catalogus", href: routes.catalog() }, ...trail.map((t, i) => ({ label: t.name, href: doelen[i] })), { label: product.title }]} />
      {/* Geen <Suspense>/useSearchParams rond de PDP: alles staat in de server-HTML (B02). */}
      <ProductView
        product={product}
        maatwerk={maatwerk}
        info={<ProductInfo product={product} category={primary ? { name: primary.name, href: doelen[doelen.length - 1] } : undefined} />}
      />

      {product.line && eigenRij.length > 0 && (
        <section aria-labelledby="collectie" className="sectie">
          <SectieKop id="collectie" titel="Uit dezelfde collectie" link={{ label: `Collectie ${product.line}`, href: routes.search(product.line) }} />
          <Carousel label="Uit dezelfde collectie">
            {eigenRij.map(toCard).map((c, i) => (
              <ProductCard key={c.id} product={c} tone={i} />
            ))}
          </Carousel>
        </section>
      )}

      {related.length > 0 && (
        <section aria-labelledby="ook-leuk" className="sectie">
          <SectieKop id="ook-leuk" titel="Andere producten uit deze afdeling" />
          <Carousel label="Andere producten uit deze afdeling">
            {related.map((c, i) => (
              <ProductCard key={c.id} product={c} tone={i} />
            ))}
          </Carousel>
        </section>
      )}

      <RecentlyViewed zonder={[product.id]} />

      <nav aria-labelledby="ontdek-ook" className="sectie">
        <SectieKop id="ontdek-ook" titel="Bekijk ook" />
        <ul role="list" className="flex flex-wrap gap-2">
          {discover.map((d) => (
            <li key={d.href}>
              <Link href={d.href} className="chip">
                {d.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
