import { createHash } from "node:crypto";
import { meld } from "@/lib/melding";
import { admin } from "@/lib/shopify/admin";
import { MARKETING_CONSENT_TEKST, NIEUWSBRIEF_AAN, SERVICE_CONSENT_TEKST } from "./consent";
import { eisGelukt, type UserErrors } from "./gelukt";
import type { Lead } from "./types";

/**
 * Elke aanvraag (opmeting, offerte, contact) wordt een klantfiche in Brunics eigen
 * Shopify — de bron van waarheid, zonder extra systeem (eigendomsprincipe). Geldt voor
 * alle formulieren van de site.
 *
 * Opvolging: na het opslaan zetten we in een APARTE call de tag `opmeting-nieuw`. Dat is
 * een "Customer updated"-gebeurtenis, waarop Shopify Flow een interne mail stuurt en de
 * tag weer weghaalt (zie .env.example → Shopify Flow). Draait Flow niet, dan blijft de
 * tag staan als zichtbare achterstand in de admin.
 */
export const TAG_NIEUW = "opmeting-nieuw";

/** De fiche met de lijst van recente aanvragen (AANVRAGEN hieronder). */
const FICHE = `id note lijst: metafield(namespace: "brunic", key: "aanvragen") { value compareDigest }`;
const ZOEK_OP_EMAIL = /* GraphQL */ `
  query ZoekOpEmail($email: String!) {
    customerByIdentifier(identifier: { emailAddress: $email }) { ${FICHE} }
  }
`;
const LEES_KLANT = /* GraphQL */ `
  query LeesKlant($id: ID!) {
    customer(id: $id) { ${FICHE} }
  }
`;
const MAAK_KLANT = /* GraphQL */ `
  mutation MaakKlant($input: CustomerInput!) {
    customerCreate(input: $input) { customer { id } userErrors { field message } }
  }
`;
const WERK_KLANT_BIJ = /* GraphQL */ `
  mutation WerkKlantBij($input: CustomerInput!) {
    customerUpdate(input: $input) { customer { ${FICHE} } userErrors { field message } }
  }
`;
const CONSENT_BIJWERKEN = /* GraphQL */ `
  mutation ConsentBijwerken($input: CustomerEmailMarketingConsentUpdateInput!) {
    customerEmailMarketingConsentUpdate(input: $input) { customer { id } userErrors { field message } }
  }
`;
const TAGS_TOEVOEGEN = /* GraphQL */ `
  mutation TagsToevoegen($id: ID!, $tags: [String!]!) {
    tagsAdd(id: $id, tags: $tags) { node { id } userErrors { field message } }
  }
`;
const METAFIELDS = /* GraphQL */ `
  mutation Metafields($mfs: [MetafieldsSetInput!]!) {
    metafieldsSet(metafields: $mfs) { userErrors { field message code } }
  }
`;

type Klant = { id: string; note: string | null; lijst: { value: string; compareDigest: string } | null };
/** Een bewaarde aanvraag: de fiche en het nummer van de aanvraag. */
type Bewaard = { id: string; nr: string };
type Result<K = { id: string }> = { customer: K | null; userErrors: { field: string[] | null; message: string }[] };

const SOORT_LABEL: Record<Lead["soort"], string> = {
  opmeting: "Opmeting aan huis",
  aanvraag: "Aanvraag advies in de winkel",
  offerte: "Offerteaanvraag",
  contact: "Vraag",
};

/**
 * Het nummer van een aanvraag, in de eerste regel van haar tekst. Zelfde formulier en zelfde inhoud geven
 * hetzelfde nummer: wie na een weggevallen antwoord opnieuw verstuurt, komt er geen tweede keer bij.
 */
function aanvraagNr({ kenmerk, tijdstip, bron, ...inhoud }: Lead): string {
  void tijdstip;
  void bron;
  return createHash("sha256").update(JSON.stringify([kenmerk, inhoud])).digest("hex").slice(0, 8);
}

