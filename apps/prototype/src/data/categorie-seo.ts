/**
 * Zoekgerichte aanvullingen per categorie, in de code (niet in Shopify):
 * - `CATEGORIE_TITEL`: een eigen paginatitel (<title>) waar de categorienaam de zoekvraag niet dekt.
 *   De h1 blijft de categorienaam; ondertitel en intro blijven uit Shopify komen
 *   ("Categorie | Tekst en foto", lib/inhoud/categorie.ts).
 * - `CATEGORIE_VRAGEN`: koopvragen onder de productlijst. Een afdeling toont haar vragen enkel op
 *   haar eigen landingspagina; een subcategorie enkel als ze hier eigen vragen heeft (geen
 *   herhaalde standaardtekst op elke lijst).
 *
 * Enkel feiten die al op de site staan en door Brunic bevestigd zijn (content.ts,
 * categorie-teksten.ts, docs/teksten-en-beloftes.md). Woordkeuze: packages/catalog/beloftes-teksten.mjs.
 * Geen levertermijn hier: die zin staat enkel op /info/levering, in de algemene FAQ en bij
 * producten met een prijs.
 *
 * Aanleiding: SEO/GEO-nulmeting 14/11/2026 (docs/audits/2026-11-14-seo-geo, SEO-1-06 en SEO-1-07).
 */
import type { CategoryId } from "@/lib/catalog/types";
import { routes } from "@/lib/routes";
import { SITE } from "@/lib/site/config";
import { BEDENKTIJD, STREEK, TERUG_OP_MAAT, ZELFDE_DAG } from "@/lib/site/teksten";
import { FAQ } from "./content";

export type CategorieVraag = { q: string; a: string; link?: { href: string; label: string } };

/** Titel zonder " · Brunic Ninove" (dat voegt het sjabloon in app/layout.tsx toe); samen hoogstens 60 tekens. */
export const CATEGORIE_TITEL: Record<CategoryId, string> = {
  "c05": "Gordijnstof per meter en gordijnen op maat",
  "c02": "Behang per rol en fotobehang",
  "c04": "Vloerbekleding: vinyl en vasttapijt",
  "c03": "Vloerkleden en tapijt op maat",
  "s-stoffen-tekening": "Gordijnstof met bladeren of strepen",
  "s-stoffen-effen": "Effen gordijnstoffen",
  "s-stoffen-isolerend-verduisterend": "Verduisterende en isolerende gordijnstof",
  "s-stoffen-brandvrij": "Brandvertragende gordijnstoffen",
  "s-stoffen-benodigdheden": "Passementen en boorden voor gordijnen",
  "s-behang-bloemen": "Bloemenbehang per rol en fotobehang",
  "s-behang-streep": "Behang met strepen",
  "s-behang-effen": "Effen behang, glad of met structuur",
  "s-behang-baby": "Babybehang met dieren, bloemen of stippen",
  "s-behang-jeugd-meisjes": "Behang voor de meisjeskamer",
  "s-behang-jeugd-jongens": "Behang voor de jongenskamer",
  "s-vloerbekleding-vinyl": "Vinylvloer op rol, per m²",
  "s-vloerbekleding-click-vinyl": "Click vinyl in planken en tegels",
  "s-vloerbekleding-vasttapijt": "Vasttapijt (tapis plein) met gratis opmeting",
  "s-tapijten-modern": "Moderne vloerkleden",
  "s-tapijten-klassiek": "Klassieke vloerkleden",
  "s-tapijten-rond": "Ronde vloerkleden",
  "s-tapijten-kinder": "Vloerkleden voor de kinderkamer",
  "s-tapijten-binnen-buiten": "Vloerkleden voor binnen en buiten",
  "s-tapijten-speciale-vormen": "Vloerkleden in een organische vorm",
  "s-tapijten-op-maat": "Tapijt op maat van Desso en Tarkett",
};

