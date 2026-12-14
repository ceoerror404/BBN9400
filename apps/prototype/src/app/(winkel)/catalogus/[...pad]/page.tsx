import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { catalog } from "@/lib/catalog/repository";
import { allPaths, resolveDisplay, visibleChildren } from "@/lib/catalog/tree";
import { categoryImage, sfeerfotos } from "@/lib/catalog/imagery";
import { categorieInhoud } from "@/lib/inhoud/categorie";
import { toListingItem, VORM_VAN_CATEGORIE } from "@/lib/catalog/view";
import { buildListing, lijstIndex, paginaPad } from "@/lib/catalog/listing";
import { aantalPaginas } from "@/lib/catalog/filters";
import { filterProfiel } from "@/data/filterprofielen";
import type { CategoryNode } from "@/lib/catalog/types";
import { routes } from "@/lib/routes";
import { normalize } from "@/lib/catalog/tekst";
import { breadcrumbJsonLd, categoryCrumbs, metaDescription } from "@/lib/site/seo";
import { isOpMaat, maatwerkVoor } from "@/lib/site/maatwerk";
import { ARTICLES } from "@/data/content";
import { BEELD } from "@/data/beelden";
import { CATEGORIE_TITEL, CATEGORIE_VRAGEN } from "@/data/categorie-seo";
import { CategoryFaq } from "@/components/catalog/category-faq";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { CategoryHeader } from "@/components/catalog/category-header";
import { CategoryLanding } from "@/components/catalog/category-landing";
import { SubcategoryStrip } from "@/components/catalog/subcategory-strip";
import { ProductListing, type Paginering } from "@/components/catalog/product-listing";
import { PromoBanner } from "@/components/catalog/promo-banner";
import { JsonLd } from "@/components/seo/json-ld";
import { CollectieTracker } from "@/components/analytics/trackers";

