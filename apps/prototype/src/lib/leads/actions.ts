"use server";

import { randomUUID } from "node:crypto";
import { catalog } from "@/lib/catalog/repository";
import { routes } from "@/lib/routes";
import { SITE } from "@/lib/site/config";
import { absoluteUrl } from "@/lib/site/seo";
import { meld } from "@/lib/melding";
import { normaliseerTelefoon } from "./consent";
import { geldigeFotos, uploadFotos } from "./fotos";
import { bewaarKlant, koppelFotos, markeerVoorOpvolging, noteerFotosKwijt, samenvatting, schrijfInVoorNieuwsbrief } from "./klant";
import { binnenLimiet } from "./limiet";
import { controleer, DUUR_VELD, isWaarvoor, KENMERKVELD, LOKVELD, maatgroepen, MAATGROEPEN, maatVeld, matenInWoorden, MAX_PRODUCTEN, nieuwsbriefFout, spamReden, startLabel, WAARVOOR } from "./regels";
import { LEAD_SOORTEN, type FormState, type Lead, type LeadSoort } from "./types";

/**
 * Server actions voor alle formulieren van de site. Elke aanvraag wordt een klantfiche in
 * Shopify (zie ./klant.ts). LEADS_DRYRUN=1 (lokaal/preview) logt de aanvraag i.p.v. ze te
 * versturen, zodat testen de winkel niet vervuilt.
 *
 * Vaste regel: `status: "ok"` enkel als de aanvraag of inschrijving echt bewaard is (of in dry-run
 * gelogd). De klant leest dan "is binnen" en wacht op Brunic. Zie scripts/test-formulieren.mjs.
 */

const DRYRUN = process.env.LEADS_DRYRUN === "1";
const FOUT_ALGEMEEN = `Het versturen is niet gelukt. Uw gegevens staan er nog. Probeer het opnieuw, of bel ons: ${SITE.phone.display}.`;

/** Een nieuwe regel komt als \r\n binnen, maar telt in het formulier als één teken: anders kapt `max` een bericht af dat wel paste. */
function tekst(fd: FormData, key: string, max = 2000): string {
  return String(fd.get(key) ?? "")
    .replace(/\r\n?/g, "\n")
    .trim()
    .slice(0, max);
}

/** Hier helpt opnieuw proberen niet, dus dat vragen we ook niet. */
const FOUT_SPAM = `Het versturen is niet gelukt. Uw gegevens staan er nog. Bel ons: ${SITE.phone.display}, of mail naar ${SITE.email}.`;

/**
 * Bots vullen het onzichtbare veld in, versturen meteen, of posten rechtstreeks zonder het formulier te
 * laden (geen duur). Er wordt dan niets bewaard, en dat zeggen we ook: een echte klant die hier toch
 * strandt, krijgt ons telefoonnummer in plaats van een valse bevestiging.
 */
function weigerSpam(fd: FormData, bron: "aanvraag" | "nieuwsbrief"): FormState | undefined {
  const reden = spamReden(tekst(fd, LOKVELD), tekst(fd, DUUR_VELD, 20));
  if (!reden) return undefined;
  meld(bron, "Niet bewaard: lijkt op spam. De bezoeker kreeg de vraag om te bellen of te mailen", { reden });
  return { status: "fout", message: FOUT_SPAM };
}

const TE_VEEL = `Versturen lukt nu even niet. Uw gegevens staan er nog. Probeer het over een kwartier opnieuw, of bel ons: ${SITE.phone.display}.`;

/**
 * Productregels server-side opbouwen uit "slug|variantId" (productpagina) of "id:productId|variantId"
 * (verlanglijst), met "|kies" erachter zolang de rolbreedte niet gekozen is — nooit vertrouwen op tekst uit de browser. Wat de catalogus niet kent of wat boven
 * de grens valt, staat er ook bij: Brunic moet weten dat er iets ontbreekt.
 */
