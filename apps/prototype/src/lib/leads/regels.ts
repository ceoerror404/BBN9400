import { SITE } from "@/lib/site/config";
import type { LeadSoort } from "./types";

/**
 * Wat een aanvraag mag en moet bevatten. Eén bron voor het formulier (components/content) en de
 * server (./actions.ts): wat het formulier "niet verplicht" noemt, wordt op de server nooit geweigerd.
 */

/* ---------------- keuzes ---------------- */

/** Hoe de klant wil beginnen. De waarde is meteen de soort aanvraag op de klantfiche. */
export const STARTKEUZES = [
  { soort: "opmeting", label: "Opmeting bij u thuis" },
  { soort: "offerte", label: "Offerte met eigen maten" },
  { soort: "aanvraag", label: "Advies in de winkel" },
] as const satisfies readonly { soort: LeadSoort; label: string }[];
export type StartSoort = (typeof STARTKEUZES)[number]["soort"];

export const startLabel = (soort: LeadSoort): string | undefined => STARTKEUZES.find((s) => s.soort === soort)?.label;

/** Wat er opgemeten wordt; bepaalt welke twee maten het formulier vraagt. */
export type MaatGroep = "raam" | "kamer" | "muur" | "tapijt";

export const MAATGROEPEN: Record<MaatGroep, { naam: string; velden: [label: string, inZin: string][] }> = {
  raam: { naam: "Raam", velden: [["Breedte raam (cm)", "breed"], ["Hoogte raam (cm)", "hoog"]] },
  kamer: { naam: "Kamer", velden: [["Lengte kamer (cm)", "lang"], ["Breedte kamer (cm)", "breed"]] },
  muur: { naam: "Muur", velden: [["Breedte muur (cm)", "breed"], ["Hoogte muur (cm)", "hoog"]] },
  tapijt: { naam: "Tapijt", velden: [["Lengte tapijt (cm)", "lang"], ["Breedte tapijt (cm)", "breed"]] },
};

/** "Waarvoor?" De sleutel staat in de URL (?waarvoor=gordijnen), het label op het scherm en op de klantfiche. */
export const WAARVOOR = [
  { id: "gordijnen", label: "Gordijnen", maat: "raam" },
  { id: "raamdecoratie", label: "Raamdecoratie", maat: "raam" },
  { id: "vinyl", label: "Vinyl", maat: "kamer" },
  { id: "vasttapijt", label: "Vasttapijt", maat: "kamer" },
  { id: "behang", label: "Behang", maat: "muur" },
  { id: "tapijt", label: "Tapijt", maat: "tapijt" },
  { id: "project", label: "Zaak, horeca of zorg" },
  { id: "anders", label: "Iets anders" },
] as const satisfies readonly { id: string; label: string; maat?: MaatGroep }[];
export type WaarvoorId = (typeof WAARVOOR)[number]["id"];

export const isWaarvoor = (x: string): x is WaarvoorId => WAARVOOR.some((w) => w.id === x);

/** Producttype (catalogus) → wat er al aangeduid staat als iemand vanaf een product komt. */
const VAN_TYPE: Record<string, WaarvoorId> = {
  Gordijnstof: "gordijnen",
  Passement: "gordijnen",
  Vinylvloer: "vinyl",
  Vasttapijt: "vasttapijt",
  Tapijttegel: "vasttapijt",
  Behang: "behang",
  Fotobehang: "behang",
  "Fotobehang op maat": "behang",
  Wanddecoratie: "behang",
  Vloerkleed: "tapijt",
};
export const waarvoorVanType = (type: string | undefined): WaarvoorId => (type && VAN_TYPE[type]) || "anders";

/** De maatgroepen bij de gekozen diensten, elk één keer (gordijnen en raamdecoratie delen het raam). */
export function maatgroepen(waarvoor: readonly WaarvoorId[]): MaatGroep[] {
  const groepen = WAARVOOR.flatMap((w) => (waarvoor.includes(w.id) && "maat" in w ? [w.maat as MaatGroep] : []));
  return [...new Set(groepen)];
}

