/**
 * Opbouw van de homepage: de standaardteksten, de zes ingangen, de producten die meteen online te
 * bestellen zijn en de artikels onderaan. Alles verwijst naar stabiele categorie-ID's, productslugs of
 * artikelslugs: naam, URL en prijs komen uit de catalogus. Wat niet (meer) bestaat, valt gewoon weg.
 *
 * De teksten en de herofoto worden hier aangepast, niet in Shopify (beslist op 28/12/2026).
 */
import type { CategoryId } from "@/lib/catalog/types";
import { routes } from "@/lib/routes";
import { BEELD, type TegelBeeld } from "./beelden";

/** Waar een link naartoe gaat: een categorie, een product, een artikel of een vaste URL. */
export type Doel = { categoryId: CategoryId } | { product: string } | { article: string } | { href: string };

export const HERO = {
  label: "Familiezaak in Ninove sinds 1982",
  /** Twee regels; de tweede staat cursief. */
  title: "Een thuis op uw maat.",
  titelRegels: ["Een thuis", "op uw maat."],
  subtitle: "Ontdek gordijnen, behang en vloeren. Online of in onze winkel in Ninove.",
  cta: { label: "Bekijk de collectie", href: routes.catalog() },
  secondary: { label: "Gratis opmeting", href: routes.measurement() },
  image: BEELD.hero,
  /**
   * De producten in het beeld, met een kaartje erbij. Basis is de sfeerfoto van Ragolle bij het tapijt; het
   * fotobehang en de kleur van het gordijn zijn erin gezet vanaf de productfoto's (zie de map hero-foto).
   * Kiest Brunic in Shopify een andere foto, dan vallen de kaartjes weg.
   */
  producten: [
    { soort: "stof", label: "Bekijk de stof", kort: "Stof", naam: "Zilver van Artelux, kleur 19", product: "gordijnstof-zilver-artelux", variant: "59006033658188", staal: "https://cdn.shopify.com/s/files/1/1072/8662/6636/files/gordijnstof-zilver-artelux-061b530290.jpg?v=1790780089" },
    { soort: "tapijt", label: "Bekijk het tapijt", kort: "Tapijt", naam: "Rampur 0482 van Ragolle", product: "vloerkleed-rampur-0482-ragolle", variant: "59355009909068", staal: "https://cdn.shopify.com/s/files/1/1072/8662/6636/files/rampur-0482-6278-01-productfoto.jpg?v=1792508007" },
    { soort: "behang", label: "Bekijk het behang", kort: "Behang", naam: "fotobehang Italiaans landschap beige van ESTAhome", product: "fotobehang-italiaans-landschap-beige-estahome-159666", staal: "https://cdn.shopify.com/s/files/1/1072/8662/6636/files/fotobehang-italiaans-landschap-beige-estahome-159666-55090e5ca0.jpg?v=1791205331" },
  ] as { soort: "stof" | "tapijt" | "behang"; label: string; kort: string; naam: string; product: string; variant?: string; staal: string }[],
};

/** "Wat zoekt u?": met de woorden van het menu. Vasttapijt heeft een eigen ingang naast Vloerbekleding (30/12/2026). */
export const INGANGEN: { title: string; doel: Doel; image: TegelBeeld }[] = [
  { title: "Gordijnen & stoffen", doel: { categoryId: "c05" }, image: BEELD.ingangGordijnen },
  { title: "Behang", doel: { categoryId: "c02" }, image: BEELD.ingangBehang },
  { title: "Vloerbekleding", doel: { categoryId: "c04" }, image: BEELD.ingangVloer },
  { title: "Vasttapijt", doel: { categoryId: "s-vloerbekleding-vasttapijt" }, image: BEELD.ingangVasttapijt },
  { title: "Tapijten", doel: { categoryId: "c03" }, image: BEELD.ingangTapijten },
  { title: "Raamdecoratie op maat", doel: { href: routes.service("raamdecoratie-op-maat") }, image: BEELD.dienstRaamdecoratie },
];

/**
 * "Meteen online te bestellen": acht producten met een prijs, afwisselend in soort en merk. Verdwijnt er
 * een of verliest het zijn prijs, dan vult de homepage aan met een ander product (lib/inhoud/home.ts).
 */
export const ONLINE_BESTELLEN: string[] = [
  "vinyl-easytex-westbury-beauflor",
  "behang-vintage-bloemen-vergrijsd-mintgroen-estahome",
  "vloerkleed-mehari-0098-ragolle",
  "vasttapijt-celestial-associated-weavers",
  "vinyl-blacktex-columbian-oak-beauflor",
  "behang-madeliefjes-warm-beige-estahome",
  "vloerkleed-rampur-0245-ragolle",
  "gordijnstof-olm-artelux",
];

/** "Hulp bij het kiezen": drie artikels uit Inspiratie & advies. */
export const HULP_ARTIKELS: string[] = ["tapijtmaat-bepalen", "gordijnstof-kiezen", "behang-kleine-ruimte"];
