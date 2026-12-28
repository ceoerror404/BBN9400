import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { INFO_PAGES, type Vraag } from "@/data/content";
import { routes } from "@/lib/routes";
import { SITE } from "@/lib/site/config";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { PaginaTitel } from "@/components/ui/pagina-titel";
import { formatDate } from "@/components/content/article-card";
import { Leveringsoverzicht } from "@/components/content/levering";
import { MetTelefoon } from "@/components/content/met-telefoon";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return INFO_PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = INFO_PAGES.find((x) => x.slug === slug);
  return p ? { title: p.seoTitle ?? p.title, description: p.seoDescription ?? p.intro.slice(0, 160), alternates: { canonical: routes.info(p.slug) } } : { title: "Pagina niet gevonden" };
}

/** Zet de woorden van `link` en het telefoonnummer in de alinea om naar een link. */
function metLink(tekst: string, link?: Vraag["tekstlink"]) {
  const i = link ? tekst.indexOf(link.tekst) : -1;
  if (!link || i < 0) return <MetTelefoon tekst={tekst} />;
  return (
    <>
      <MetTelefoon tekst={tekst.slice(0, i)} />
      <Link href={link.href}>{link.tekst}</Link>
      <MetTelefoon tekst={tekst.slice(i + link.tekst.length)} />
    </>
  );
}

/** Tekstpagina voor footerlinks (klantenservice, juridisch, over ons). */
export default async function InfoPage({ params }: Props) {
  const { slug } = await params;
  const page = INFO_PAGES.find((p) => p.slug === slug);
  if (!page) notFound();
  // De leveringspagina begint met de kosten, de termijn en het afhalen.
  const isLevering = page.slug === "levering";

  return (
    <div className="shell-inset">
      <Breadcrumbs items={[{ label: page.title }]} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-10 pb-4 lg:grid-cols-[minmax(0,780px)_280px]">
        <article className="[overflow-wrap:anywhere]">
          <PaginaTitel>{page.title}</PaginaTitel>
          {isLevering ? <Leveringsoverzicht /> : page.intro && <p className="mt-3 text-lg text-ink-80">{page.intro}</p>}
          {page.updated && <p className="mt-2 text-klein text-ink-60">Laatst bijgewerkt op {formatDate(page.updated)}</p>}
          <div className="prose-brunic mt-8">
            {page.sections.map((s, i) => (
              <section key={s.heading ?? i}>
                {s.heading && <h2>{s.heading}</h2>}
                {s.paragraphs.map((p, j) =>
                  p.startsWith("• ") ? (
                    <p key={j} className="!mb-1 pl-4 -indent-4">
                      <MetTelefoon tekst={p} />
                    </p>
                  ) : (
                    <p key={j}>{metLink(p, s.link)}</p>
                  ),
                )}
              </section>
            ))}
          </div>
          <p className="mt-10 border-t border-line pt-6 text-klein text-ink-60">
            {SITE.legalName} · {SITE.address.street}, {SITE.address.postalCode} {SITE.address.city} · <MetTelefoon tekst={SITE.phone.display} />&nbsp;·{" "}
            <a href={`mailto:${SITE.email}`} className="font-medium text-ink underline underline-offset-2">
              {SITE.email}
            </a>
            {SITE.companyNumber && ` · Ondernemingsnummer ${SITE.companyNumber}`}
          </p>
        </article>
        <aside aria-label="Meer informatie" className="self-start rounded-[var(--radius-tile)] border border-line p-5 lg:mt-4">
          <p className="font-medium">Klantenservice</p>
          <ul role="list" className="mt-2 text-klein">
            {INFO_PAGES.filter((p) => p.slug !== slug).map((p) => (
              <li key={p.slug}>
                <Link href={routes.info(p.slug)} className="flex min-h-dicht items-center text-ink-80 hover:text-ink hover:underline">
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
          <Link href={routes.store()} className="btn btn-primary btn-sm mt-4 w-full">
            Contact opnemen
          </Link>
        </aside>
      </div>
    </div>
  );
}
