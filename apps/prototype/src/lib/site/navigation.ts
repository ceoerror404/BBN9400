import { routes } from "@/lib/routes";

export type NavLink = { label: string; href: string };

/**
 * Is dit de pagina waar de klant nu is? Een link met een filter ("Fotobehang") telt enkel als dat
 * filter in het adres staat; andere parameters (pagina, sortering) spelen niet mee.
 */
export function isHuidig(href: string, pathname: string, params: { getAll(naam: string): string[] }): boolean {
  const [pad, vraag] = href.split("#")[0].split("?");
  return pad === pathname && [...new URLSearchParams(vraag)].every(([k, v]) => params.getAll(k).join(",").split(",").includes(v));
}

/**
 * De hoofdnavigatie op desktop: "Catalogus" (opent het megamenu), dan de afdelingen uit de
 * categorieboom, dan deze diensten, en rechts de knop voor de opmeting (site-header.tsx).
 */
export const DIENSTEN_NAV: NavLink[] = [
  { label: "Op maat & plaatsing", href: routes.services() },
  { label: "Inspiratie & advies", href: routes.inspiration() },
];

/** Zoveel afdelingen passen in de balk op 1024 px. Een vijfde afdeling staat enkel in het menu. */
export const AFDELINGEN_IN_BALK = 4;

export const RAAMDECORATIE: NavLink = { label: "Raamdecoratie op maat", href: routes.service("raamdecoratie-op-maat") };

/** Enkel zolang er aanbiedingen zijn (shop-chrome.tsx): in beide menu's en in de voettekst. */
export const AANBIEDINGEN: NavLink = { label: "Aanbiedingen", href: routes.offers() };
export const MERKEN: NavLink = { label: "Merken", href: routes.brands() };
const OPMETING: NavLink = { label: "Gratis opmeting", href: routes.measurement() };
const LEVERING: NavLink = { label: "Levering en afhalen", href: routes.info("levering") };
const WINKEL: NavLink = { label: "Winkel & contact", href: routes.store() };

/** Onder de afdelingen in het gsm-menu; daarna volgen de aanbiedingen en de merken. */
export const GSM_HULP: NavLink[] = [DIENSTEN_NAV[0], OPMETING, WINKEL, DIENSTEN_NAV[1]];

/**
 * De bestemmingen die het zoekveld naast de afdelingen voorstelt (lib/zoeken/wegen.ts). De eerste
 * naam van een adres is de naam die de klant ziet; de volgende zijn enkel woorden waarop hij zoekt.
 */
export const HULP_NAV: NavLink[] = [
  ...GSM_HULP,
  LEVERING,
  MERKEN,
  { label: "Opmeting aanvragen", href: OPMETING.href },
  { label: "Winkel en openingsuren", href: WINKEL.href },
  { label: "Levering en kosten", href: LEVERING.href },
];

export type FooterColumn = {
  title: string;
  links: NavLink[];
  /** De afdelingen uit de categorieboom komen bovenaan deze kolom, de aanbiedingen onderaan (ShopChrome geeft ze door aan de footer). */
  metAfdelingen?: boolean;
};

export const FOOTER_COLUMNS: FooterColumn[] = [
  {
    title: "Winkelen",
    metAfdelingen: true,
    links: [
      MERKEN,
      { label: "Volledige catalogus", href: routes.catalog() },
    ],
  },
  {
    title: "Op maat",
    links: [
      DIENSTEN_NAV[0],
      OPMETING,
      { label: "Gordijnen op maat", href: routes.service("gordijnen-op-maat") },
      RAAMDECORATIE,
      { label: "Plaatsing", href: routes.service("plaatsing") },
    ],
  },
  {
    title: "Klantenservice",
    links: [
      LEVERING,
      { label: "Retourneren", href: routes.info("retourneren") },
      { label: "Veelgestelde vragen", href: routes.info("veelgestelde-vragen") },
      { label: "Betaalmethoden", href: routes.info("betaalmethoden") },
      { label: "Over Brunic", href: routes.info("over-ons") },
    ],
  },
];

/** De wettelijke regel onderaan de voettekst. */
export const JURIDISCH: NavLink[] = [
  { label: "Algemene voorwaarden", href: routes.info("algemene-voorwaarden") },
  { label: "Privacy", href: routes.info("privacy") },
  { label: "Cookies", href: routes.info("cookies") },
  { label: "Herroepingsrecht", href: routes.info("herroepingsrecht") },
];
