import { redirect } from "next/navigation";
import { routes } from "@/lib/routes";

/** Voorbeeld: de pagina vervalt tot Brunic de collectie "Nieuw binnen" vult. Het adres gaat intussen naar de catalogus. */
export default function NewArrivalsPage(): never {
  redirect(routes.catalog());
}
