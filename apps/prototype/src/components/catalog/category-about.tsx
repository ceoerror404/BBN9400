import Link from "next/link";
import type { ReactNode } from "react";
import type { Article } from "@/data/content";
import { ArticleCard } from "@/components/content/article-card";
import { MetTelefoon } from "@/components/content/met-telefoon";
import { ImageSlot } from "@/components/ui/image-slot";
import { SectieKop } from "@/components/ui/sectie-kop";
import type { Ingang } from "./subcategory-strip";

export type ZinMetLink = { zin: string; href: string; link: string };

/**
 * Alles wat onder de productlijst van een categorie staat: de tekst over de afdeling, de onderverdeling,
 * de koopvragen en de tips. Volledig in de server-HTML: het zijn ook de woorden en links waarmee een
 * zoekmachine de pagina begrijpt.
 */
export function CategoryAbout({
  naam,
  intro,
  zinnen = [],
  tegels = [],
  links = [],
  linksTitel,
  articles = [],
  faq,
}: {
  naam: string;
  intro?: string;
  /** Korte zinnen met een link, na de tekst. */
  zinnen?: ZinMetLink[];
  /** De onderverdeling met een foto (een afdeling). */
  tegels?: Ingang[];
  /** De onderverdeling als gewone links (een subcategorie: haar zustercategorieën). */
  links?: Ingang[];
  linksTitel?: string;
  articles?: Article[];
  faq?: ReactNode;
}) {
  const klein = naam.toLowerCase();
  return (
    <>
      {intro && (
        <section aria-labelledby="over-categorie" className="sectie">
          <h2 id="over-categorie" className="titel-sectie">
            Over {klein}
          </h2>
          <p className="mt-3 max-w-[72ch] leading-relaxed text-ink-80">
            <MetTelefoon tekst={intro} />
          </p>
          {zinnen.map((z) => (
            <p key={z.href} className="mt-2 text-ink-80">
              {z.zin && <>{z.zin} </>}
              <Link href={z.href} className="font-medium text-ink underline underline-offset-2">
                {z.link}
              </Link>
              {z.zin && "."}
            </p>
          ))}
        </section>
      )}

      {tegels.length > 0 && (
        <section aria-labelledby="onderverdeling" className="sectie">
          <SectieKop id="onderverdeling" titel="Alle soorten" />
          <ul role="list" className="grid grid-cols-2 gap-x-3 gap-y-5 md:grid-cols-3 lg:gap-x-4 lg:gap-y-7 xl:grid-cols-4">
            {tegels.map((t, i) => (
              <li key={t.href}>
                <Link href={t.href} className="group block">
                  <ImageSlot src={t.image?.src} alt="" tone={i} sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw" className="aspect-[3/2] w-full rounded-[var(--radius-field)]" />
                  {/* Zacht koppelteken: "Brandvertragende" past op de smalste gsm niet op één regel. */}
                  <span className="tegel-titel group-hover:underline group-hover:underline-offset-2">{t.name.replace(/(?<=^Brandver)(?=tragende)/, "\u00ad")}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {links.length > 0 && (
        <nav aria-labelledby="verwant" className="sectie">
          <h2 id="verwant" className="titel-klein">
            {linksTitel}
          </h2>
          <ul role="list" className="mt-3 flex flex-wrap gap-2">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="chip">
                  {l.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {faq}

      {articles.length > 0 && (
        <section aria-labelledby="advies" className="sectie">
          <SectieKop id="advies" titel={`Advies over ${klein}`} />
          <ul role="list" className="grid gap-x-3 gap-y-5 md:grid-cols-3 lg:gap-x-4 lg:gap-y-7">
            {articles.slice(0, 3).map((a, i) => (
              <li key={a.slug}>
                <ArticleCard article={a} tone={i} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