/** De aanvraag als leesbare tekst, met bij elk product de link, enkel de tekst, of een korte regel. */
export function samenvatting(lead: Lead, producten: "links" | "tekst" | "kort" = "links"): string {
  return [
    `${SOORT_LABEL[lead.soort]} via de website — ${new Date(lead.tijdstip).toLocaleString("nl-BE", { timeZone: "Europe/Brussels" })} [${aanvraagNr(lead)}]`,
    // Naam en e-mail zoals ingevuld: bij een bestaande klant passen we de fiche zelf niet aan.
    lead.voornaam || lead.naam ? `Naam: ${[lead.voornaam, lead.naam].filter(Boolean).join(" ")}` : null,
    lead.telefoonRuw ? `Telefoon: ${lead.telefoonRuw}` : null,
    lead.email ? `E-mail: ${lead.email}` : null,
    lead.postcode ? `Postcode: ${lead.postcode}` : null,
    "",
    lead.start ? `Wil beginnen met: ${lead.start}` : null,
    lead.waarvoor.length ? `Waarvoor: ${lead.waarvoor.join(", ")}` : null,
    lead.maten.length ? `Maten: ${lead.maten.join(" | ")}` : null,
    lead.aantalFotos ? `Foto's meegestuurd: ${lead.aantalFotos}` : null,
    // Typt een klant toevallig dezelfde lijn als onze scheiding, dan zou de notitie op de verkeerde plaats gesplitst worden.
    `Bericht: ${lead.bericht.replace(/—{8,}/g, "———") || "(geen bericht)"}`,
    lead.producten.length ? `Producten (${lead.producten.length}):\n${lead.producten.map((p) => `• ${producten === "kort" ? (p.kort ?? p.tekst) : p.tekst}${producten === "links" && p.url ? ` · ${p.url}` : ""}`).join("\n")}` : null,
    "",
    `Pagina: ${lead.bron}`,
  ]
    .filter((r) => r !== null)
    .join("\n");
}

/**
 * Toestemming bewijsbaar vastleggen: de letterlijke tekst, de bron en het tijdstip. Bij een
 * nieuwe klant ook een geweigerde marketing-opt-in — dat bewijst dat het gevraagd werd.
 *
 * Bij een bestaande klant (`bestaand`) overschrijft een formulier zonder marketingvinkje het
 * eerder vastgelegde marketingbewijs niet: iedereen kan een formulier met andermans e-mailadres
 * versturen, en dat mag een echte inschrijving niet wissen.
 */
function metafields(lead: Lead, bestaand = false): { namespace: string; key: string; type: string; value: string }[] {
  const marketingBewijs = [
    // Staat de nieuwsbrief uit, dan is er niets gevraagd en dus ook niets geweigerd.
    ...(lead.marketing || NIEUWSBRIEF_AAN
      ? [
          {
            namespace: "brunic",
            key: "consent_marketing_tekst",
            type: "multi_line_text_field",
            value: lead.marketing ? MARKETING_CONSENT_TEKST : `NIET aangevinkt: ${MARKETING_CONSENT_TEKST}`,
          },
        ]
      : []),
    { namespace: "brunic", key: "consent_bron", type: "single_line_text_field", value: lead.bron },
    { namespace: "brunic", key: "consent_tijdstip", type: "date_time", value: lead.tijdstip },
  ];
  return [
    { namespace: "brunic", key: "laatste_aanvraag", type: "multi_line_text_field", value: samenvatting(lead) },
    { namespace: "brunic", key: "consent_service_tekst", type: "multi_line_text_field", value: SERVICE_CONSENT_TEKST },
    ...(bestaand && !lead.marketing ? [] : marketingBewijs),
  ];
}

/** Zet de toestemming op een bestaande fiche. Gooit als Shopify ze niet aanvaardt. */
async function zetToestemming(klantId: string, consent: NonNullable<ReturnType<typeof emailConsent>>): Promise<void> {
  const d = await admin<{ customerEmailMarketingConsentUpdate: { customer: { id: string } | null } & UserErrors }>(CONSENT_BIJWERKEN, {
    input: { customerId: klantId, emailMarketingConsent: consent },
  });
  eisGelukt(d.customerEmailMarketingConsentUpdate, "Toestemming zetten");
  if (!d.customerEmailMarketingConsentUpdate.customer) throw new Error("Toestemming zetten: Shopify gaf geen klant terug.");
}

async function voegTagsToe(klantId: string, tags: string[]): Promise<void> {
  const d = await admin<{ tagsAdd: UserErrors }>(TAGS_TOEVOEGEN, { id: klantId, tags });
  eisGelukt(d.tagsAdd, "Tags toevoegen");
}