/** De omschrijving voor zoekmachines, per categorie. */
export const CATEGORIE_OMSCHRIJVING: Record<CategoryId, string> = {
  "c05": `Gordijnstoffen van ADO, Artelux en Loft79 per lopende meter, of gordijnen op maat. Wij komen gratis opmeten ${STREEK}.`,
  "c02": "Behang van ESTAhome, Origin Wallcoverings en Boråstapeter koopt u per rol. Fotobehang is er in vaste maten of op maat. Stalenboeken bekijkt u in de winkel.",
  "c04": `Vinyl en vasttapijt koopt u per m², van de rol. Voor tapijttegels vraagt u een offerte. Wij komen gratis opmeten ${STREEK}.`,
  "c03": "Vloerkleden van Lalee, Ragolle en Louis De Poortere, rechthoekig, rond of in een organische vorm. Past geen vaste maat, dan is er tapijt op maat.",
  "s-stoffen-tekening": "Gordijnstoffen van ADO en Artelux met bladeren, strepen, bloemen of een grafisch motief. Per lopende meter. Voor de meeste stoffen vraagt u een offerte aan.",
  "s-stoffen-effen": "Effen gordijnstoffen van ADO, van lichtdoorlatend tot dicht. Is de stof kamerhoog, dan hebt u ook bij een breed raam geen naad. Vraag een offerte aan.",
  "s-stoffen-isolerend-verduisterend": "Verduisterende en isolerende gordijnstoffen voor de slaapkamer. Laat het gordijn ruim over het raam vallen. Langs de kant kan altijd wat licht binnenkomen.",
  "s-stoffen-brandvrij": `Brandvertragende gordijnstoffen van ADO, Artelux en Loft79. Welke brandklasse de stof moet hebben, hangt af van het gebouw. Bel ons: ${SITE.phone.display}.`,
  "s-stoffen-benodigdheden": "Boorden, onderranden en inzetstukken van ADO voor de afwerking van gordijnen. Vraag een offerte aan. Breng een stukje van uw stof mee naar de winkel.",
  "s-behang-bloemen": "Bloemenbehang in roze, groen, beige of blauw, vooral van ESTAhome. Per rol, of als fotobehang met één groot beeld. Filter op kleur en bestel online.",
  "s-behang-streep": "Behang met strepen voor de slaapkamer, de living of de gang. Verticale strepen laten een lage kamer hoger lijken. U koopt het per rol, ook online.",
  "s-behang-effen": "Effen behang, glad of met de structuur van linnen, beton of steen. Van ESTAhome en Origin Wallcoverings, per rol. Stalenboeken bekijkt u in de winkel.",
  "s-behang-baby": "Behang voor de babykamer met dieren, bloemen, stippen of sterren. U koopt het per rol. Ook fotobehang en muurstickers bestelt u online.",
  "s-behang-jeugd-meisjes": "Behang voor een meisjeskamer, met bloemen, dieren, stippen of hartjes. Per rol, of als fotobehang per stuk. Meet eerst de breedte en hoogte van de muur.",
  "s-behang-jeugd-jongens": "Behang voor een jongenskamer, met dieren, auto’s, sterren of dino’s. Per rol, of als fotobehang per stuk. Stalenboeken bekijkt u in de winkel in Ninove.",
  "s-vloerbekleding-vinyl": "Vinyl van Beauflor, Tarkett, Novilon en Gerflor, meestal op rollen van 2, 3 of 4 m breed. Is de rol breed genoeg, dan hebt u geen naad. Prijs per m².",
  "s-vloerbekleding-click-vinyl": "Click vinyl van Tarkett en Gerflor met een houtlook, steenlook of betonlook. U klikt de planken of tegels in elkaar, zonder lijm. Per doos, met een slijtlaag van 0,30 tot 0,70 mm.",
  "s-vloerbekleding-vasttapijt": `Vasttapijt van Associated Weavers, Desso, Lano, Balsan en Tarkett, per m². Wij komen gratis opmeten ${STREEK}.`,
  "s-tapijten-modern": "Moderne vloerkleden van Lalee en Ragolle, met een abstract of grafisch motief, strepen of effen. Onder meer in 160 × 230 en 200 × 290 cm. Bestel ze online.",
  "s-tapijten-klassiek": "Klassieke vloerkleden van Ragolle en Lalee, de meeste met een oosters motief. Onder meer in 160 × 230 en 200 × 290 cm. Bestel ze online.",
  "s-tapijten-rond": "Ronde vloerkleden van Louis De Poortere en Ragolle, onder meer Ø 240 cm. De meeste zijn op aanvraag. Reken onder een ronde tafel rondom 60 à 70 cm extra.",
  "s-tapijten-kinder": "Vloerkleden van Lalee voor de kinderkamer, met dieren, bloemen of een grafisch motief. U kiest uit 80 × 150, 120 × 170 en 160 × 230 cm. Bestel ze online.",
  "s-tapijten-binnen-buiten": "Vloerkleden die ook op het terras of in de veranda mogen liggen, vooral van Louis De Poortere. Van 80 × 150 tot 280 × 390 cm. De meeste zijn op aanvraag.",
  "s-tapijten-speciale-vormen": "Vloerkleden van Louis De Poortere in de vorm van een boon, in 170 × 235 en 235 × 340 cm. Ze mogen binnen en buiten liggen. Vraag een offerte aan.",
  "s-tapijten-op-maat": "Past geen vaste maat onder uw zetel of tafel, kies dan een tapijt van Desso of Tarkett in uw eigen maat. U krijgt vooraf een offerte.",
};

