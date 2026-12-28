import { routes } from "@/lib/routes";
import { bedragInZin } from "./verzending";

/**
 * Centrale bedrijfsgegevens — één plek voor adres, telefoon, openingsuren.
 * Bron: design-brief §1/§5 (NAP) en brunic.be. Te valideren door Brunic vóór livegang.
 */
export const SITE = {
  name: "Brunic",
  legalName: "Brunic nv",
  /** Publieke URL van de site (canonical, sitemap, Open Graph). Zet SITE_URL in de omgeving. */
  url: (process.env.SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.brunic.be").replace(/\/$/, ""),
  /** Ondernemingsnummer (KBO/btw), zoals vermeld op brunic.be/contact (geverifieerd 30/09/2026). */
  companyNumber: process.env.SITE_COMPANY_NUMBER || "BE 0446.774.674",
  tagline: "Gordijnen, behang en vloeren in Ninove, sinds 1982",
  description:
    "Gordijnen op maat, behang, vinyl, vasttapijt en vloerkleden. Winkel in Ninove en webshop. Gratis opmeting in Ninove en de ruime Denderstreek.",
  /** Brunic bestaat sinds 1982 (bevestigd 13/11/2026); de nv dateert van 1992. */
  foundingDate: "1982",
  address: { street: "Ring-West 19", postalCode: "9400", city: "Ninove", region: "Oost-Vlaanderen", country: "België", countryCode: "BE" },
  // Vaste spaties: het nummer breekt nooit af aan het einde van een regel.
  phone: { display: "054\u00a033\u00a073\u00a052", href: "tel:+3254337352", e164: "+3254337352" },
  email: "info@brunic.be",
  hours: [
    { days: "Maandag – zaterdag", time: "09:00 – 18:00" },
    { days: "Zon- en feestdagen", time: "Gesloten" },
  ],
  /** Zelfde uren, machineleesbaar (JSON-LD). */
  openingHours: [{ days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], opens: "09:00", closes: "18:00" }],
  hoursShort: "Ma–za 9–18u",
  /** In een lopende zin: "… , ma tot za van 9 tot 18 uur". */
  hoursZin: "ma tot za van 9 tot 18 uur",
  hoursLang: "Maandag tot zaterdag, 9 tot 18 uur",
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=Brunic%20Ring-West%2019%209400%20Ninove",
  social: [
    { label: "Facebook", href: "https://www.facebook.com/BrunicNV", icon: "facebook" },
    { label: "Instagram", href: "https://www.instagram.com/brunicnv/", icon: "instagram" },
  ],
} as const;

export type ServiceBericht = { text: string; href: string };

/**
 * De zwarte servicebalk: één vast bericht, het roteert niet (WCAG 2.2.2, niets beweegt vanzelf).
 * De drempel voor gratis verzending is die van de winkelmand (lib/site/verzending.ts).
 */
export const serviceBar = (gratisVerzendingVanaf: number): ServiceBericht => ({ text: `Gratis verzending in België vanaf ${bedragInZin(gratisVerzendingVanaf)}`, href: routes.info("levering") });
