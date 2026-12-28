import Link from "next/link";
import type { ReactNode } from "react";
import type { ListingData } from "@/lib/catalog/listing";
import type { FacetLabelMap } from "@/lib/catalog/filters";
import { SITE } from "@/lib/site/config";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { CategoryHeader } from "./category-header";
import { ProductListing } from "./product-listing";
import { SubcategoryStrip, type Ingang } from "./subcategory-strip";

/**
 * Gedeelde template voor samengestelde lijsten (Aanbiedingen, Nieuw binnen): titel, een lage strook met
 * de afdelingen als snelle filter, en de productlijst. De lijst wordt op de server gefilterd en
 * gepagineerd (lib/catalog/listing.ts).
 */
export function CollectionPage({
  title,
  intro,
  listing,
  afdelingen,
  promo,
  emptyState,
  facetLabels,
}: {
  title: string;
  intro?: string;
  listing: ListingData;
  afdelingen: Ingang[];
  promo?: ReactNode;
  emptyState?: ReactNode;
  facetLabels?: FacetLabelMap;
}) {
  return (
    <div className="shell-inset">
      <Breadcrumbs items={[{ label: title }]} />
      <CategoryHeader title={title} intro={intro} />
      {afdelingen.length > 1 && <SubcategoryStrip items={afdelingen} label="Per afdeling" />}
      <ProductListing data={listing} promo={promo} emptyState={emptyState} showOffersToggle={false} facetLabels={facetLabels} />
    </div>
  );
}

/** Een lijst waar vandaag niets in staat: zeg het gewoon en toon waar de klant wel verder kan. */
export function LegeCollectie({ titel, links }: { titel: string; links: { href: string; label: string }[] }) {
  return (
    <div className="my-6 rounded-[var(--radius-tile)] bg-sand px-5 py-8 sm:px-8">
      <p className="text-lg font-semibold">{titel}</p>
      <p className="mt-1 text-ink-80">
        Zoekt u iets bepaalds? Bel ons op{" "}
        <a href={SITE.phone.href} className="whitespace-nowrap font-medium text-ink underline underline-offset-2">
          {SITE.phone.display}
        </a>
        .
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="btn btn-outline">
            {l.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