/** Single opt-in met tijdstip; wie niets aanvinkt staat expliciet op NOT_SUBSCRIBED. */
function emailConsent(email: string, marketing: boolean, tijdstip: string) {
  if (!email) return undefined;
  return marketing
    ? { marketingState: "SUBSCRIBED" as const, marketingOptInLevel: "SINGLE_OPT_IN" as const, consentUpdatedAt: tijdstip }
    : { marketingState: "NOT_SUBSCRIBED" as const, consentUpdatedAt: tijdstip };
}

/**
 * Bestaande klant enkel op e-mailadres. Niet op telefoon: dan zou een aanvraag met een ander
 * e-mailadres aan de fiche van een ander persoon hangen. Wie in het winkelformulier enkel een
 * nummer achterlaat, krijgt dus een eigen fiche.
 */
async function zoekKlant(email: string): Promise<Klant | null> {
  if (!email) return null;
  const d = await admin<{ customerByIdentifier: Klant | null }>(ZOEK_OP_EMAIL, { email });
  return d.customerByIdentifier;
}

/** Shopify aanvaardt hoogstens 5.000 tekens in een klantnotitie; een metafield heeft die grens niet. */
const MAX_NOTITIE = 5000;
const INGEKORT = "\n[Ingekort. De volledige aanvraag staat bij het klantveld \"laatste_aanvraag\".]";

const SCHEIDING = "\n\n————————\n\n";
const GEEN_PLAATS = "\n[Ingekort: er was geen plaats meer in deze notitie.]";

/**
 * De aanvraag voor in de klantnotitie. Een lange lijst past niet met alle links erbij: dan zonder links,
 * dan met korte regels, en in het uiterste geval ingekort mét vermelding.
 */
function notitie(lead: Lead): string {
  let tekst = samenvatting(lead);
  if (tekst.length > MAX_NOTITIE) tekst = samenvatting(lead, "tekst");
  if (tekst.length > MAX_NOTITIE) tekst = samenvatting(lead, "kort");
  return tekst.length > MAX_NOTITIE ? tekst.slice(0, MAX_NOTITIE - INGEKORT.length) + INGEKORT : tekst;
}

/* ---------------- twee aanvragen tegelijk ---------------- */

/**
 * De notitie lezen en schrijven zijn twee losse oproepen, en Shopify kan een notitie niet vergrendelen:
 * twee aanvragen van dezelfde klant kunnen elkaar daar overschrijven. Daarom staat elke aanvraag eerst in
 * het klantveld `brunic.aanvragen`. Dat veld laat zich wel veilig bijwerken: metafieldsSet weigert als
 * iemand het intussen wijzigde (compareDigest). De notitie volgt die lijst. Wie ze schrijft, kijkt daarna
 * of alles uit de lijst erin staat en vult anders aan. Zo klopt ze na de laatste schrijver altijd, in
 * welke volgorde de oproepen ook aankomen.
 */
type Aanvraag = { nr: string; tijdstip: string; tekst: string; letOp?: string };
const AANVRAGEN = "aanvragen";
/**
 * Zoveel aanvragen onthoudt het veld, en enkel van de laatste dagen: ouder werk staat in de notitie, en wat
 * de winkel daar wist, blijft weg. Opruimen gebeurt pas bij een volgende aanvraag van dezelfde klant.
 */
const MAX_LIJST = 10;
const LIJST_DAGEN = 7;
/** Elke mislukte poging wil zeggen dat een andere aanvraag wél lukte. */
const POGINGEN = 8;

/**
 * Eén item uit het veld. Is enkel het tijdstip of de waarschuwing onleesbaar, dan blijft de aanvraag staan, met het
 * tijdstip van nu: misschien staat ze niet in de notitie. undefined = hier valt geen aanvraag meer uit te lezen.
 */