async function productRegels(fd: FormData): Promise<Lead["producten"]> {
  const alle = [...new Set(fd.getAll("product").map((x) => String(x).slice(0, 300)))];
  const regels: Lead["producten"] = [];
  for (const raw of alle.slice(0, MAX_PRODUCTEN)) {
    const [sleutel, variantId, breedte] = raw.split("|");
    let p: Awaited<ReturnType<typeof catalog.getProductBySlug>>;
    try {
      p = sleutel.startsWith("id:") ? (await catalog.getProductsByIds([sleutel.slice(3)]))[0] : sleutel ? await catalog.getProductBySlug(sleutel) : undefined;
    } catch (e) {
      // De aanvraag mag niet sneuvelen op de catalogus: Brunic krijgt dan de verwijzing in plaats van de naam.
      meld("aanvraag", "Product niet opgezocht: de catalogus antwoordt niet", { fout: (e as Error).message });
      regels.push({ tekst: `Product ${raw} (naam niet opgezocht)` });
      continue;
    }
    if (!p) {
      regels.push({ tekst: `Product niet meer in de webshop (${sleutel})` });
      continue;
    }
    // Zonder gekozen uitvoering verzinnen we er geen: enkel bij één variant staat ze vast.
    const v = p.variants.find((x) => x.id === variantId) ?? (p.variants.length === 1 ? p.variants[0] : undefined);
    const uitvoering = v ? Object.entries(v.options).map(([naam, waarde]) => (breedte === "kies" && p.rol?.soort === "vloer" && naam === p.rol.optie ? "rolbreedte nog te kiezen" : `${naam.toLowerCase()} ${waarde}`)) : p.variants.length > 1 ? ["uitvoering nog te kiezen"] : [];
    regels.push({
      tekst: [p.title, p.facets.type?.[0], p.brand, ...uitvoering, v ? `art.nr. ${v.sku}` : null].filter(Boolean).join(" · "),
      kort: [p.title.length > 40 ? `${p.title.slice(0, 39).trimEnd()}…` : p.title, p.brand, v ? `art.nr. ${v.sku}` : "uitvoering nog te kiezen"].filter(Boolean).join(" · "),
      url: absoluteUrl(routes.product(p.slug, v?.id, breedte === "kies")),
    });
  }
  if (alle.length > MAX_PRODUCTEN) regels.push({ tekst: `En nog ${alle.length - MAX_PRODUCTEN} producten, niet meegestuurd (hoogstens ${MAX_PRODUCTEN} per aanvraag)` });
  return regels;
}

