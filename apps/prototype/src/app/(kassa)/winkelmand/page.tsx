import type { Metadata } from "next";
import { CartView } from "@/components/commerce/cart-view";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { PaginaTitel } from "@/components/ui/pagina-titel";

export const metadata: Metadata = { title: "Winkelmand", robots: { index: false, follow: true } };

export default function CartPage() {
  return (
    <div className="shell-inset">
      <Breadcrumbs items={[{ label: "Winkelmand" }]} />
      <PaginaTitel>Winkelmand</PaginaTitel>
      <CartView />
    </div>
  );
}