/** Veldnaam van een maat: "maat-raam-0" is de eerste maat van het raam. */
export const maatVeld = (groep: MaatGroep, i: number) => `maat-${groep}-${i}`;

/* ---------------- grenzen ---------------- */

/** Evenveel als er op de verlanglijst passen (MAX_WISHLIST in lib/store/stores.ts). */
export const MAX_PRODUCTEN = 50;
export const MAX_FOTOS = 5;
/** Per foto, en samen: de server aanvaardt 4 MB per verzending (next.config.ts), tekst inbegrepen. */
export const MAX_FOTO_BYTES = 3.6 * 1024 * 1024;

/* ---------------- spam ---------------- */

/** Sneller dan dit vult enkel een script een formulier in. De browser wacht de rest zelf af (./versturen.ts). */
export const MIN_DUUR_MS = 2500;
/** Zoveel milliseconden stond het formulier open, gemeten in de browser. Bewust geen tijdstip: de klok van een toestel kan verkeerd staan. */
export const DUUR_VELD = "_duur";
/** Onzichtbaar veld dat enkel een script invult. De naam zegt niets, zodat een wachtwoordbeheerder of autofill er niets in zet. */
export const LOKVELD = "_controle";

/** Een willekeurig kenmerk per geopend formulier, zodat een tweede poging geen tweede aanvraag wordt (./klant.ts). */
export const KENMERKVELD = "_kenmerk";

/** Waarom een verzending op spam lijkt, of undefined. Een ontbrekende of onleesbare duur telt ook: elk formulier stuurt ze mee. */
export function spamReden(lokveld: string, duur: string): "lokveld" | "geen duur" | "te snel" | undefined {
  if (lokveld) return "lokveld";
  if (!/^\d{1,12}$/.test(duur)) return "geen duur";
  return Number(duur) < MIN_DUUR_MS ? "te snel" : undefined;
}

/* ---------------- velden nakijken ---------------- */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const geldigEmail = (x: string) => EMAIL.test(x);

/** BE/LU (4 cijfers), NL (4 cijfers + 2 letters) of FR/DE (5 cijfers). */
const POSTCODE = /^(\d{4}(\s?[A-Za-z]{2})?|\d{5})$/;

const VOORBEELD_VAST = SITE.phone.display;
const VOORBEELD_GSM = "0470 12 34 56";

/** Fout in een ingevuld nummer, of undefined. Een Belgisch vast nummer telt 9 cijfers, een gsm-nummer 10. */
export function telefoonFout(ruw: string): string | undefined {
  if (/[^\d+\s()/.-]/.test(ruw)) return `Vul enkel cijfers in, bijvoorbeeld ${VOORBEELD_VAST}.`;
  const cijfers = ruw.replace(/\(0\)/, "").replace(/\D/g, "");
  const gsm = /^(0|32|0032)4[5-9]/.test(cijfers);
  // Met landcode (+32, 0032) is het nummer langer; buiten België geldt enkel een ruime ondergrens.
  const internationaal = cijfers.replace(/^00/, "");
  const metLandcode = ruw.trim().startsWith("+") || cijfers.startsWith("00");
  const minstens = !metLandcode ? (gsm ? 10 : 9) : internationaal.startsWith("32") ? (gsm ? 11 : 10) : 8;
  if ((metLandcode ? internationaal : cijfers).length < minstens) return `Dit nummer is te kort. Vul bijvoorbeeld ${gsm ? VOORBEELD_GSM : VOORBEELD_VAST} in.`;
  if (cijfers.length > 15) return `Dit nummer is te lang. Vul bijvoorbeeld ${VOORBEELD_VAST} in.`;
  return undefined;
}

