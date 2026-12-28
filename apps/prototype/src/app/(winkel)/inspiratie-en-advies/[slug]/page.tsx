import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ARTICLES, type Article } from "@/data/content";
import { catalog } from "@/lib/catalog/repository";
import { toCard } from "@/lib/catalog/view";
import { routes } from "@/lib/routes";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { ImageSlot } from "@/components/ui/image-slot";
import { Carousel } from "@/components/ui/carousel";
import { PaginaTitel } from "@/components/ui/pagina-titel";
import { SectieKop } from "@/components/ui/sectie-kop";
import { ProductCard } from "@/components/catalog/product-card";
import { ArticleCard, formatDate } from "@/components/content/article-card";
import { MetTelefoon } from "@/components/content/met-telefoon";
import { JsonLd } from "@/components/seo/json-ld";
import { absoluteUrl, breadcrumbJsonLd } from "@/lib/site/seo";
import { SITE } from "@/lib/site/config";
import { STREEK } from "@/lib/site/teksten";

const NAAR_WINKEL = new Set(["tapijtmaat-bepalen", "tapijt-onderhouden", "gordijnen-onderhouden"]);

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return ARTICLES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const a = ARTICLES.find((x) => x.slug === slug);
  return a
    ? {
        title: a.title,
        description: a.excerpt,
        alternates: { canonical: routes.article(a.slug) },
        openGraph: { type: "article", publishedTime: a.date, images: [{ url: a.image.src, alt: a.image.alt }] },
      }
    : { title: "Artikel niet gevonden" };
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = ARTICLES.find((a) => a.slug === slug);
  if (!article) notFound();

  // Slot onder het artikel: onderhoud en maten sturen naar de winkel, de rest naar een opmeting.
  const slot = NAAR_WINKEL.has(slug) ? "winkel" : slug === "van-stof-tot-plaatsing" ? "kort" : "opmeting";

  const tree = await catalog.getTree();
  const cat = tree.byId.get(article.relatedCategoryId);
  const products = cat ? (await catalog.getProductsInCategory(cat.id)).sort((a, b) => b.popularity - a.popularity).slice(0, 8).map(toCard) : [];
  // Eerst artikels over dezelfde afdeling, dan over hetzelfde onderwerp, dan de rest.
  const verwant = (a: Article) => (a.relatedCategoryId === article.relatedCategoryId ? 2 : a.topic === article.topic ? 1 : 0);
  const more = ARTICLES.filter((a) => a.slug !== slug).sort((a, b) => verwant(b) - verwant(a)).slice(0, 3);

  return (
    <div className="shell-inset">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: article.title,
          description: article.excerpt,
          image: [article.image.src],
          datePublished: article.date,
          author: { "@type": "Organization", name: SITE.name, url: SITE.url },
          publisher: { "@type": "Organization", name: SITE.name, logo: { "@type": "ImageObject", url: absoluteUrl("/brand/logo-kleur.png") } },
          mainEntityOfPage: absoluteUrl(routes.article(article.slug)),
        }}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Inspiratie & advies", path: routes.inspiration() },
          { name: article.title, path: routes.article(article.slug) },
        ])}
      />
      <Breadcrumbs
        items={[
          { label: "Inspiratie & advies", href: routes.inspiration() },
          { label: article.topic, href: routes.inspiration(article.topic) },
          { label: article.title },
        ]}
      />
      <article>
        <header>
          <PaginaTitel className="max-w-[24em] text-balance">{article.title}</PaginaTitel>
          <p className="mt-3 max-w-[60ch] text-lg text-ink-80">{article.excerpt}</p>
          <p className="mt-3 text-klein text-ink-60">
            <Link href={routes.inspiration(article.topic)} className="rounded-full bg-sand px-2.5 py-0.5 font-medium text-ink hover:underline">
              {article.topic}
            </Link>{" "}
            · {formatDate(article.date)} · {article.readingMinutes} min lezen
          </p>
        </header>
        <ImageSlot src={article.image.src} alt={article.image.alt} priority sizes="100vw" className="mt-6 aspect-[16/9] w-full rounded-[var(--radius-tile)] lg:aspect-[21/9]" />
        {article.bijschrift && <p className="mt-2 text-klein text-ink-60">{article.bijschrift}</p>}
        <div className="prose-brunic mt-8 max-w-[780px]">
          {article.sections.map((s) => (
            <section key={s.heading}>
              <h2>{s.heading}</h2>
              {s.paragraphs.map((p, i) => (
                <p key={i}>
                  <MetTelefoon tekst={p} />
                </p>
              ))}
            </section>
          ))}
          <div className="mt-10 rounded-[var(--radius-tile)] bg-sand p-6">
            <p className="!mb-2 font-medium !text-ink">Hebt u nog een vraag?</p>
            <p className="!mb-4">
              <MetTelefoon tekst={`Bel ons op ${SITE.phone.display} of kom langs in de winkel.${slot === "opmeting" ? ` Wij komen gratis opmeten ${STREEK}.` : ""}`} />
            </p>
            <Link href={slot === "winkel" ? routes.store() : routes.measurement()} className="btn btn-primary btn-sm">
              {slot === "winkel" ? "Route en openingsuren" : "Opmeting aanvragen"}
            </Link>
          </div>
        </div>
      </article>

      {products.length > 0 && cat && (
        <section aria-labelledby="producten-artikel" className="sectie">
          <SectieKop id="producten-artikel" titel={`Uit onze afdeling ${cat.name.toLowerCase()}`} link={{ label: "Alles bekijken", href: routes.category(cat) }} />
          <Carousel label={`Producten ${cat.name}`}>
            {products.map((c, i) => (
              <ProductCard key={c.id} product={c} tone={i} />
            ))}
          </Carousel>
        </section>
      )}

      <section aria-labelledby="meer-lezen" className="sectie">
        <SectieKop id="meer-lezen" titel="Meer artikels" />
        <ul role="list" className="grid gap-x-3 gap-y-5 md:grid-cols-3 lg:gap-x-4">
          {more.map((a, i) => (
            <li key={a.slug}>
              <ArticleCard article={a} tone={i} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
