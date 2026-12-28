import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBrand, getBrands } from "@/lib/catalog/brands";
import { viaOfferte } from "@/lib/catalog/product";
import { catalog } from "@/lib/catalog/repository";
import { facetLabelsFor, toListingItem } from "@/lib/catalog/view";
import { buildListing, lijstIndex, paginaPad } from "@/lib/catalog/listing";
import { aantalPaginas } from "@/lib/catalog/filters";
import { routes } from "@/lib/routes";
import { breadcrumbJsonLd } from "@/lib/site/seo";
import { maatwerkVoor } from "@/lib/site/maatwerk";
import { SITE } from "@/lib/site/config";
import { STREEK, ZELFDE_DAG } from "@/lib/site/teksten";
import { MERK_SEO } from "@/data/categorie-seo";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { CategoryHeader } from "@/components/catalog/category-header";
import { ProductListing } from "@/components/catalog/product-listing";
import { PromoBanner } from "@/components/catalog/promo-banner";
import { JsonLd } from "@/components/seo/json-ld";

type Props = { params: Promise<{ merk: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** "Behang, fotobehang en wanddecoratie" */
function opsomming(types: string[]): string {
  const soorten = types.map((t, i) => (i === 0 ? t : t.toLowerCase()));
  return soorten.length > 1 ? `${soorten.slice(0, -1).join(", ")} en ${soorten.at(-1)}` : (soorten[0] ?? "Producten");
}

export async function generateStaticParams() {
  return (await getBrands()).map((b) => ({ merk: b.slug }));
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const b = await getBrand((await params).merk);
  if (!b) return { title: "Merk niet gevonden" };
  // Indexeerbaar: het merk zelf en zijn pagina's (?pagina=N); gefilterd of gesorteerd niet (lib/catalog/listing.ts › lijstIndex).
  const { pagina, indexeerbaar } = lijstIndex(await searchParams);
  const seo = MERK_SEO[b.slug];
  const afdeling = b.products[0] ? (await catalog.getCategoryTrail(b.products[0].primaryCategoryId))[0]?.id : undefined;
  const soorten = opsomming(b.types);
  // Opmeting enkel noemen waar Brunic die levert (lib/site/maatwerk.ts): niet bij vloerkleden.
  const metOpmeting = ["stoffen", "vloer", "behang"].includes(maatwerkVoor(afdeling));
  const titel = seo?.titel ?? `${soorten} van ${b.name}`;
  return {
    title: pagina > 1 ? `${titel} – pagina ${pagina}` : titel,
    description: seo?.omschrijving ?? (metOpmeting ? `${soorten} van ${b.name}. Gratis opmeting ${STREEK}.` : `${soorten} van ${b.name} bij Brunic in Ninove.`),
    alternates: { canonical: paginaPad(routes.brand(b.slug), pagina) },
    ...(indexeerbaar ? {} : { robots: { index: false, follow: true } }),
  };
}

/**
 * Alle producten van één merk, met dezelfde filters als een categoriepagina. Vanaf pagina 2
 * (`?pagina=N`) enkel de lijst: de intro hoort bij pagina 1.
 */
export default async function BrandPage({ params, searchParams }: Props) {
  const brand = await getBrand((await params).merk);
  if (!brand) notFound();
  const sp = await searchParams;
  const tree = await catalog.getTree();
  const items = brand.products.map((p) => toListingItem(p, tree));
  // Een pagina van de ongefilterde lijst die niet bestaat, is een 404 (zoals op een categorie).
  if (lijstIndex(sp).pagina > aantalPaginas(items.length)) notFound();
  const listing = buildListing(items, sp, facetLabelsFor(tree));
  const verder = listing.state.page > 1;
  // Band volgens de afdeling van dit merk (Boråstapeter → behang → winkel; ADO → stoffen → op maat).
  const afdeling = brand.products[0] ? (await catalog.getCategoryTrail(brand.products[0].primaryCategoryId))[0]?.id : undefined;
  // Zonder prijs: zeg meteen hoe de klant aan een prijs komt. Met prijs: waar hij het product kan zien.
  const metPrijs = brand.products.filter((p) => p.pricing === "fixed").length;
  // Met een prijs, maar zonder rolmaat: enkel via een offerte (lib/catalog/product.ts).
  const zonderRolmaat = brand.products.filter(viaOfferte).length;
  const online = metPrijs - zonderRolmaat;
  const maatwerk = maatwerkVoor(afdeling);
  const vervolg =
    metPrijs === 0
      ? ` Voor de prijs vraagt u een offerte aan. ${ZELFDE_DAG}`
      : zonderRolmaat > 0
        ? ` ${online === 0 ? "U bestelt ze" : online < brand.products.length / 2 ? "De meeste bestelt u" : "Een deel bestelt u"} via een offerte. ${ZELFDE_DAG}`
        : metPrijs < brand.products.length
          ? ` Staat er bij een product geen prijs, vraag dan een offerte aan. ${ZELFDE_DAG}`
          : maatwerk === "tapijten"
            ? ` Wilt u een vloerkleed eerst zien, bel dan of het in de winkel ligt: ${SITE.phone.display}.`
            : maatwerk === "winkel"
              ? ""
              : ` Wilt u er een staal van zien, bel dan eerst of het in de winkel ligt: ${SITE.phone.display}.`;
  const intro = `${opsomming(brand.types)} van ${brand.name}.${vervolg}`;

  return (
    <div className="shell-inset">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Merken", path: routes.brands() },
          { name: brand.name, path: routes.brand(brand.slug) },
        ])}
      />
      <Breadcrumbs items={[{ label: "Merken", href: routes.brands() }, { label: brand.name, href: routes.brand(brand.slug) }, ...(verder ? [{ label: `Pagina ${listing.state.page}` }] : [])]} />
      <CategoryHeader title={brand.name} intro={verder ? undefined : intro} />
      <section aria-label={`Producten van ${brand.name}`}>
        <ProductListing data={listing} promo={<PromoBanner soort={maatwerkVoor(afdeling)} />} facetLabels={facetLabelsFor(tree)} paginering={{}} />
      </section>
    </div>
  );
}