function leesAanvraag(x: unknown): { aanvraag: Aanvraag; heel: boolean } | undefined {
  const a = x as Partial<Record<keyof Aanvraag, unknown>> | null;
  if (typeof a?.nr !== "string" || !/^[0-9a-f]{8}$/.test(a.nr)) return undefined;
  if (typeof a.tekst !== "string" || !a.tekst.includes(`[${a.nr}]`)) return undefined; // aan dat nummer herkennen we ze in de notitie
  const tijdstip = typeof a.tijdstip === "string" && !Number.isNaN(Date.parse(a.tijdstip)) ? a.tijdstip : undefined;
  const letOp = typeof a.letOp === "string" ? a.letOp : undefined;
  return {
    aanvraag: { nr: a.nr, tijdstip: tijdstip ?? new Date().toISOString(), tekst: a.tekst, ...(letOp === undefined ? {} : { letOp }) },
    heel: tijdstip !== undefined && letOp === a.letOp,
  };
}

/** De aanvragen in het veld, zonder de te oude. Iemand kan het veld in de admin aanpassen: wat niet meer klopt, telt in `onleesbaar`. */
function leesLijst(klant: Klant): { lijst: Aanvraag[]; onleesbaar: number } {
  let inhoud: unknown;
  try {
    inhoud = JSON.parse(klant.lijst?.value ?? "[]");
  } catch {
    return { lijst: [], onleesbaar: 1 };
  }
  if (!Array.isArray(inhoud)) return { lijst: [], onleesbaar: 1 };
  const gelezen = inhoud.map(leesAanvraag);
  const goed = gelezen.flatMap((g) => (g ? [g.aanvraag] : []));
  const grens = Date.now() - LIJST_DAGEN * 86_400_000;
  return { lijst: goed.filter((a) => Date.parse(a.tijdstip) > grens), onleesbaar: gelezen.filter((g) => !g?.heel).length };
}
const lijstVeld = (lijst: Aanvraag[]) => ({ namespace: "brunic", key: AANVRAGEN, type: "json", value: JSON.stringify(lijst.slice(0, MAX_LIJST)) });

async function leesKlant(id: string): Promise<Klant> {
  const { customer } = await admin<{ customer: Klant | null }>(LEES_KLANT, { id });
  if (!customer) throw new Error("Klant lezen: Shopify gaf geen klant terug.");
  return customer;
}

/**
 * Wijzigt de lijst zonder een andere aanvraag te overschrijven. `wijzig` geeft de velden die erbij horen,
 * of undefined als er niets te doen is. Geeft de fiche terug met de lijst zoals ze nu is.
 */
async function wijzigLijst(klant: Klant, wijzig: (lijst: Aanvraag[]) => { lijst: Aanvraag[]; velden: ReturnType<typeof metafields> } | undefined): Promise<Klant> {
  for (let poging = 1; ; poging++) {
    const { lijst, onleesbaar } = leesLijst(klant);
    const nieuw = wijzig(lijst);
    if (!nieuw) return klant;
    const veld = lijstVeld(nieuw.lijst);
    const { metafieldsSet: antwoord } = await admin<{ metafieldsSet: { userErrors: { message: string; code?: string | null }[] } }>(METAFIELDS, {
      mfs: [{ ...veld, compareDigest: klant.lijst?.compareDigest ?? null }, ...nieuw.velden].map((m) => ({ ...m, ownerId: klant.id })),
    });
    const verouderd = antwoord?.userErrors?.some((e) => e.code === "STALE_OBJECT");
    if (!verouderd || poging === POGINGEN) {
      eisGelukt(antwoord, "Aanvraag bewaren");
      if (onleesbaar) meld("aanvraag", "Het klantveld brunic.aanvragen was met de hand gewijzigd. Wat onleesbaar was, is hersteld of eruit gehaald. Kijk of de notitie volledig is", { klant: klant.id, onleesbaar });
      return { ...klant, lijst: { value: veld.value, compareDigest: "" } };
    }
    klant = await leesKlant(klant.id);
  }
}

/** De eerste regel van een aanvraag (samenvatting), met de waarschuwing die erboven kan staan. Oude aanvragen hebben geen nummer. */
const KOP = new RegExp(`^(?:LET OP \\([0-9a-f]{8}\\):.*\\n\\n)?(?:${Object.values(SOORT_LABEL).join("|")}) via de website — .*$`, "m");