/** Titel en omschrijving voor zoekmachines per merk (sleutel = slug van het merk). */
export const MERK_SEO: Record<string, { titel: string; omschrijving: string }> = {
  "estahome": {
    titel: "Behang en fotobehang van ESTAhome",
    omschrijving: "Behang van ESTAhome per rol, fotobehang en muurstickers per stuk. Bij veel behangen vult u de maten van uw muur in en ziet u hoeveel rollen u nodig hebt.",
  },
  "origin-wallcoverings": {
    titel: "Behang van Origin Wallcoverings",
    omschrijving: "Behang van Origin Wallcoverings per rol, fotobehang per stuk. Bij veel behangen vult u de maten van uw muur in en ziet u hoeveel rollen u nodig hebt.",
  },
  // Zolang de rolmaten van Boråstapeter en de rolbreedtes van Lano ontbreken (viaOfferte, lib/catalog/product.ts).
  "borastapeter": {
    titel: "Behang en fotobehang van Boråstapeter",
    omschrijving: `Behang van Boråstapeter per rol, fotobehang op de maten van uw muur. De meeste bestelt u via een offerte. ${ZELFDE_DAG}`,
  },
  "walls4you": {
    titel: "Behang van Walls4You",
    omschrijving: `Behang van Walls4You, per rol van 53 cm × 10,05 m. Wij komen gratis opmeten ${STREEK}.`,
  },
  "sanders-sanders": {
    titel: "Behang van Sanders & Sanders",
    omschrijving: "Behang van Sanders & Sanders, per rol van 53 cm × 10,05 m. Bij de meeste vult u de maten van uw muur in en ziet u hoeveel rollen u nodig hebt.",
  },
  "ado": {
    titel: "Gordijnstoffen van ADO",
    omschrijving: `Gordijnstoffen van ADO, effen of met strepen of bladeren. Vraag een offerte aan. Wij komen gratis opmeten ${STREEK}.`,
  },
  "artelux": {
    titel: "Gordijnstoffen van Artelux",
    omschrijving: `Gordijnstoffen van Artelux per lopende meter, de meeste kamerhoog. Voor gordijnen op maat komen wij gratis opmeten ${STREEK}.`,
  },
  "loft79": {
    titel: "Gordijnstoffen van Loft79",
    omschrijving: `Gordijnstoffen van Loft79 per lopende meter, de meeste kamerhoog. Voor gordijnen op maat komen wij gratis opmeten ${STREEK}.`,
  },
  "beauflor": {
    titel: "Vinyl van Beauflor",
    omschrijving: "Vinyl van Beauflor per m², meestal op rollen van 2, 3 of 4 m breed. Is de rol breed genoeg, dan hebt u geen naad.",
  },
  "novilon": {
    titel: "Vinyl van Novilon",
    omschrijving: "Vinyl van Novilon per m², op rollen tot 4 m breed. Is de rol breed genoeg, dan hebt u geen naad. Vul uw maten in en u ziet hoeveel m² u nodig hebt.",
  },
  "gerflor": {
    titel: "Vinyl van Gerflor",
    omschrijving: `Vinyl van Gerflor per m², op rollen van 2 of 4 m breed, of als tegel per doos. Wij komen gratis opmeten ${STREEK}.`,
  },
  "tarkett": {
    titel: "Vinyl en vasttapijt van Tarkett en Desso",
    omschrijving: `Vinyl, vasttapijt en tapijttegels van Tarkett en van zijn merk Desso. Wij komen gratis opmeten ${STREEK}.`,
  },
  "associated-weavers": {
    titel: "Vasttapijt van Associated Weavers",
    omschrijving: "Vasttapijt van Associated Weavers per m², meestal op rollen van 4 of 5 m breed. Vul uw maten in en u ziet hoeveel m² u nodig hebt.",
  },
  "lano": {
    titel: "Vasttapijt van Lano",
    omschrijving: `Vasttapijt van Lano, via een offerte. Wij komen gratis opmeten ${STREEK}. Vakmannen leggen uw vasttapijt.`,
  },
  "balsan": {
    titel: "Vasttapijt en tapijttegels van Balsan",
    omschrijving: `Vasttapijt en tapijttegels van Balsan. Vraag een offerte aan. Wij komen gratis opmeten ${STREEK}.`,
  },
  "lalee": {
    titel: "Vloerkleden van Lalee",
    omschrijving: "Vloerkleden van Lalee, onder meer in 120 × 170, 160 × 230 en 200 × 290 cm. U kunt ze online bestellen en hebt 14 dagen bedenktijd na ontvangst.",
  },
  "ragolle": {
    titel: "Vloerkleden van Ragolle",
    omschrijving: "Vloerkleden van Ragolle, onder meer in 133 × 195, 160 × 230 en 200 × 290 cm. U kunt ze online bestellen en hebt 14 dagen bedenktijd na ontvangst.",
  },
  "louis-de-poortere": {
    titel: "Vloerkleden van Louis De Poortere",
    omschrijving: `Vloerkleden van Louis De Poortere, de meeste voor binnen en buiten. Vraag een offerte aan. ${ZELFDE_DAG}`,
  },
};

