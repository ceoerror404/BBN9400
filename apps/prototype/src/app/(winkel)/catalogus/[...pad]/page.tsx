import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { catalog } from "@/lib/catalog/repository";
import { allPaths, resolveDisplay, visibleChildren } from "@/lib/catalog/tree";
import { categoryImage, sfeerfotos } from "@/lib/catalog/imagery";
import { categorieInhoud } from "@/lib/inhoud/categorie";
import { toListingItem, VORM_VAN_CATEGORIE } from "@/lib/catalog/view";
import { buildListing, lijstIndex, paginaPad, toUrlParams } from "@/lib/catalog/listing";
import { aantalPaginas, parseListState, waardeId } from "@/lib/catalog/filters";
import { filterProfiel } from "@/data/filterprofielen";
import type { CategoryNode, Product } from "@/lib/catalog/types";
import { routes } from "@/lib/routes";
import { KLEUR_ONVOLLEDIG } from "@/lib/site/teksten";
import { normalize } from "@/lib/catalog/tekst";
import { categorieDoel, filterNaam } from "@/lib/catalog/menu-data";
import { breadcrumbJsonLd, categoryCrumbs, metaDescription } from "@/lib/site/seo";
import { maatwerkVoor } from "@/lib/site/maatwerk";
import { ARTICLES } from "@/data/content";
import { EXTRA_INGANGEN } from "@/data/categories";
import { CATEGORIE_OMSCHRIJVING, CATEGORIE_TITEL, CATEGORIE_VRAGEN } from "@/data/categorie-seo";
import { CategoryFaq } from "@/components/catalog/category-faq";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { CategoryHeader } from "@/components/catalog/category-header";
import { CategoryAbout } from "@/components/catalog/category-about";
import { SubcategoryStrip, type Ingang } from "@/components/catalog/subcategory-strip";
import { ProductListing } from "@/components/catalog/product-listing";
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
  const sp = await searchParams;
  const { pagina, indexeerbaar } = lijstIndex(sp);
  // "Effen behang", niet "Effen behang · Behang": de ouder enkel noemen als de naam hem nog niet zegt.
  const ouder = trail.at(-2);
  const zegtOuder = ouder && normalize(ouder.name).split(/\W+/).some((w) => w.length >= 4 && normalize(node.name).includes(w));
  // Eigen zoektitel waar de naam de zoekvraag niet dekt (bv. "tapis plein"), zie data/categorie-seo.ts.
  const titel = menuNaam(node, parseListState(toUrlParams(sp)).selection) ?? CATEGORIE_TITEL[node.id] ?? (zegtOuder ? node.name : trail.map((t) => t.name).reverse().join(" · "));
  return {
    title: pagina > 1 ? `${titel} – pagina ${pagina}` : titel,
    description: CATEGORIE_OMSCHRIJVING[node.id] ?? metaDescription(intro),
    alternates: { canonical: paginaPad(routes.category(node), pagina) },
    openGraph: image ? { images: [{ url: image.src, alt: image.alt }] } : undefined,
    ...(indexeerbaar ? {} : { robots: { index: false, follow: true } }),
  };
}

/**
 * Kwam de klant via een menulink met een filter ("Fotobehang" is Behang, gefilterd op die soort), dan is
 * die naam de titel. Een kleur of maat erbij verandert dat niet; een tweede soort wel.
 */
const menuNaam = (node: CategoryNode, keuze: Record<string, string[]>) =>
  Object.entries(keuze).map(([filter, waarden]) => filterNaam(node.id, { [filter]: waarden })).find(Boolean);

/** De ingangen van een afdeling of de zustercategorieën: naam, adres en foto. Geen twee met dezelfde foto (RT-43). */
async function ingangen(nodes: CategoryNode[]): Promise<Ingang[]> {
  const uit: Ingang[] = [];
  for (const c of nodes) uit.push({ href: await categorieDoel(c), name: c.name, image: await categoryImage(c, uit.flatMap((x) => (x.image ? [x.image.src] : []))) });
  return uit;
}

/** Soorten zonder eigen categorie (data/categories.ts): een ingang naar deze afdeling, gefilterd op die soort. */
function extraIngangen(node: CategoryNode, products: Product[], gekozen: string[]): (Ingang & { zin: string; link: string })[] {
  return (EXTRA_INGANGEN[node.id] ?? []).flatMap((x) => {
    const vanSoort = products.filter((p) => p.facets.type?.some((t) => waardeId(t) === x.type));
    if (vanSoort.length === 0) return [];
    const [image] = sfeerfotos(vanSoort, 1);
    return [{ name: x.naam, href: `${routes.category(node)}?type=${x.type}`, image: image ?? vanSoort[0].images[0], actief: gekozen.length === 1 && gekozen[0] === x.type, zin: x.zin, link: x.link }];
  });
}

/**
 * Eén template voor elke categoriediepte: titel, een lage strook met de ingangen (als er zijn), de
 * filters en meteen de producten. De tekst, de onderverdeling, de koopvragen en de tips staan onder de lijst.
 *
 * De filters staan op elke diepte in dezelfde kolom links (gsm: in de lade), zodat de klant ze niet
 * opnieuw moet zoeken. `?weergave=producten` (oude links) toont dezelfde lijst.
 *
 * Vanaf pagina 2 (`?pagina=N`) staat er enkel de lijst: de tekst en de koopvragen horen bij pagina 1,
 * en wie doorbladert komt voor de producten.
 */
