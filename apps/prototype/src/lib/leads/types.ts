/** Soorten aanvragen die de site verstuurt. Elk krijgt een eigen tag op de klantfiche. */
export const LEAD_SOORTEN = ["opmeting", "aanvraag", "offerte", "contact"] as const;
export type LeadSoort = (typeof LEAD_SOORTEN)[number];

export type Lead = {
  soort: LeadSoort;
  voornaam: string;
  naam: string;
  email: string;
  telefoonRuw: string;
  /** E.164, of null als het formaat niet herkend werd (een aanvraag sneuvelt daar nooit op). */
  telefoon: string | null;
  postcode: string;
  /** Waarvoor de klant ons vraagt: "Gordijnen", "Vasttapijt" … */
  waarvoor: string[];
  /** Hoe de klant wil beginnen: "Gratis opmeting", "Offerte met eigen maten" … Leeg bij het winkelformulier. */
  start: string;
  /** Opgegeven maten, leesbaar: "Raam: 300 cm breed, 260 cm hoog". */
  maten: string[];
  bericht: string;
  /** Producten waarover de aanvraag gaat: de tekst (titel · merk · uitvoering · art.nr.) en de pagina. */
  /** `kort` = naam ingekort, met art.nr.: zo past ook een volle verlanglijst in de klantnotitie. */
  producten: { tekst: string; kort?: string; url?: string }[];
  aantalFotos: number;
  marketing: boolean;
  /** Pagina waarop het formulier werd verstuurd. */
  bron: string;
  /** ISO-8601, het moment van versturen/toestemming. */
  tijdstip: string;
  /** Vast per geopend formulier: herkent een tweede poging van dezelfde aanvraag. */
  kenmerk: string;
};

export type FormState = {
  status: "leeg" | "ok" | "fout";
  message?: string;
  /** Veldnaam → foutmelding, voor inline weergave. */
  velden?: Record<string, string>;
  /** Bewaard, maar niet alle foto's kwamen aan: zoveel verstuurde de klant er, en zoveel zijn er toegekomen. */
  fotos?: { verstuurd: number; aangekomen: number };
};
