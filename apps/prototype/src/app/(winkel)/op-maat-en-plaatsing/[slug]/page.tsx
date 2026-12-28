import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SERVICES } from "@/data/content";
import { catalog } from "@/lib/catalog/repository";
import { toCard } from "@/lib/catalog/view";
import { routes } from "@/lib/routes";
import { SITE } from "@/lib/site/config";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Carousel } from "@/components/ui/carousel";
import { Icon } from "@/components/ui/icon";
import { SectieKop } from "@/components/ui/sectie-kop";
import { ProductCard } from "@/components/catalog/product-card";
import { AanvraagForm } from "@/components/content/lead-form";
import { OpmetingKop, OpmetingKruimels, OpmetingStappen, Stappen } from "@/components/content/opmeting-kop";
import { OpmaatHero } from "@/components/content/opmaat-hero";
import { MetTelefoon } from "@/components/content/met-telefoon";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbJsonLd, metaDescription } from "@/lib/site/seo";
import { STREEK, VERDER } from "@/lib/site/teksten";

type Props = { params: Promise<{ slug: string }> };

/** Diensten waar de klant met een offerte begint: de tekst boven het formulier. De andere beginnen met een opmeting. */
const OFFERTE_TEKST: Record<string, string> = {
  "tapijt-op-maat": "Geef de maat door als u ze kent. U krijgt vooraf een offerte.",
  "behang-en-fotobehang": "Geef de maten van uw muur door. Hebt u ze niet, kies dan ‘Opmeting bij u thuis’.",
  projectinrichting: "Zeg in uw bericht om welke ruimtes het gaat. U krijgt een offerte met de prijs.",
};

export function generateStaticParams() {
  return SERVICES.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const s = SERVICES.find((x) => x.slug === slug);
  return s
    ? { title: s.seoTitle ?? s.title, description: s.seoDescription ?? metaDescription(s.summary), alternates: { canonical: routes.service(s.slug) } }
    : { title: "Dienst niet gevonden" };
}

