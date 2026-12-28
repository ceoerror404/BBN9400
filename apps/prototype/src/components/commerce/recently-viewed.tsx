"use client";

import { useRecentlyViewed } from "@/lib/store/stores";
import { useProducts } from "@/lib/store/use-products";
import { Carousel } from "@/components/ui/carousel";
import { ProductCard } from "@/components/catalog/product-card";
import { SectieKop } from "@/components/ui/sectie-kop";

const TITEL = "Uw laatst bekeken producten";

/**
 * "Uw laatst bekeken producten" — lokaal bijgehouden (geen tracking). `zonder`: wat de klant op deze pagina al ziet,
 * zoals het product zelf of wat in de mand ligt. Blijft er niets over, dan is er geen blok.
 */
export function RecentlyViewed({ zonder = [] }: { zonder?: string[] }) {
  const { ids, hydrated } = useRecentlyViewed();
  const list = ids.filter((id) => !zonder.includes(id)).slice(0, 10);
  const { map } = useProducts(list);
  const cards = list.map((id) => map.get(id)?.card).filter((c): c is NonNullable<typeof c> => Boolean(c));

  if (!hydrated || cards.length === 0) return null;
  return (
    <section aria-labelledby="recent-titel" className="sectie">
      <SectieKop id="recent-titel" titel={TITEL} />
      <Carousel label={TITEL}>
        {cards.map((c, i) => (
          <ProductCard key={c.id} product={c} tone={i} />
        ))}
      </Carousel>
    </section>
  );
}