export const emailFout = (x: string) => (geldigEmail(x) ? undefined : "Dit e-mailadres klopt niet. Vul bijvoorbeeld naam@voorbeeld.be in.");
/** De nieuwsbrief vraagt enkel een adres. */
export const nieuwsbriefFout = (email: string) => (email ? emailFout(email) : "Vul uw e-mailadres in.");

/** Een ingevulde maat in cm, of een fout. Wie "2,60" typt, bedoelt meter: dat vragen we na in plaats van te raden. */
export function maatFout(x: string): string | undefined {
  const m = x.trim().match(/^(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:cm)?$/i);
  if (!m) return "Vul enkel een getal in, bijvoorbeeld 260.";
  return Number(m[1].replace(",", ".")) < 10 ? "Vul de maat in centimeter in, bijvoorbeeld 260." : undefined;
}

export type Velden = {
  soort: LeadSoort;
  waarvoor: readonly WaarvoorId[];
  maten: Record<string, string>;
  postcode: string;
  voornaam: string;
  naam: string;
  telefoon: string;
  email: string;
  /** Winkelformulier: één veld voor e-mail of telefoon, in plaats van de vijf velden hierboven. */
  contact?: string;
  bericht: string;
  akkoord: boolean;
};

/**
 * Veldnaam → foutmelding, in de volgorde van het scherm. Telefoon en postcode zijn enkel verplicht
 * bij een opmeting: zonder die twee kan Brunic geen bezoek plannen.
 */
export function controleer(v: Velden): Record<string, string> {
  const fout: Record<string, string> = {};
  const zet = (veld: string, melding: string | undefined) => {
    if (melding) fout[veld] = melding;
  };

  if (v.contact !== undefined) {
    // Wie de prijs van een product vraagt (soort "offerte"), hoeft geen vraag te typen.
    if (v.soort === "contact" && v.bericht.length < 5) zet("bericht", "Schrijf kort uw vraag.");
    if (!v.contact) zet("contact", "Vul uw e-mailadres of telefoonnummer in, dan kunnen wij antwoorden.");
    else zet("contact", v.contact.includes("@") || /[a-z]/i.test(v.contact) ? emailFout(v.contact) : telefoonFout(v.contact));
  } else {
    const opmeting = v.soort === "opmeting";
    if (v.waarvoor.length === 0) zet("waarvoor", "Kies waarmee wij u kunnen helpen.");
    for (const [veld, waarde] of Object.entries(v.maten)) if (waarde) zet(veld, maatFout(waarde));
    if (v.postcode) zet("postcode", POSTCODE.test(v.postcode) ? undefined : "Deze postcode klopt niet. Vul bijvoorbeeld 9400 in.");
    else if (opmeting) zet("postcode", "Vul uw postcode in, bijvoorbeeld 9400.");
    if (!v.voornaam) zet("voornaam", "Vul uw voornaam in.");
    if (!v.naam) zet("naam", "Vul uw naam in.");
    if (v.telefoon) zet("telefoon", telefoonFout(v.telefoon));
    else if (opmeting) zet("telefoon", `Vul uw telefoonnummer in, bijvoorbeeld ${VOORBEELD_VAST}.`);
    zet("email", v.email ? emailFout(v.email) : "Vul uw e-mailadres in, dan kunnen wij antwoorden.");
  }
  if (!v.akkoord) zet("consent", "Vink dit aan, dan mogen wij u contacteren.");
  return fout;
}

/** Leesbare maten: "Raam: 300 cm breed, 260 cm hoog". Lege maten vallen weg. */
export function matenInWoorden(waarvoor: readonly WaarvoorId[], maten: Record<string, string>): string[] {
  return maatgroepen(waarvoor).flatMap((g) => {
    const delen = MAATGROEPEN[g].velden.flatMap(([, inZin], i) => {
      const w = maten[maatVeld(g, i)]?.trim().replace(/\s*cm$/i, "");
      return w ? [`${w} cm ${inZin}`] : [];
    });
    return delen.length ? [`${MAATGROEPEN[g].naam}: ${delen.join(", ")}`] : [];
  });
}
