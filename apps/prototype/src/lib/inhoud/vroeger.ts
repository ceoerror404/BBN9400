/**
 * Welke foto in Shopify nog een vroegere standaardfoto uit de code is.
 *
 * Het metaobject "Categorie | Tekst en foto" is ooit gevuld met foto's uit de code. Staat er nog zo'n
 * vroegere foto, dan telt het veld als "niet aangepast" en toont de site haar huidige foto. Zet Brunic
 * er zelf een foto in, dan wint die altijd.
 *
 * Verandert een standaardfoto in de code (data/beelden.ts), voeg de oude naam dan hier toe.
 */
import type { ImageRef } from "@/lib/catalog/types";
import { expandSrc } from "@/lib/catalog/cdn";

/**
 * Vroegere foto's: de bestandsnaam zonder "brunic-site-" ervoor (zo heten de kopieën in Shopify ›
 * Bestanden) en zonder extensie.
 */
const VROEGERE_FOTO = new Set([
  // Herofoto van de homepage
  "gordijnstof-james-ado-45b467cc58",
  "behang-floral-tree-borastapeter-cf99dec041",
  // Foto's van de afdelingen
  "gordijnstof-darjeeling-ado-3a813bf07c",
  "behang-tropische-bladeren-groen-grijs-walls4you-b1370888b4",
  "vasttapijt-silk-associated-weavers-e5e7238965",
  "vloerkleed-kasak-louis-de-poortere-c86cbe8739",
]);

export function isVroegereFoto(foto: ImageRef): boolean {
  const bestand = expandSrc(foto.src).split(/[?#]/)[0].split("/").pop() ?? "";
  // Shopify hangt aan een tweede upload van hetzelfde bestand een code: "naam_1a2b3c4d-….jpg".
  return VROEGERE_FOTO.has(bestand.replace(/\.[a-z0-9]+$/i, "").replace(/^brunic-site-/, "").replace(/_[0-9a-f-]{36}$/, ""));
}
