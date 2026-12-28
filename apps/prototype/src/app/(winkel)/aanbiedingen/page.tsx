import type { Metadata } from "next";
import { catalog } from "@/lib/catalog/repository";
import { facetLabelsFor, toListingItem } from "@/lib/catalog/view";
import { buildListing, type SearchParamsRecord } from "@/lib/catalog/listing";
import { categoryChipsFor } from "@/lib/catalog/chips";
import { routes } from "@/lib/routes";
import { CollectionPage, LegeCollectie } from "@/components/catalog/collection-page";
import { PromoBanner } from "@/components/catalog/promo-banner";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Aanbiedingen",
    description: (await catalog.getOffers()).length > 0 ? "De producten die nu bij ons in aanbieding zijn." : "Er lopen nu geen aanbiedingen.",
    alternates: { canonical: "/aanbiedingen" },
  };
}

export default async function OffersPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  const tree = await catalog.getTree();
  const items = (await catalog.getOffers()).map((p) => toListingItem(p, tree));
  const listing = buildListing(items, await searchParams, facetLabelsFor(tree));
  return (
    <CollectionPage
      title="Aanbiedingen"
      listing={listing}
      afdelingen={categoryChipsFor(items, tree, routes.offers, listing.state.selection.categorie)}
      facetLabels={facetLabelsFor(tree)}
      promo={items.length > 0 ? <PromoBanner soort="winkel" /> : undefined}
      emptyState={
        <LegeCollectie
          titel="Er lopen nu geen aanbiedingen"
          links={[
            { href: routes.catalog(), label: "Naar de catalogus" },
          ]}
        />
      }
    />
  );
}