export default async function ServicePage({ params }: Props) {
  const { slug } = await params;
  const service = SERVICES.find((s) => s.slug === slug);
  if (!service) notFound();

  const tree = await catalog.getTree();
  const related = (await Promise.all((service.strook ?? service.relatedCategoryIds).map((id) => catalog.getProductsInCategory(id)))).flat();
  const cards = [...new Map(related.map((p) => [p.id, p])).values()].sort((a, b) => b.popularity - a.popularity).slice(0, 10).map(toCard);
  const others = SERVICES.filter((s) => s.slug !== slug);
  const isOpmeting = service.slug === "opmeting-aan-huis";
  const offerteTekst = OFFERTE_TEKST[service.slug];
  const offerte = Boolean(offerteTekst);

  const heeftUitleg = service.body.length > 0 || Boolean(service.sections?.length);

  return (
    <div className="shell-inset">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Op maat & plaatsing", path: routes.services() },
          { name: service.title, path: routes.service(service.slug) },
        ])}
      />
      {isOpmeting ? <OpmetingKruimels titel={service.title} /> : <Breadcrumbs items={[{ label: "Op maat & plaatsing", href: routes.services() }, { label: service.title }]} />}

      {isOpmeting ? (
        // Het anker staat hier bij de titel: wie op "Gratis opmeting" klikt, ziet eerst waar hij is.
        <div id="aanvraag">
          <OpmetingKop titel={service.title} tekst={service.summary} />
        </div>
      ) : (
        <OpmaatHero titel={service.title} tekst={service.summary} image={service.image} bijschrift={service.bijschrift}>
          <a href="#aanvraag" className="btn btn-primary max-sm:w-full">
            {offerte ? "Offerte aanvragen" : "Opmeting aanvragen"}
          </a>
          <a href={SITE.phone.href} className="btn btn-outline max-sm:w-full">
            <Icon name="phone" size={20} /> {SITE.phone.display}
          </a>
        </OpmaatHero>
      )}

      {/* Het formulier staat vóór de uitleg: op gsm meteen onder de titel, op desktop met de stappen ernaast. */}
      <div className={`grid grid-cols-1 gap-x-12 gap-y-10 lg:grid-cols-2 ${isOpmeting ? "mt-6" : "sectie"}`}>
        <div id={isOpmeting ? undefined : "aanvraag"}>
          {!isOpmeting && (
            <>
              <h2 className="titel-sectie">{offerte ? "Vraag een offerte" : "Vraag een opmeting"}</h2>
              <p className="mb-6 mt-2 text-base">{offerteTekst ?? `Wij komen gratis opmeten ${STREEK}. ${VERDER}`}</p>
            </>
          )}
          <AanvraagForm waarvoor={service.waarvoor} start={offerte ? "offerte" : service.start} />
        </div>

        <section aria-labelledby="stappen">
          <h2 id="stappen" className="titel-sectie">
            Zo verloopt het
          </h2>
          {isOpmeting ? <OpmetingStappen stappen={service.steps} /> : <Stappen stappen={service.steps} />}
        </section>
      </div>

      <div className="sectie">
        <section aria-labelledby={heeftUitleg ? "meer-info" : "welke-producten"} className="prose-brunic max-w-[820px]">
          {heeftUitleg && (
            <h2 id="meer-info" className="titel-sectie mb-3">
              Goed om te weten
            </h2>
          )}
          {service.body.map((p, i) => (
            <p key={i}>
              <MetTelefoon tekst={p} />
            </p>
          ))}
          {/* Blokken met een eigen anker (bv. #rolgordijnen): oude URL's van brunic.be landen hier. */}
          {service.sections?.map((sec) => (
            <div key={sec.id} id={sec.id}>
              <h3 className="mb-2 mt-8 text-xl font-medium text-ink">{sec.title}</h3>
              {sec.paragraphs.map((p, i) => (
                <p key={i}>
                  <MetTelefoon tekst={p} />
                </p>
              ))}
              {sec.table && (
                <div className="mb-4 overflow-x-auto">
                  {/* Vaste kolombreedtes: drie kolommen passen zo ook op een scherm van 320 px. */}
                  <table className="w-full table-fixed border-collapse text-left text-klein leading-snug sm:text-klein">
                    <thead>
                      <tr className="border-b border-line-strong">
                        {sec.table.head.map((h, i) => (h ? <th key={i} scope="col" className="hyphens-auto break-words py-2 pr-3 font-medium text-ink">{h}</th> : <td key={i} />))}
                      </tr>
                    </thead>
                    <tbody>
                      {sec.table.rows.map(([kenmerk, ...cellen]) => (
                        <tr key={kenmerk} className="border-b border-line align-top">
                          <th scope="row" className="hyphens-auto break-words py-2 pr-3 font-medium text-ink">
                            {kenmerk}
                          </th>
                          {cellen.map((c, i) => (
                            <td key={i} className="hyphens-auto break-words py-2 pr-3 text-ink-80">
                              {c}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
          <h2 id="welke-producten" className={`titel-sectie mb-3 ${heeftUitleg ? "mt-8" : ""}`}>
            Welke producten?
          </h2>
          <p>
            Bekijk onder meer{" "}
            {service.relatedCategoryIds.map((id, i) => {
              const c = tree.byId.get(id);
              return c ? (
                <span key={id}>
                  {i > 0 && " en "}
                  <Link href={routes.category(c)} className="font-medium text-ink underline underline-offset-2">
                    {c.name}
                  </Link>
                </span>
              ) : null;
            })}
            .
          </p>
        </section>
      </div>

      {cards.length > 0 && (
        <section aria-labelledby="gerelateerd" className="sectie">
          <SectieKop id="gerelateerd" titel="Producten uit onze webshop" />
          <Carousel label="Producten uit onze webshop">
            {cards.map((c, i) => (
              <ProductCard key={c.id} product={c} tone={i} />
            ))}
          </Carousel>
        </section>
      )}

      <section aria-labelledby="andere-diensten" className="sectie">
        <SectieKop id="andere-diensten" titel="Andere diensten" />
        <ul role="list" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
          {others.map((s) => (
            <li key={s.slug}>
              <Link href={routes.service(s.slug)} className="flex min-h-16 items-center justify-between gap-3 rounded-[var(--radius-tile)] border border-line-strong px-5 py-4 text-base font-medium hover:border-ink">
                {s.title} <Icon name="chevronRight" size={18} />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
