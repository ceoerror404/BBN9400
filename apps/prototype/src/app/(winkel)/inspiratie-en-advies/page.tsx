import type { Metadata } from "next";
import Link from "next/link";
import { ARTICLES, ARTICLE_TOPICS } from "@/data/content";
import { routes } from "@/lib/routes";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { PaginaIntro, PaginaTitel } from "@/components/ui/pagina-titel";
import { ArticleCard } from "@/components/content/article-card";

export const metadata: Metadata = {
  title: "Advies over gordijnen, behang en tapijt",
  description: "Hoe u gordijnstof, behang en vasttapijt kiest, welke maat een vloerkleed moet hebben en hoe u gordijnen wast.",
  alternates: { canonical: "/inspiratie-en-advies" },
};

type Props = { searchParams: Promise<{ thema?: string }> };

export default async function InspirationPage({ searchParams }: Props) {
  const thema = (await searchParams).thema;
  const active = ARTICLE_TOPICS.find((t) => t === thema);
  const list = active ? ARTICLES.filter((a) => a.topic === active) : ARTICLES;

  return (
    <div className="shell-inset">
      <Breadcrumbs items={active ? [{ label: "Inspiratie & advies", href: routes.inspiration() }, { label: active }] : [{ label: "Inspiratie & advies" }]} />
      <PaginaTitel>{active ? `Inspiratie: ${active}` : "Inspiratie & advies"}</PaginaTitel>
      <PaginaIntro>Korte antwoorden van onze winkel op vragen die u ons vaak stelt.</PaginaIntro>

      <nav aria-label="Thema’s" className="mt-5">
        <ul role="list" className="flex flex-wrap gap-2">
          <li>
            <Link href={routes.inspiration()} aria-current={!active ? "page" : undefined} className="chip">
              Alles
            </Link>
          </li>
          {ARTICLE_TOPICS.map((t) => (
            <li key={t}>
              <Link href={routes.inspiration(t)} aria-current={active === t ? "page" : undefined} className="chip">
                {t}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {list.length > 0 ? (
        <ul role="list" className="mt-6 grid gap-x-3 gap-y-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-4 lg:gap-y-7">
          {list.map((a, i) => (
            <li key={a.slug}>
              <ArticleCard article={a} tone={i} kop="h2" />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-10 rounded-[var(--radius-tile)] bg-cloud p-10 text-center">Nog geen artikels in dit thema.</p>
      )}
    </div>
  );
}
