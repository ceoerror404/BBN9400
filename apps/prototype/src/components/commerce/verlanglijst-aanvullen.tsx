"use client";

import { useEffect } from "react";
import { useWishlist } from "@/lib/store/stores";
import { useProducts } from "@/lib/store/use-products";

/**
 * Een hartje op een productkaart bewaart het product zonder uitvoering, net als oude lijsten. Hier
 * krijgt zo'n plaats de uitvoering waarop de productpagina opent. Zo kent het hartje op de
 * productpagina zijn eigen kleur, en kan een tweede kleur ernaast. Lukt het ophalen niet, dan
 * blijft de lijst gewoon werken zoals ze is.
 */
export function VerlanglijstAanvullen() {
  const { items, vulAan } = useWishlist();
  const zonder = items.filter((i) => !i.variantId).map((i) => i.productId);
  const { map } = useProducts(zonder);
  const bekend = zonder.flatMap((id) => {
    const p = map.get(id);
    return p?.standaardId ? [[id, p.card.id, p.standaardId].join("|")] : [];
  });
  const sleutel = bekend.join(",");

  useEffect(() => {
    if (!sleutel) return;
    vulAan(
      new Map(
        sleutel.split(",").map((s) => {
          const [oud, productId, variantId] = s.split("|");
          return [oud, { productId, variantId }];
        }),
      ),
    );
  }, [sleutel, vulAan]);
  return null;
}
