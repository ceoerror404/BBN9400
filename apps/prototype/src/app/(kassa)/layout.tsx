import { ShopChrome } from "@/components/layout/shop-chrome";

/** De winkelmand heeft dezelfde kop en voettekst als de winkel: wie nog iets zoekt, kan verder. De kassa zelf is van Shopify. */
export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return <ShopChrome>{children}</ShopChrome>;
}