type Props = { params: Promise<{ pad: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Alle categoriepaden vooraf renderen — komt rechtstreeks uit de categorieboom. */
export async function generateStaticParams() {
  return allPaths(await catalog.getTree()).map((pad) => ({ pad }));
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const node = await catalog.getCategoryByPath((await params).pad);
  if (!node) return { title: "Categorie niet gevonden" };
  const trail = await catalog.getCategoryTrail(node.id);
  const image = await categoryImage(node);
  const { intro } = await categorieInhoud(node);
  // Indexeerbaar: de categorie zelf en haar pagina's (?pagina=N), elk met een canonical naar zichzelf.
  // Gefilterde, gesorteerde of "alle producten"-weergaven: noindex + canonical naar de pagina waar
  // ze bij horen (geen facet-explosie in de index, architectuur.md §Filters).
  const { pagina, indexeerbaar } = lijstIndex(await searchParams);
  // "Effen behang", niet "Effen behang · Behang": de ouder enkel noemen als de naam hem nog niet zegt.
  const ouder = trail.at(-2);
  const zegtOuder = ouder && normalize(ouder.name).split(/\W+/).some((w) => w.length >= 4 && normalize(node.name).includes(w));
  // Eigen zoektitel waar de naam de zoekvraag niet dekt (bv. "tapis plein"), zie data/categorie-seo.ts.
  const titel = CATEGORIE_TITEL[node.id] ?? (zegtOuder ? node.name : trail.map((t) => t.name).reverse().join(" · "));
  return {
    title: pagina > 1 ? `${titel} – pagina ${pagina}` : titel,
    description: metaDescription(intro),
    alternates: { canonical: paginaPad(routes.category(node), pagina) },
    openGraph: image ? { images: [{ url: image.src, alt: image.alt }] } : undefined,
    ...(indexeerbaar ? {} : { robots: { index: false, follow: true } }),
  };
}

async function stripData(nodes: CategoryNode[]) {
  return Promise.all(
    nodes.map(async (c) => ({
      href: routes.category(c),
      name: c.name,
      image: await categoryImage(c),
      count: (await catalog.getProductsInCategory(c.id)).length,
    })),
  );
}

/**
 * Eén template voor elke categoriediepte; de weergave volgt uit de boom (resolveDisplay):
 * - overview (hoofdcategorie met kinderen): landingspagina zoals de referentie, met
 *   daaronder alle producten van de categorie; `?weergave=producten` = enkel de lijst
 * - mixed (diepere categorie met kinderen): strook subcategorieën + productlijst
 * - products (eindcategorie): strook zustercategorieën + productlijst
 *
 * Vanaf pagina 2 (`?pagina=N`) toont elke categorie enkel de lijst: geen landing, intro of
 * koopvragen. Die horen bij pagina 1, en wie doorbladert komt voor de producten.
 */
export default async function CategoryPage({ params, searchParams }: Props) {
  const { pad } = await params;
  const sp = await searchParams;
  const { weergave } = sp;
  const node = await catalog.getCategoryByPath(pad);
  if (!node) notFound();

  const tree = await catalog.getTree();
  const trail = await catalog.getCategoryTrail(node.id);
  const display = resolveDisplay(node);
  const children = visibleChildren(node);
  const parent = node.parentId ? tree.byId.get(node.parentId) : undefined;
  const siblings = parent ? visibleChildren(parent) : [];
  const inCategory = await catalog.getProductsInCategory(node.id);
  // Ondertitel en intro: Shopify-admin ("Categorie | Tekst en foto"), anders de standaardtekst.
  const { subtitle, intro } = await categorieInhoud(node);
  const crumbs = [{ label: "Catalogus", href: routes.catalog() }, ...trail.map((t) => ({ label: t.name, href: routes.category(t) }))];
  // Structured data + de meting "collectie bekeken" (doet niets zolang de metingen uit staan).
  const jsonLd = (
    <>
      <JsonLd data={breadcrumbJsonLd(categoryCrumbs(trail))} />
      <CollectieTracker bron={node.bron} />
    </>
  );
  const artikels = ARTICLES.filter((a) => a.relatedCategoryId === node.id || a.relatedCategoryId === trail[0].id);
  // Op-maatverhaal enkel waar Brunic maatwerk levert (stoffen, tapijten, vasttapijt); elders: kom naar de winkel.
  const maatwerk = maatwerkVoor(trail[0].id);
  const promo = <PromoBanner soort={maatwerk} />;
  // Eén filtersysteem; de filters en hun volgorde komen uit het profiel van de hoofdcategorie.
  const listing = buildListing(inCategory.map((p) => toListingItem(p)), sp, {}, VORM_VAN_CATEGORIE[node.id], filterProfiel(trail[0].id));
  // Een pagina van de ongefilterde lijst die niet bestaat (voorbij de laatste) is een 404, geen
  // kopie van de laatste pagina: anders heeft de lijst eindeloos veel adressen.
  if (lijstIndex(sp).pagina > aantalPaginas(inCategory.length)) notFound();
  // Pagina 2 of verder: enkel de lijst (zie hierboven).
  const verder = listing.state.page > 1;
  // Koopvragen van deze categorie; niet op de kale lijstweergave (?weergave=producten) van een afdeling.
  const vragen = weergave === "producten" || verder ? [] : (CATEGORIE_VRAGEN[node.id] ?? []);
  const faq = vragen.length > 0 ? <CategoryFaq naam={node.name} vragen={vragen} /> : null;
  // Paginanummers onder de lijst. Op een afdeling staat de lijst van pagina 1 onderaan de landing
  // (#alle-producten), en houdt `weergave=producten` de lijstweergave vast als de klant vanaf pagina 2 filtert.
  const paginering: Paginering = display === "overview" ? { anker: "alle-producten", lijstParams: { weergave: "producten" } } : {};

  if (display === "overview" && weergave !== "producten" && !verder) {
    const banner = await categoryImage(node);
    const subCards = await Promise.all(
      children.map(async (c) => ({
        href: routes.category(c),
        name: c.name,
        image: await categoryImage(c),
        links: visibleChildren(c).map((g) => ({ href: routes.category(g), name: g.name })),
        allHref: routes.category(c),
      })),
    );
    // Campagnebeelden: sfeerfoto's uit deze categorie die nog niet op de pagina staan.
    const [beeldAdvies, beeldNieuw] = sfeerfotos(inCategory, 2, [banner?.src ?? "", ...subCards.map((c) => c.image?.src ?? "")]);
    return (
      <>
        {jsonLd}
        <CategoryLanding
          crumbs={crumbs}
          title={node.name}
          subtitle={subtitle}
          intro={intro}
          image={banner}
          subCards={subCards}
          listing={
            <Suspense>
              <ProductListing data={listing} promo={promo} paginering={paginering} />
            </Suspense>
          }
          total={inCategory.length}
          campaigns={[
            maatwerk === "tapijten"
              ? { title: "Tapijt op maat", subtitle: "In de afmeting die u kiest, met advies over maat en kwaliteit", cta: "Meer weten", href: routes.service("tapijt-op-maat"), image: beeldAdvies ?? BEELD.dienstTapijtOpMaat }
              : isOpMaat(maatwerk)
                ? {
                    title: "Gratis opmeting aan huis",
                    subtitle: "Wij meten op, adviseren en laten plaatsen door vakmannen",
                    cta: "Opmeting aanvragen",
                    href: routes.measurement(),
                    image: beeldAdvies ?? BEELD.dienstOpmeting,
                  }
                : { title: "Kom langs in onze winkel", subtitle: "Stalenboeken bekijken en persoonlijk advies in Ninove", cta: "Route & openingsuren", href: routes.store(), image: beeldAdvies ?? BEELD.tegelInspiratie },
            { title: "Nieuw binnen", subtitle: `Het nieuwste in ${node.name.toLowerCase()}`, cta: "Ontdek", href: routes.newArrivals(node.slug), image: beeldNieuw ?? BEELD.tegelNieuw },
          ]}
          articles={artikels}
          faq={faq}
        />
      </>
    );
  }

  // Het kruimelpad zegt waar de klant staat; de categorie zelf wordt dan een link terug naar pagina 1.
  const listCrumbs = weergave === "producten" ? [...crumbs, { label: "Alle producten" }] : verder ? [...crumbs, { label: `Pagina ${listing.state.page}` }] : crumbs;

  return (
    <div className="shell-inset">
      {jsonLd}
      <Breadcrumbs items={listCrumbs} />
      <CategoryHeader title={weergave === "producten" ? `Alle producten: ${node.name}` : node.name} intro={verder ? undefined : intro} />

      {(display === "mixed" || display === "overview") && children.length > 0 && (
        <section aria-label={`Onderverdeling van ${node.name}`} className="mt-6">
          <SubcategoryStrip items={await stripData(children)} />
        </section>
      )}

      {display === "products" && siblings.length > 1 && (
        <section aria-label="Verwante categorieën" className="mt-6">
          <SubcategoryStrip items={await stripData(siblings)} activeHref={routes.category(node)} />
        </section>
      )}

      <section aria-label={`Producten in ${node.name}`} className="mt-6">
        <Suspense>
          <ProductListing data={listing} promo={promo} paginering={paginering} />
        </Suspense>
      </section>

      {faq}
    </div>
  );
}
