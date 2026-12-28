import { NotFoundContent } from "@/components/content/not-found-content";

// Zonder eigen titel draagt een 404 in de winkel de titel van de homepage.
export const metadata = { title: "Pagina niet gevonden" };

/** 404 binnen de winkelpagina's (onbekende categorie, product, dienst …): de layout levert header/footer. */
export default function ShopNotFound() {
  return <NotFoundContent />;
}
