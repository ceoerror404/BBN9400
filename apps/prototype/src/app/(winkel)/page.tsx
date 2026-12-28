import type { Metadata } from "next";
import Link from "next/link";
import { ARTICLES } from "@/data/content";
import { HULP_ARTIKELS } from "@/data/home";
import { MERK_BEELD } from "@/data/merken";
import { getBrands } from "@/lib/catalog/brands";
import { IS_SFEER } from "@/lib/catalog/imagery";
import { toCard } from "@/lib/catalog/view";
import { getHome, getIngangen, getOnlineBestellen } from "@/lib/inhoud/home";
import { routes } from "@/lib/routes";
import { SITE } from "@/lib/site/config";
import { localBusinessJsonLd, websiteJsonLd } from "@/lib/site/seo";
import { HorecaSectie } from "@/components/home/horeca";
import { Hero } from "@/components/home/hero";
import { Ingangen } from "@/components/home/ingangen";
import { Section } from "@/components/home/section";
import { BrandTile } from "@/components/catalog/brand-tile";
import { KAART_VAK } from "@/components/catalog/kaart-vak";
import { ProductCard } from "@/components/catalog/product-card";
import { ArticleCard } from "@/components/content/article-card";
import { Carousel } from "@/components/ui/carousel";
import { SectieKop } from "@/components/ui/sectie-kop";
import { JsonLd } from "@/components/seo/json-ld";

// Canonical enkel hier: in de root-layout zou elke pagina zonder eigen canonical "/" erven (B26).
export const metadata: Metadata = { alternates: { canonical: "/" } };

/**
 * De homepage wijst twee wegen: online bestellen, of laten opmeten en plaatsen. Teksten en herofoto
 * komen uit het Shopify-metaobject "Pagina | Home" (src/lib/inhoud/home.ts).
 */
export default async function HomePage() {
  const [{ hero, ingangen, online, winkel, hulp, merken }, wegen, producten, alleMerken] = await Promise.all([getHome(), getIngangen(), getOnlineBestellen(), getBrands()]);
  const artikels = HULP_ARTIKELS.flatMap((slug) => ARTICLES.find((a) => a.slug === slug) ?? []);

  // Beelden die al op de homepage staan, niet nog eens als merkbeeld tonen.
  const gebruikt = new Set([hero.image, ...wegen.map((x) => x.image), ...artikels.map((x) => x.image)].flatMap((i) => (i ? [i.src.split("?")[0]] : [])));
  const brands = alleMerken.map((b) => {
    if (MERK_BEELD[b.slug]) return b; // vaste achtergrond (data/merken.ts)
    const eigen = b.products.flatMap((x) => x.images.filter((i) => IS_SFEER.test(i.alt))).find((i) => !gebruikt.has(i.src.split("?")[0]));
    return { ...b, image: eigen ?? b.image };
  });

  return (
    <>
      <JsonLd data={localBusinessJsonLd()} />
      {/* WebSite: de sitenaam "Brunic" in de zoekresultaten i.p.v. het domein. */}
      <JsonLd data={websiteJsonLd()} />
      <Hero {...hero} />

      <Section id="wat-zoekt-u" title={ingangen.title} subtitle={ingangen.subtitle}>
        <Ingangen items={wegen} />
      </Section>

      {producten.length > 0 && (
        <Section id="online-bestellen" title={online.title} link={{ label: online.link, href: routes.catalog() }}>
          <ul role="list" className="-mb-5 grid grid-cols-2 gap-x-3 md:grid-cols-4 lg:-mb-7 lg:gap-x-4">
            {producten.map((p, i) => (
              <li key={p.id} className={`min-w-0 pb-5 lg:pb-7 ${KAART_VAK}`}>
                <ProductCard product={toCard(p)} tone={i} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      <HorecaSectie />

      {/* De winkel is het ankerpunt: adres, uren, route en telefoon in één blok. */}
      <section aria-labelledby="winkel" className="shell mt-4 lg:mt-6">
        <div className="grid grid-cols-1 gap-6 rounded-[var(--radius-tile)] bg-sand px-5 py-6 md:grid-cols-2 md:items-center md:px-8 md:py-10 lg:px-12">
          <div>
            {winkel.label && <p className="mb-2 text-klein font-medium text-ink-80">{winkel.label}</p>}
            <h2 id="winkel" className="titel-sectie">
              {winkel.title}
            </h2>
            <p className="mt-3 whitespace-pre-line text-base">{winkel.text}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a href={SITE.mapsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline">
                {winkel.knopRoute}
                <span className="sr-only"> (opent in een nieuw venster)</span>
              </a>
              <a href={SITE.phone.href} className="btn btn-outline">
                Bel {SITE.phone.display}
              </a>
            </div>
          </div>
          <dl className="grid gap-3 rounded-[var(--radius-field)] bg-white p-5 text-base lg:p-6">
            <div>
              <dt className="font-semibold">Adres</dt>
              <dd>
                {SITE.address.street}, {SITE.address.postalCode} {SITE.address.city}
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Openingsuren</dt>
              {SITE.hours.map((h) => (
                <dd key={h.days} className="grid gap-x-3 max-[22.4rem]:pb-1 min-[22.5rem]:grid-cols-[1fr_auto]">
                  <span>{h.days}</span>
                  <span className="min-[22.5rem]:text-right">{h.time}</span>
                </dd>
              ))}
            </div>
          </dl>
        </div>
      </section>

      {artikels.length > 0 && (
        <Section id="hulp" title={hulp.title}>
          <ul role="list" className="grid gap-x-3 gap-y-5 md:grid-cols-3 lg:gap-x-4">
            {artikels.map((a, i) => (
              <li key={a.slug}>
                <ArticleCard article={a} tone={i} rij />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {brands.length > 0 && (
        <section aria-labelledby="merken" className="shell sectie">
          <SectieKop id="merken" titel={merken.title} />
          <Carousel label={merken.title} itemClassName="w-[70%] xs:w-[44%] md:w-[30%] lg:w-[23.4%]">
            {brands.map((b, i) => (
              <BrandTile key={b.slug} href={routes.brand(b.slug)} name={b.name} image={b.image} logo={b.logo} tone={i} className="aspect-[4/5] w-full" />
            ))}
          </Carousel>
          <div className="mt-8 flex justify-center">
            <Link href={routes.brands()} className="btn btn-primary">
              {merken.cta}
            </Link>
          </div>
        </section>
      )}
    </>
  );
}