/** Waar de aanvraag van de site staat in dit stuk van de notitie. Wat erboven of eronder staat, schreef de winkel. */
function plekVanAanvraag(stuk: string): [van: number, tot: number] | undefined {
  const kop = KOP.exec(stuk);
  if (!kop) return undefined;
  const slot = [...stuk.matchAll(/^(?:Pagina: |\[Ingekort).*$/gm)].at(-1);
  return [kop.index, slot && slot.index > kop.index ? slot.index + slot[0].length : stuk.length];
}

/** Korter dan dit heeft een ingekorte aanvraag geen zin meer. */
const MIN_AANVRAAG = 300;

/**
 * Past de notitie niet, dan wijken de aanvragen van de site, de oudste eerst: ingekort, of helemaal weg. Wat de
 * winkel zelf schreef, staat nergens anders en blijft (RT-36). De nieuwste aanvraag blijft altijd staan.
 */
function maakPlaats(note: string): string {
  const stukken = note.split(SCHEIDING);
  const nieuwste = stukken.findIndex(plekVanAanvraag);
  for (let i = stukken.length - 1; i >= 0 && i >= nieuwste; i--) {
    const teVeel = stukken.join(SCHEIDING).length - MAX_NOTITIE;
    if (teVeel <= 0) break;
    const plek = plekVanAanvraag(stukken[i]);
    if (!plek) continue;
    const [voor, aanvraag, na] = [stukken[i].slice(0, plek[0]), stukken[i].slice(...plek), stukken[i].slice(plek[1])];
    const ruimte = i === nieuwste ? Math.max(MIN_AANVRAAG, aanvraag.length - teVeel) : aanvraag.length - teVeel;
    if (ruimte >= MIN_AANVRAAG && ruimte < aanvraag.length) {
      const slot = i === nieuwste ? INGEKORT : GEEN_PLAATS;
      stukken[i] = voor + aanvraag.replace(/\n\[Ingekort.*$/, "").slice(0, ruimte - slot.length) + slot + na;
    } else if (i > nieuwste) {
      const vanDeWinkel = `${voor.trimEnd()}\n${na.trimStart()}`.trim();
      stukken.splice(i, 1, ...(vanDeWinkel ? [vanDeWinkel] : []));
    }
  }
  return stukken.join(SCHEIDING);
}

/** De notitie met elke aanvraag uit de lijst erin, de nieuwste bovenaan. Wat er al stond, blijft staan. */
function vulNotitieAan(note: string, lijst: Aanvraag[]): string {
  let plek = 0; // vlak na de vorige, nieuwere aanvraag
  for (const a of lijst) {
    let kop = note.indexOf(`[${a.nr}]`);
    if (kop < 0) {
      const voor = note.slice(0, plek);
      const na = note.slice(plek);
      const begin = voor && !voor.endsWith(SCHEIDING) ? voor + SCHEIDING : voor;
      note = begin + a.tekst + (na && SCHEIDING + na);
      kop = begin.length;
    }
    if (a.letOp && !note.includes(a.letOp)) {
      const regel = note.lastIndexOf("\n", kop) + 1;
      note = `${note.slice(0, regel)}${a.letOp}\n\n${note.slice(regel)}`;
      kop += a.letOp.length + 2;
    }
    const eind = note.indexOf(SCHEIDING, kop);
    plek = eind < 0 ? note.length : eind + SCHEIDING.length;
  }
  return maakPlaats(note).trimEnd();
}

/**
 * Schrijft de notitie tot elke aanvraag uit de lijst erin staat. Gooit als dat niet lukt, en zegt dan waar de
 * winkel moet kijken: onze laatste schrijfbeurt kan een andere, al bevestigde aanvraag uit de notitie geduwd hebben.
 */
async function werkNotitieBij(klant: Klant): Promise<void> {
  try {
    await schrijfNotitie(klant);
  } catch (e) {
    throw new Error(`${(e as Error).message} Bij klant ${klant.id} is de notitie mogelijk onvolledig: alle recente aanvragen staan in het klantveld brunic.${AANVRAGEN}.`);
  }
}
async function schrijfNotitie(klant: Klant): Promise<void> {
  for (let poging = 0; ; poging++) {
    const huidig = (klant.note ?? "").trimEnd();
    const vol = vulNotitieAan(huidig, leesLijst(klant).lijst);
    const note = vol.slice(0, MAX_NOTITIE).trimEnd();
    if (note === huidig) return;
    // De tekst van de winkel alleen is al te lang. Wie de notitie nu opent, moet weten dat er onderaan iets weg is.
    if (vol.length > MAX_NOTITIE) meld("aanvraag", "De klantnotitie is vol. Onderaan is tekst van de winkel weggevallen: maak ze korter", { klant: klant.id, tekens: vol.length - MAX_NOTITIE });
    if (poging === POGINGEN) throw new Error("Klantnotitie bijwerken: te veel wijzigingen tegelijk.");
    // Shopify geeft de fiche terug zoals ze is ná het schrijven, dus ook met een lijst die intussen langer werd.
    const { customerUpdate } = await admin<{ customerUpdate: Result<Klant> }>(WERK_KLANT_BIJ, { input: { id: klant.id, note } });
    eisGelukt(customerUpdate, "Klantnotitie bijwerken");
    if (!customerUpdate.customer) throw new Error("Klantnotitie bijwerken: Shopify gaf geen klant terug.");
    klant = customerUpdate.customer;
  }
}

/**
 * Maakt of werkt de klant bij. Gooit bij fouten — de aanroeper vangt dat af.
 *
 * Bestaat de klant al (zelfde e-mailadres), dan voegen we enkel toe: de aanvraag bovenaan
 * de notitie, tags en de aanvraagvelden. Naam en telefoon op de fiche blijven zoals
 * ze waren — een formulier is niet geauthenticeerd en mag geen klantgegevens wijzigen (B03).
 */
export async function bewaarKlant(lead: Lead): Promise<Bewaard> {
  const tags = ["website", `lead-${lead.soort}`, ...(lead.marketing ? ["nieuwsbrief"] : [])];
  const consent = emailConsent(lead.email, lead.marketing, lead.tijdstip);

  const nr = aanvraagNr(lead);
  const aanvraag: Aanvraag = { nr, tijdstip: lead.tijdstip, tekst: notitie(lead) };

  async function werkBij(klant: Klant): Promise<Bewaard> {
    // Staat ze er al (het antwoord op een vorige poging viel weg), dan komt ze er niet nog eens bij.
    const metLijst = await wijzigLijst(klant, (lijst) => (lijst.some((a) => a.nr === nr) ? undefined : { lijst: [aanvraag, ...lijst], velden: metafields(lead, true) }));
    await werkNotitieBij(metLijst);
    // Het consentveld is een aparte call. Een bestaande inschrijving zetten we nooit terug op
    // NOT_SUBSCRIBED door een leeg vinkje.
    // Vanaf hier is de aanvraag bewaard. Wat nog mislukt, melden we: "niet gelukt" tonen zou de klant ze twee keer laten versturen.
    const daarna: [wat: string, doe: () => Promise<void>][] = [["tags", () => voegTagsToe(klant.id, tags)]];
    if (lead.marketing && consent) daarna.push(["nieuwsbrieftoestemming", () => zetToestemming(klant.id, consent)]);
    for (const [wat, doe] of daarna) {
      try {
        await doe();
      } catch (e) {
        meld("aanvraag", `Aanvraag bewaard, maar dit is niet gelukt: ${wat}`, { klant: klant.id, soort: lead.soort, fout: (e as Error).message });
      }
    }
    return { id: klant.id, nr };
  }

  const bestaand = await zoekKlant(lead.email);
  if (bestaand) return werkBij(bestaand);

  // Shopify vraagt minstens een naam, e-mailadres of nummer. Blijft enkel een onbruikbaar of al
  // gebruikt nummer over, dan wordt dat de naam: de aanvraag mag daar niet op sneuvelen.
  const achternaam = (phone: string | undefined) => lead.naam || (lead.email || lead.voornaam || phone ? undefined : `Website ${lead.telefoonRuw}`);
  const maak = (phone: string | undefined) =>
    admin<{ customerCreate: Result }>(MAAK_KLANT, {
      input: {
        email: lead.email || undefined,
        firstName: lead.voornaam || undefined,
        lastName: achternaam(phone),
        phone,
        tags,
        metafields: [...metafields(lead), lijstVeld([aanvraag])],
        note: aanvraag.tekst,
        emailMarketingConsent: consent,
      },
    });
  let antwoord = (await maak(lead.telefoon ?? undefined)).customerCreate;

  // Telefoonnummer al in gebruik bij een andere klant (Shopify eist uniek): zonder nummer
  // aanmaken — het staat ook in de notitie. Nooit aan die andere klant koppelen.
  if (!antwoord.customer && lead.telefoon && antwoord.userErrors.some((e) => e.field?.includes("phone"))) {
    antwoord = (await maak(undefined)).customerCreate;
  }
  if (antwoord.customer) {
    eisGelukt(antwoord, "Klant aanmaken");
    return { id: antwoord.customer.id, nr };
  }

  // Vangnet tegen een race (twee aanvragen tegelijk): de klant met dit e-mailadres bestond tóch al.
  if (antwoord.userErrors.some((e) => /taken|already exists/i.test(e.message))) {
    const k = await zoekKlant(lead.email);
    if (k) return werkBij(k);
  }
  throw new Error(antwoord.userErrors[0]?.message ?? "Klant aanmaken mislukt.");
}

/** Foto's (Shopify File-GID's) op de klantfiche, zodat ze in de admin zichtbaar zijn. */
export async function koppelFotos(klantId: string, fotoGids: string[]): Promise<void> {
  if (fotoGids.length === 0) return;
  const d = await admin<{ metafieldsSet: UserErrors }>(METAFIELDS, {
    mfs: [{ ownerId: klantId, namespace: "brunic", key: "aanvraag_fotos", type: "list.file_reference", value: JSON.stringify(fotoGids) }],
  });
  eisGelukt(d.metafieldsSet, "Foto's koppelen");
}

/** Niet alle foto's kwamen aan: vlak boven de aanvraag in de notitie en in het aanvraagveld, zodat de winkel er niet naar zoekt. */
export async function noteerFotosKwijt({ id, nr }: Bewaard, lead: Lead, aangekomen: number): Promise<void> {
  const letOp = `LET OP (${nr}): ${aangekomen} van de ${lead.aantalFotos} foto's kwamen aan. De klant kreeg de vraag om ze te mailen.`;
  // Opnieuw lezen: tijdens het opladen kan er een aanvraag bij gekomen zijn.
  const klant = await wijzigLijst(await leesKlant(id), (lijst) => {
    if (!lijst.some((a) => a.nr === nr)) throw new Error(`Aanvraag ${nr} staat niet meer in het klantveld brunic.${AANVRAGEN}.`);
    return {
      lijst: lijst.map((a) => (a.nr === nr ? { ...a, letOp } : a)),
      // `laatste_aanvraag` enkel als dit nog altijd de laatste is.
      velden: lijst[0].nr === nr ? [{ namespace: "brunic", key: "laatste_aanvraag", type: "multi_line_text_field", value: `${letOp}\n\n${samenvatting(lead)}` }] : [],
    };
  });
  await werkNotitieBij(klant);
}

/** Zet de opvolgvlag als aparte update — dit laat Shopify Flow afgaan. */
export async function markeerVoorOpvolging(klantId: string): Promise<void> {
  await voegTagsToe(klantId, [TAG_NIEUW]);
}

/** Nieuwsbrief: klant aanmaken of bijwerken met e-mailtoestemming (single opt-in). Gooit als de toestemming er niet op staat. */
export async function schrijfInVoorNieuwsbrief(email: string, tijdstip: string): Promise<void> {
  const consent = emailConsent(email, true, tijdstip)!;
  const tags = ["nieuwsbrief", "website"];
  const werkBij = async (klant: Klant) => {
    await zetToestemming(klant.id, consent);
    // De toestemming telt; de tag is enkel handig in de admin.
    try {
      await voegTagsToe(klant.id, tags);
    } catch (e) {
      meld("nieuwsbrief", "Ingeschreven, maar de tag is niet gezet", { klant: klant.id, fout: (e as Error).message });
    }
  };

  const bestaand = await zoekKlant(email);
  if (bestaand) return werkBij(bestaand);
  const data = await admin<{ customerCreate: Result }>(MAAK_KLANT, {
    input: { email, tags, emailMarketingConsent: consent },
  });
  const { customer, userErrors } = data.customerCreate;
  if (customer) return eisGelukt(data.customerCreate, "Klant aanmaken");
  // Intussen toch aangemaakt (twee verzendingen tegelijk): dan staat de toestemming er nog niet op.
  if (userErrors.some((e) => /taken|already exists/i.test(e.message))) {
    const k = await zoekKlant(email);
    if (k) return werkBij(k);
  }
  throw new Error(userErrors[0]?.message ?? "Inschrijven mislukt.");
}