export async function verstuurAanvraag(_vorige: FormState, fd: FormData): Promise<FormState> {
  const spam = weigerSpam(fd, "aanvraag");
  if (spam) return spam;

  const soortRaw = tekst(fd, "soort", 20);
  const soort: LeadSoort = (LEAD_SOORTEN as readonly string[]).includes(soortRaw) ? (soortRaw as LeadSoort) : "contact";
  // Het winkelformulier heeft één veld "E-mail of telefoon"; de andere formulieren hebben er twee.
  const contact = fd.has("contact") ? tekst(fd, "contact", 160) : undefined;
  const voornaam = tekst(fd, "voornaam", 80);
  const naam = tekst(fd, "naam", 80);
  const email = (contact === undefined ? tekst(fd, "email", 160) : contact.includes("@") ? contact : "").toLowerCase();
  const telefoonRuw = contact === undefined ? tekst(fd, "telefoon", 40) : contact.includes("@") ? "" : contact;
  const postcode = tekst(fd, "postcode", 10);
  const bericht = tekst(fd, "bericht", 3000);
  const marketing = fd.get("marketing") === "on";
  const waarvoor = fd.getAll("waarvoor").map(String).filter(isWaarvoor);
  const maten = Object.fromEntries(maatgroepen(waarvoor).flatMap((g) => MAATGROEPEN[g].velden.map((_, i) => [maatVeld(g, i), tekst(fd, maatVeld(g, i), 12)])));

  // Dezelfde regels als in de browser (regels.ts).
  const velden = controleer({ soort, waarvoor, maten, postcode, voornaam, naam, telefoon: telefoonRuw, email, contact, bericht, akkoord: fd.get("consent") === "on" });
  if (Object.keys(velden).length > 0) return { status: "fout", velden };

  const fotos = fd.getAll("fotos").filter((x): x is File => x instanceof File && x.name !== "");
  const lead: Lead = {
    soort,
    voornaam,
    naam,
    email,
    telefoonRuw,
    telefoon: normaliseerTelefoon(telefoonRuw),
    postcode,
    waarvoor: WAARVOOR.filter((w) => waarvoor.includes(w.id)).map((w) => w.label),
    start: (contact === undefined && startLabel(soort)) || "",
    maten: matenInWoorden(waarvoor, maten),
    bericht,
    producten: await productRegels(fd),
    aantalFotos: fotos.length,
    marketing,
    bron: tekst(fd, "_bron", 300) || "/",
    tijdstip: new Date().toISOString(),
    kenmerk: tekst(fd, KENMERKVELD, 40) || randomUUID(),
  };

  // 5 geldige aanvragen per kwartier per IP-adres (zie limiet.ts); een tikfout telt niet mee.
  if (!(await binnenLimiet("aanvraag", 5, 15 * 60_000))) return { status: "fout", message: TE_VEEL };

  if (DRYRUN) {
    console.log(`[aanvraag] DRY-RUN (LEADS_DRYRUN=1) — niets verstuurd.\n${samenvatting(lead)}`);
    return bewaard(fotos.length, geldigeFotos(fotos).length);
  }

  // 1) Duurzaam opslaan. Lukt dit niet, dan is de aanvraag verloren: zeg dat eerlijk.
  let klant: Awaited<ReturnType<typeof bewaarKlant>>;
  try {
    klant = await bewaarKlant(lead);
  } catch (e) {
    meld("aanvraag", "Opslaan als Shopify-klant mislukt — de bezoeker kreeg de vraag om te bellen", { soort, fout: (e as Error).message });
    return { status: "fout", message: FOUT_ALGEMEEN };
  }

  // 2) Foto's — best effort, vóór de opvolgvlag zodat ze al op de fiche staan bij de melding.
  let aangekomen = 0;
  let fotoFout = "";
  try {
    const gids = await uploadFotos(fotos);
    await koppelFotos(klant.id, gids);
    aangekomen = gids.length;
  } catch (e) {
    fotoFout = (e as Error).message;
  }
  if (aangekomen < fotos.length) {
    meld("aanvraag", "Niet alle foto's kwamen aan (aanvraag zelf is bewaard)", { klant: klant.id, verstuurd: fotos.length, aangekomen, fout: fotoFout });
    try {
      await noteerFotosKwijt(klant, lead, aangekomen);
    } catch (e) {
      meld("aanvraag", "De notitie over de ontbrekende foto's is niet bewaard", { klant: klant.id, fout: (e as Error).message });
    }
  }

  // 3) Opvolgvlag → Shopify Flow mailt de winkel. Eén nieuwe poging: zonder vlag mailt niemand.
  for (let poging = 1; poging <= 2; poging++) {
    try {
      await markeerVoorOpvolging(klant.id);
      break;
    } catch (e) {
      if (poging === 2) {
        meld("aanvraag", "Aanvraag bewaard maar de opvolgvlag (Flow-mail) is mislukt — volg deze klant handmatig op", { klant: klant.id, soort, fout: (e as Error).message });
      }
    }
  }
  return bewaard(fotos.length, aangekomen);
}

/** Bewaard. Gingen er foto's verloren, dan staat dat erbij en zegt het formulier het aan de klant. */
const bewaard = (verstuurd: number, aangekomen: number): FormState => ({ status: "ok", ...(aangekomen < verstuurd && { fotos: { verstuurd, aangekomen } }) });

export async function schrijfIn(_vorige: FormState, fd: FormData): Promise<FormState> {
  const spam = weigerSpam(fd, "nieuwsbrief");
  if (spam) return spam;
  const email = tekst(fd, "email", 160).toLowerCase();
  const fout = nieuwsbriefFout(email);
  if (fout) return { status: "fout", velden: { email: fout } };
  if (!(await binnenLimiet("nieuwsbrief", 5, 15 * 60_000))) return { status: "fout", message: "Te veel inschrijvingen na elkaar. Probeer het later opnieuw." };
  if (DRYRUN) {
    console.log(`[nieuwsbrief] DRY-RUN — ${email}`);
    return { status: "ok" };
  }
  try {
    await schrijfInVoorNieuwsbrief(email, new Date().toISOString());
    return { status: "ok" };
  } catch (e) {
    meld("nieuwsbrief", "Inschrijven mislukt", { fout: (e as Error).message });
    return { status: "fout", message: "Inschrijven lukte even niet. Probeer het later opnieuw." };
  }
}