export default async function CategoryPage({ params, searchParams }: Props) {
  const { pad } = await params;
  const sp = await searchParams;
  const { weergave } = sp;
  const node = await catalog.getCategoryByPath(pad);
  if (!node) notFound();

  const tree = await catalog.getTree();
  const trail = await catalog.getCategoryTrail(node.id);
  const afdeling = trail[0];
  const isAfdeling = resolveDisplay(node) === "overview";
  const parent = node.parentId ? tree.byId.get(node.parentId) : undefined;
  const inCategory = await catalog.getProductsInCategory(node.id);
  // Een pagina van de ongefilterde lijst die niet bestaat (voorbij de laatste) is een 404, geen
  // kopie van de laatste pagina: anders heeft de lijst eindeloos veel adressen.
  if (lijstIndex(sp).pagina > aantalPaginas(inCategory.length)) notFound();
  // Eén filtersysteem; de filters en hun volgorde komen uit het profiel van de hoofdcategorie.
  const listing = buildListing(inCategory.map((p) => toListingItem(p)), sp, {}, VORM_VAN_CATEGORIE[node.id], filterProfiel(afdeling.id));
  const verder = listing.state.page > 1;
  // Ondertitel en intro: Shopify-admin ("Categorie | Tekst en foto"), anders de standaardtekst.
  const { subtitle, intro } = await categorieInhoud(node);

  const extra = extraIngangen(node, inCategory, listing.state.selection.type ?? []);
  const naam = menuNaam(node, listing.state.selection);
  const kinderen = (await ingangen(visibleChildren(node))).map((k) => ({ ...k, actief: k.name === naam }));
  // Een lange rij schuift op gsm uit beeld: een eigen productsoort (Fotobehang) staat er dan vooraan.
  const strook: Ingang[] = (kinderen.length > 4 ? [...extra, ...kinderen] : [...kinderen, ...extra]).map(({ href, name, image, actief }: Ingang) => ({ href, name, image, actief }));
  const zusters = parent && kinderen.length === 0 ? (await ingangen(visibleChildren(parent).filter((c) => c.id !== node.id))) : [];

  const vragen = CATEGORIE_VRAGEN[node.id] ?? [];
  const crumbs = [{ label: "Catalogus", href: routes.catalog() }, ...trail.map((t) => ({ label: t.name, href: routes.category(t) })), ...(naam ? [{ label: naam }] : [])];
  // Het kruimelpad zegt waar de klant staat; de categorie zelf wordt dan een link terug naar pagina 1.
  const listCrumbs = weergave === "producten" ? [...crumbs, { label: "Alle producten" }] : verder ? [...crumbs, { label: `Pagina ${listing.state.page}` }] : crumbs;
  const zonderKleur = inCategory.filter((p) => !p.facets.kleur?.length).length;

  return (
    <div className="shell-inset">
      <JsonLd data={breadcrumbJsonLd(categoryCrumbs(trail))} />
      {/* De meting "collectie bekeken" (doet niets zolang de metingen uit staan). */}
      <CollectieTracker bron={node.bron} />
      <Breadcrumbs items={listCrumbs} />
      <CategoryHeader title={naam ?? node.name} intro={isAfdeling && !verder && !naam ? subtitle : undefined}>
        {/* De prijs op de kaarten is die van de rol. Dat moet de klant weten voor er iets in de mand ligt. */}
        {node.id === "s-tapijten-op-maat" && (
          <>
            De prijs bij het product is die per m² van de rol. Voor een tapijt op maat{" "}
            <Link href={routes.service("tapijt-op-maat")} className="font-medium text-ink underline underline-offset-2">
              vraagt u een offerte
            </Link>
            .
          </>
        )}
      </CategoryHeader>
      <SubcategoryStrip items={strook} label={`Onderverdeling van ${node.name}`} />

      <section id="alle-producten" aria-label={`Producten in ${node.name}`}>
        <ProductListing
          data={listing}
          // Bij de tapijten op maat is de klant er al: daar past de band van de winkel.
          promo={<PromoBanner soort={node.id === "s-tapijten-op-maat" ? "winkel" : maatwerkVoor(afdeling.id)} />}
          paginering={{}}
          // Wie op kleur filtert, mist producten waarvan de kleur nog niet ingevuld is: zeg dat erbij.
          noten={afdeling.id === "c02" && zonderKleur > inCategory.length / 20 ? { kleur: KLEUR_ONVOLLEDIG } : undefined}
        />
      </section>

      {!verder && (
        <CategoryAbout
          naam={node.name}
          intro={intro}
          zinnen={extra.map(({ zin, link, href }) => ({ zin, link, href }))}
          tegels={isAfdeling ? strook : []}
          links={zusters}
          linksTitel={parent ? `Meer in ${parent.name.toLowerCase()}` : undefined}
          faq={vragen.length > 0 ? <CategoryFaq naam={node.name} vragen={vragen} /> : null}
          articles={isAfdeling ? ARTICLES.filter((a) => a.relatedCategoryId === node.id) : []}
        />
      )}
    </div>
  );
}
