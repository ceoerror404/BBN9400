import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { VerlanglijstLaden, WishlistView } from "@/components/commerce/wishlist-view";

/** Ook een doorgestuurde lijst (?lijst=…) is deze pagina: nooit in Google. */
export const metadata: Metadata = { title: "Uw verlanglijst", robots: { index: false, follow: true } };

export default function WishlistPage() {
  return (
    <div className="shell-inset">
      <Breadcrumbs items={[{ label: "Uw verlanglijst" }]} />
      <Suspense fallback={<VerlanglijstLaden />}>
        <WishlistView />
      </Suspense>
    </div>
  );
}
