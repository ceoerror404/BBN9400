import type { Metadata } from "next";
import Link from "next/link";
import { getBrands } from "@/lib/catalog/brands";
import { productCount } from "@/lib/catalog/product";
import { routes } from "@/lib/routes";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { CategoryHeader } from "@/components/catalog/category-header";
import { BrandTile } from "@/components/catalog/brand-tile";

export const metadata: Metadata = {
  title: "Merken voor behang, stoffen en vloeren",
  description: "Behang van ESTAhome en Boråstapeter, gordijnstoffen van ADO en Artelux, vinyl van Beauflor, vasttapijt van Lano. Kies een merk en bekijk wat er is.",
  alternates: { canonical: routes.brands() },
};

/** Alle merken (leveranciers) uit de catalogus, met een sfeerfoto uit hun eigen collectie. */
export default async function BrandsPage() {
  const brands = await getBrands();
  return (
    <div className="shell-inset">
      <Breadcrumbs items={[{ label: "Merken" }]} />
      <CategoryHeader
        title="Onze merken"
        intro="Veel stalen en stalenboeken kunt u komen bekijken in onze winkel in Ninove."
      />
      <ul role="list" className="mt-2 grid grid-cols-2 gap-x-3 gap-y-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-4 lg:gap-y-7">
        {brands.map((b, i) => (
          <li key={b.slug}>
            <BrandTile href={routes.brand(b.slug)} name={b.name} image={b.image} logo={b.logo} tone={i} sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw" className="aspect-square rounded-[var(--radius-field)]!" />
            {/* Onderschrift: merknaam + aantal, de belangrijkste producttypes als labels (stijl van de artikelkaarten).
                Zelfde bestemming als de tegel: buiten de tabvolgorde en verborgen voor schermlezers, de tegel draagt de link. */}
            <Link href={routes.brand(b.slug)} tabIndex={-1} aria-hidden="true" className="group block">
              {/* Smalle kolommen (gsm, tablet): het aantal onder de naam, zodat de naam niet afgekapt wordt. */}
              <span className="flex flex-col lg:flex-row lg:flex-wrap lg:items-baseline lg:gap-x-3">
                <span className="tegel-titel group-hover:underline group-hover:underline-offset-2 lg:flex-[1_1_8rem]">{b.name}</span>
                <span className="shrink-0 text-klein tabular-nums text-ink-60">{productCount(b.count)}</span>
              </span>
              {b.types.length > 0 && (
                <span className="mt-2 flex flex-wrap gap-1.5">
                  {b.types.slice(0, 3).map((t) => (
                    <span key={t} className="rounded-full bg-sand px-2.5 py-0.5 text-klein text-ink-80 max-[18rem]:px-1.5">
                      {t}
                    </span>
                  ))}
                  {b.types.length > 3 && <span className="px-1 py-0.5 text-klein text-ink-60">+{b.types.length - 3}</span>}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