/** Een vraag uit de algemene FAQ hergebruiken: één tekst, één plaats om ze aan te passen. */
function uitFaq(begin: string): CategorieVraag {
  const f = FAQ.find((x) => x.q.startsWith(begin));
  if (!f) throw new Error(`categorie-seo.ts: geen FAQ-vraag die begint met "${begin}" (content.ts gewijzigd?)`);
  return { q: f.q, a: f.a };
}

const MAAT_VUISTREGEL =
  "Baken de maat eerst af met afplakband op de vloer. Zorg dat minstens de voorpoten van de zetel op het vloerkleed staan en laat tot aan de muur 20 tot 40 cm vrij. Onder een eettafel rekent u rondom 60 à 70 cm extra. Dan blijven de stoelen op het vloerkleed als u achteruitschuift.";

export const CATEGORIE_VRAGEN: Record<CategoryId, CategorieVraag[]> = {
  c05: [
    {
      q: "Hoe krijg ik gordijnen op maat?",
      a: "U kiest een stof en wij komen bij u opmeten. Daarna krijgt u een offerte met de prijs en de mogelijkheden voor plaatsing. Pas als u akkoord gaat, beginnen we. Uw gordijnen brengen we op maat in ons eigen atelier. Vakmannen hangen ze bij u op.",
      link: { href: routes.service("gordijnen-op-maat"), label: "Gordijnen op maat: zo verloopt het" },
    },
    {
      q: "Hoeveel stof heb ik nodig?",
      a: "Dat hangt af van de breedte van uw raam, van de plooi en van het patroon. Geef ons uw maten, dan rekenen wij het voor u uit.",
    },
    uitFaq("Is de opmeting aan huis echt gratis"),
    { ...uitFaq("Verkoopt u raamdecoratie"), link: { href: routes.service("raamdecoratie-op-maat"), label: "Rolgordijnen, plissés en jaloezieën op maat" } },
    uitFaq("Kan ik stoffen en stalen"),
    uitFaq("Hoe lang duurt het voor mijn gordijnen"),
  ],
  c02: [
    {
      q: "Hoeveel rollen behang heb ik nodig?",
      a: "Neem een muur van 3 m breed en 2,60 m hoog. Met een rol van 53 cm breed hebt u zes banen nodig. Uit een rol van 10,05 m haalt u er drie, dus u bestelt twee rollen. Trek ramen en deuren niet af. Bij een patroon hebt u soms een rol meer nodig. Bij veel behangen rekent u het op de productpagina uit voor uw eigen muur.",
      link: { href: routes.service("behang-en-fotobehang"), label: "Behangadvies en fotobehang op maat" },
    },
    {
      q: "Lijm ik de muur in of het behang?",
      a: `Kijk op de productpagina bij ‘Aanbrengen’. Bij het meeste behang lijmt u de muur in, niet de baan. Staat het er niet bij, bel ons dan: ${SITE.phone.display}.`,
    },
    {
      q: "Wat is het verschil tussen behang en fotobehang?",
      a: "Bij behang op rol komt het motief telkens terug. Fotobehang is één groot beeld dat niet herhaalt. U koopt het per stuk in een vaste maat. Van Boråstapeter bestaat het ook op maat van uw muur: daarvoor vraagt u een offerte aan.",
    },
    {
      q: "Kan ik een staal van het behang krijgen?",
      a: "Wij sturen geen stalen op. In de winkel kunt u ze wel bekijken, en waar mogelijk brengen wij ze mee bij de opmeting.",
    },
    uitFaq("Is de opmeting aan huis echt gratis"),
    uitFaq("Kan ik mijn bestelling afhalen"),
  ],
  c04: [
    {
      q: "Hoeveel m² moet ik bestellen?",
      a: "U neemt altijd de hele breedte van de rol. Voor een kamer van 3,80 × 4,40 m neemt u een stuk van 4 × 4,50 m: dat is 18 m². Is uw kamer breder dan de rol, vraag ons dan eerst raad.",
    },
    {
      q: "Wie legt de vloer?",
      a: "Vakmannen leggen uw vasttapijt. Wij komen eerst opmeten. Daarna krijgt u een offerte met de prijs en de mogelijkheden voor plaatsing. Wilt u vinyl laten leggen, vraag dan eerst of dat kan.",
      link: { href: routes.service("vasttapijt-en-vloeren"), label: "Vasttapijt laten leggen: zo verloopt het" },
    },
    uitFaq("Waarom staat er bij sommige producten"),
    uitFaq("Kan ik stoffen en stalen"),
  ],
  "s-vloerbekleding-vasttapijt": [
    {
      q: "Is vasttapijt hetzelfde als tapis plein?",
      a: "Ja. Tapis plein is een andere naam voor vasttapijt: tapijt van de rol, van muur tot muur gelegd. Het is er van Associated Weavers, Desso, Lano, Balsan en Tarkett.",
    },
    {
      q: "Hoe wordt vasttapijt verkocht?",
      a: "Per m², van een rol die meestal 4 of 5 m breed is. U neemt de hele breedte. Is de rol breed genoeg, dan hebt u geen naad.",
    },
    {
      q: "Welk materiaal kies ik?",
      a: "Polyamide veert goed terug en past op een trap of in een gang. Polypropyleen is kleurvast en makkelijk te onderhouden, maar veert minder terug. Wol is een natuurlijke vezel die goed veert. Sisal is stevig, maar kan niet goed tegen vocht. De stalen kunt u in de winkel vergelijken.",
      link: { href: routes.article("vasttapijt-kiezen"), label: "Vasttapijt kiezen: waar let u op?" },
    },
    {
      q: "Wie legt het vasttapijt?",
      a: "Dat doen vakmannen. Vraag wel eerst een opmeting, vóór u bestelt. Daarna krijgt u een offerte met de prijs en de mogelijkheden voor plaatsing.",
      link: { href: routes.service("vasttapijt-en-vloeren"), label: "Vasttapijt laten leggen: zo verloopt het" },
    },
    {
      q: "Kan ik vasttapijt terugsturen?",
      a: `Vasttapijt snijden wij voor u van de rol. Daarom geldt de wettelijke bedenktijd niet. ${TERUG_OP_MAAT}`,
    },
  ],
  c03: [
    {
      q: "Welke maat vloerkleed heb ik nodig?",
      a: MAAT_VUISTREGEL,
      link: { href: routes.article("tapijtmaat-bepalen"), label: "Welke maat vloerkleed hebt u nodig?" },
    },
    {
      q: "Wat als mijn maat er niet bij is?",
      a: "Dan kiest u een kwaliteit van Desso of Tarkett en geeft u ons de maat door. U krijgt eerst een offerte.",
      link: { href: routes.service("tapijt-op-maat"), label: "Tapijt op maat: zo verloopt het" },
    },
    {
      q: "Zijn er vloerkleden voor buiten?",
      a: "Ja, vooral van Louis De Poortere. Ze kunnen op het terras, in de veranda of onder een overkapping liggen. Kijk voor de winter na wat de fabrikant aanraadt.",
    },
    {
      q: "Kan ik een vloerkleed terugsturen?",
      a: `Een vloerkleed in een vaste maat wel. ${BEDENKTIJD} Brengt u het niet zelf terug naar de winkel, dan betaalt u de verzending.`,
    },
    uitFaq("Hoe onderhoud ik mijn gordijnen of tapijt"),
  ],
  "s-tapijten-op-maat": [
    {
      q: "Hoe bestel ik een tapijt op maat?",
      a: `Zet de naam en de kleur van het tapijt in uw aanvraag, met de lengte en de breedte. ${ZELFDE_DAG} Daarna krijgt u een offerte. Pas als u akkoord gaat, beginnen we.`,
      link: { href: routes.service("tapijt-op-maat"), label: "Tapijt op maat: zo verloopt het" },
    },
    {
      q: "Welke maat kies ik voor een tapijt op maat?",
      a: MAAT_VUISTREGEL,
      link: { href: routes.article("tapijtmaat-bepalen"), label: "Welke maat vloerkleed hebt u nodig?" },
    },
    {
      q: "Kan een tapijt op maat teruggenomen worden?",
      a: "Enkel als het onbeschadigd is en wij het nog kunnen verkopen. Kijk de maat dus goed na voor u de offerte goedkeurt.",
    },
  ],
};
