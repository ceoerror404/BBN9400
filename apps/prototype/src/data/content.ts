/**
 * Redactionele inhoud: diensten (Op maat & plaatsing), inspiratie-artikels,
 * infopagina's en veelgestelde vragen. Vlaams, u-vorm.
 *
 * Enkel feiten die Brunic bevestigde (docs/teksten-en-beloftes.md, 13/11/2026): familiebedrijf
 * sinds 1982 in Ninove, nv sinds 1992; service, kwaliteit en een eigen atelier waar gordijnen op
 * maat gebracht worden; gratis opmeting aan huis (ook behang); plaatsing door vakmannen (derden);
 * reactie nog dezelfde dag; online bestellingen binnen de week. Woordkeuze en wat niet mag:
 * packages/catalog/beloftes-teksten.mjs. Geen prijzen of kosten: die staan in de offerte of bij het afrekenen.
 * Beelden komen uit `BEELD` (src/data/beelden.ts).
 */
import type { CategoryId, ImageRef } from "@/lib/catalog/types";
import { BEELD } from "@/data/beelden";
import { SITE } from "@/lib/site/config";
import { AFHALEN, BEDENKTIJD, BETALEN, LEVERTIJD_ZIN, STAAL_BELLEN, STREEK, TERUG_OP_MAAT, VERDER, ZELFDE_DAG } from "@/lib/site/teksten";
import type { StartSoort, WaarvoorId } from "@/lib/leads/regels";
import { BELEID_VERSIE } from "@/lib/consent/regels";

const ADRES = `${SITE.address.street}, ${SITE.address.postalCode} ${SITE.address.city}`;

/* ------------------------------------------------------------------ */
/* Diensten                                                             */
/* ------------------------------------------------------------------ */

/** Extra blok op een dienstpagina, met een eigen anker. */
export type ServiceSection = {
  /** Anker (#id). Oude URL's van brunic.be landen hier (next.config.ts, lib/site/oude-urls.ts): niet hernoemen zonder die mee aan te passen. */
  id: string;
  title: string;
  paragraphs: string[];
  /** Kleine vergelijkingstabel onder de alinea's; de eerste kolom is het kenmerk. */
  table?: { head: string[]; rows: string[][] };
};

export type Service = {
  slug: string;
  title: string;
  summary: string;
  image: ImageRef;
  /** Onder de foto: de stof van een leverancier, zodat ze niet voor eigen werk doorgaat. */
  bijschrift?: string;
  /** Wat in het aanvraagformulier al aangeduid staat. */
  waarvoor: WaarvoorId[];
  /** Hoe het formulier begint; zonder is dat een gratis opmeting. */
  start?: StartSoort;
  steps: { title: string; text: string }[];
  body: string[];
  relatedCategoryIds: CategoryId[];
  /** Waaruit de productstrook komt, als dat niet alle categorieën hierboven zijn. */
  strook?: CategoryId[];
  /** Paginatitel (<title>) als die moet afwijken van de h1, zonder " · Brunic Ninove"; samen hoogstens 60 tekens. */
  seoTitle?: string;
  /** Meta description (hoogstens 155 tekens); anders de samenvatting, ingekort op een woordgrens. */
  seoDescription?: string;
  /** Blokken onder de lopende tekst, elk met een anker. */
  sections?: ServiceSection[];
};

/**
 * Algemene werkwijze voor al het maatwerk (overzichtspagina Op maat & plaatsing).
 * De stappen per dienst staan bij die dienst.
 */
export const WERKWIJZE: { title: string; text: string }[] = [
  { title: "U vraagt aan", text: ZELFDE_DAG },
  { title: "Wij meten op", text: "Waar mogelijk brengen wij stalen mee. Daarna krijgt u een offerte met de prijs en de mogelijkheden voor plaatsing." },
  { title: "Na uw akkoord", text: "Dan beginnen we. Uw gordijnen brengen we op maat in ons eigen atelier." },
];

export const SERVICES: Service[] = [
  {
    slug: "gordijnen-op-maat",
    title: "Gordijnen op maat",
    summary: `De prijs hangt af van uw ramen en van de stof. Wij komen gratis opmeten ${STREEK}. Daarna krijgt u een offerte.`,
    image: BEELD.dienstGordijnen,
    bijschrift: "Stof: Miran van ADO",
    waarvoor: ["gordijnen"],
    steps: [
      { title: "Stof kiezen", text: "In de winkel bekijkt u stoffen van ADO, Artelux en Loft79. Breng een foto van de kamer mee. Wilt u eerst laten opmeten, zeg dan welke stalen u wilt zien. Waar mogelijk brengen we ze mee." },
      { title: "Opmeten", text: "Wij meten uw ramen op. Denk vooraf al eens na waar de rail moet komen, hoe lang de gordijnen moeten zijn en welke plooi u wilt." },
      { title: "Offerte", text: "In de offerte staan de prijs, de mogelijkheden voor plaatsing en waar nodig de termijn. Pas als u akkoord gaat, beginnen we." },
      { title: "Op maat en ophangen", text: "Uw gordijnen brengen we op maat in ons eigen atelier. Vakmannen hangen ze bij u op." },
    ],
    body: [
      "Ziet u in de webshop een prijs bij een stof, dan is dat de prijs per lopende meter. Het is niet de prijs van een afgewerkt gordijn.",
      "Veel stoffen zijn kamerhoog, meestal 300 cm. Dan hebt u ook bij een breed raam geen naad.",
      "Ook bij een verduisterende stof kan er langs de randen wat licht binnenkomen.",
    ],
    relatedCategoryIds: ["c05", "s-stoffen-isolerend-verduisterend"],
    seoTitle: "Gordijnen op maat, met gratis opmeting",
    seoDescription: `Gordijnen op maat met stoffen van ADO, Artelux en Loft79. Gratis opmeting ${STREEK}, daarna een offerte met de prijs.`,
  },
  {
    slug: "raamdecoratie-op-maat",
    title: "Raamdecoratie op maat",
    summary: `Rolgordijnen, plissés, jaloezieën en vouwgordijnen vindt u niet in de webshop. Kom kijken in de winkel, of laat ons gratis opmeten ${STREEK}. Na de opmeting krijgt u een offerte met de prijs.`,
    image: BEELD.dienstRaamdecoratie,
    waarvoor: ["raamdecoratie"],
    steps: [
      { title: "Kiezen", text: "Zeg ons wat het moet doen: inkijk tegenhouden, de zon temperen of de kamer verduisteren. In de winkel ziet u de kleuren en de materialen." },
      { title: "Opmeten", text: "Wij meten elk raam op. Zeg het ons als er een klink of een vensterbank in de weg zit, en aan welke kant u de bediening wilt." },
      { title: "Offerte", text: "In de offerte staan ook de mogelijkheden voor plaatsing en waar nodig de termijn. Pas als u akkoord gaat, beginnen we." },
      { title: "Plaatsen", text: "Vakmannen plaatsen uw raamdecoratie." },
    ],
    body: [
      "In een keuken of een badkamer hangt een gordijn vaak in de weg. Een rolgordijn of een jaloezie neemt minder plaats in.",
    ],
    relatedCategoryIds: ["c05", "s-stoffen-isolerend-verduisterend"],
    seoTitle: "Rolgordijnen, plissés & jaloezieën op maat",
    seoDescription: `Rolgordijnen, plissés, jaloezieën en vouwgordijnen op maat van uw ramen. Gratis opmeting ${STREEK}, daarna een offerte.`,
    // Enkel de types die Brunic bevestigde. De oude site had ook kant-en-klare rolgordijnen,
    // duo-rolgordijnen, shutters, Velux … : pas toevoegen na bevestiging (docs/vragen-aan-brunic.md, vraag 19).
    sections: [
      {
        id: "rolgordijnen",
        title: "Rolgordijnen op maat",
        paragraphs: ["Een rolgordijn is één doek dat u oprolt tot de hoogte die u wilt. U kiest een lichtdoorlatend of een verduisterend doek."],
      },
      {
        id: "lichtdoorlatend-of-verduisterend",
        title: "Lichtdoorlatend of verduisterend rolgordijn?",
        paragraphs: ["Een lichtdoorlatend rolgordijn filtert het daglicht. De kamer blijft helder, terwijl u overdag uit het zicht zit. ’s Avonds, met het licht aan, ziet men van buiten wel uw silhouet.", "Een verduisterend rolgordijn houdt het licht tegen. Langs de randen van het doek kan altijd wat licht binnenvallen. Vraag ons bij de opmeting of het doek het best in de raamopening komt of ervoor."],
        table: {
          head: ["", "Lichtdoorlatend", "Verduisterend"],
          rows: [
            ["Daglicht", "Gefilterd: de kamer blijft helder", "Tegengehouden"],
            ["Privacy overdag", "Ja", "Ja"],
            ["Privacy ’s avonds, met het licht aan", "Silhouetten blijven zichtbaar", "Ja"],
            ["Geschikt voor", "Living, keuken, bureau", "Slaapkamer, kinderkamer"],
          ],
        },
      },
      {
        id: "kleur",
        title: "Wit, ecru of een donkere tint?",
        paragraphs: ["Een lichte tint, zoals wit of ecru, houdt de kamer helder. Een donkere tint tempert het licht sterker. Wilt u ’s avonds ook geen inkijk, hang dan een gordijn bij een lichtdoorlatend rolgordijn."],
      },
      {
        id: "plisses",
        title: "Plissés",
        paragraphs: ["Een plissé is een geplooid doek dat compact opvouwt. Het bestaat ook voor schuine ramen. Sommige modellen opent u ook van bovenaf. Dan komt er licht binnen en blijft het onderste deel van het raam dicht."],
      },
      {
        id: "jaloezieen",
        title: "Jaloezieën",
        paragraphs: ["Met de lamellen richt u het licht. Zet ze open voor licht en uitzicht, kantel ze tegen inkijk of doe ze dicht."],
      },
      {
        id: "vouwgordijnen",
        title: "Vouwgordijnen",
        paragraphs: ["Een vouwgordijn is van stof. Trekt u het op, dan vouwt het bovenaan samen."],
      },
    ],
  },
  {
    slug: "opmeting-aan-huis",
    title: "Gratis opmeting aan huis",
    summary: `Wij komen tot bij u ${STREEK}. ${VERDER} U hoeft zelf niets te meten of uit te rekenen.`,
    image: BEELD.dienstOpmeting,
    waarvoor: [],
    steps: [
      { title: "Aanvraag", text: "Zeg om welke kamers het gaat. Foto’s mogen erbij." },
      { title: "Afspraak", text: "We kiezen samen een dag en een uur. Zeg dan ook welke stalen u wilt zien. Waar mogelijk brengen we ze mee." },
      { title: "Opmeting", text: "Wij meten uw ramen, muren of vloer op. Voor behang rekenen we uit hoeveel rollen u nodig hebt." },
      { title: "Offerte", text: "Daarna krijgt u een offerte met de prijs, de mogelijkheden voor plaatsing en waar nodig de termijn. Pas als u akkoord gaat, beginnen we." },
    ],
    body: [],
    // Behang hoort erbij: opmeting aan huis kan ook voor behang (beslist 13/11/2026).
    relatedCategoryIds: ["c05", "c04", "c02"],
    seoTitle: "Gratis opmeting in de Denderstreek",
    seoDescription: `Wij komen gratis opmeten ${STREEK}: ramen, muren en vloeren. Daarna krijgt u een offerte. De opmeting verplicht u tot niets.`,
  },
  {
    slug: "plaatsing",
    title: "Plaatsing door vakmannen",
    summary: `Voor gordijnen, raamdecoratie en vasttapijt. Om u een prijs te geven, komen wij eerst gratis opmeten ${STREEK}.`,
    image: BEELD.dienstPlaatsing,
    waarvoor: [],
    steps: [
      { title: "Opmeten", text: "Wij nemen de maten bij u thuis. Zeg erbij wat er nu hangt of ligt, en vraag wat u voor de plaatsing moet vrijmaken." },
      { title: "Offerte", text: "Daarna krijgt u een offerte met de prijs, de mogelijkheden voor plaatsing en waar nodig de termijn. Pas als u akkoord gaat, beginnen we." },
      { title: "Plaatsen", text: "Vakmannen hangen uw gordijnen op, plaatsen uw raamdecoratie of leggen uw vasttapijt." },
    ],
    body: [
      `Wilt u behang of vinyl laten plaatsen, vraag dan eerst of dat kan: ${SITE.phone.display}.`,
    ],
    relatedCategoryIds: ["c05", "c04"],
    seoTitle: "Gordijnen en vasttapijt laten plaatsen",
    seoDescription: "Vakmannen hangen uw gordijnen op, plaatsen uw raamdecoratie of leggen uw vasttapijt. De mogelijkheden en de prijs staan in uw offerte.",
  },
  {
    slug: "vasttapijt-en-vloeren",
    title: "Vasttapijt laten leggen",
    summary: `Wij komen de kamer gratis opmeten ${STREEK}. In de offerte staan de prijs en de mogelijkheden om uw vasttapijt (tapis plein) te laten leggen.`,
    image: BEELD.dienstVloeren,
    waarvoor: ["vasttapijt"],
    steps: [
      { title: "Kiezen", text: "In de winkel kunt u de stalen bekijken en voelen." },
      { title: "Opmeten", text: "Wij meten de kamer op. Vraag ons of er een naad komt, en waar." },
      { title: "Offerte", text: "In de offerte staat waar nodig ook de termijn. Pas als u akkoord gaat, beginnen we." },
      { title: "Leggen", text: "Vakmannen leggen uw vasttapijt. Vraag vooraf wat er uit de kamer moet." },
    ],
    body: [
      "Wordt er veel gelopen, zoals op de trap of in de gang, neem dan een sterk vasttapijt, bijvoorbeeld met korte lussen. In een slaapkamer mag het zachter zijn. Hebt u een kat of een hond, let dan op met lussen: nagels kunnen erin haken.",
      "Polyamide is sterk en veert terug. Polyester voelt vaak zachter aan. Polypropyleen is gemakkelijk te onderhouden. Sisal legt u beter niet in een vochtige kamer.",
      "Het meeste vasttapijt kunt u ook online bestellen, per m². Wilt u het laten leggen, vraag dan eerst een opmeting.",
    ],
    relatedCategoryIds: ["c04", "s-vloerbekleding-vasttapijt"],
    seoTitle: "Vasttapijt laten opmeten en leggen",
    seoDescription: `Vasttapijt (tapis plein) van onder meer Associated Weavers, Lano en Balsan. Gratis opmeting ${STREEK}, daarna een offerte.`,
  },
  {
    slug: "tapijt-op-maat",
    title: "Tapijt op maat",
    summary: "Staat uw maat niet bij onze vloerkleden, vraag dan een offerte voor een tapijt op maat.",
    image: BEELD.dienstTapijtOpMaat,
    waarvoor: ["tapijt"],
    start: "offerte",
    steps: [
      { title: "Maat bepalen", text: "Baken de maat af met afplakband op de vloer. Dan ziet u of ze klopt." },
      { title: "Kiezen", text: "In de winkel kiest u de kwaliteit en de kleur, onder meer van Desso en Tarkett." },
      { title: "Offerte", text: "We noteren de maat en de kwaliteit. U krijgt een offerte met de prijs en waar nodig de termijn. Pas als u akkoord gaat, beginnen we." },
    ],
    body: [
      "In een zithoek staan minstens de voorpoten van de zetel op het tapijt. Laat tot aan de muur 20 tot 40 cm vloer vrij. Onder een eettafel rekent u rondom 60 à 70 cm extra. Dan blijven de stoelen op het tapijt als u achteruitschuift.",
      "Een tapijt op maat nemen wij enkel terug als het onbeschadigd is en wij het nog kunnen verkopen. Kijk de maat dus goed na voor u de offerte goedkeurt.",
    ],
    relatedCategoryIds: ["s-tapijten-op-maat", "c03"],
    strook: ["s-tapijten-op-maat"], // enkel tapijt van de rol, geen vloerkleden in vaste maten
    seoTitle: "Tapijt op maat laten maken",
    seoDescription: "Staat uw maat niet bij onze vloerkleden, vraag dan een offerte voor een tapijt op maat. U kiest de afmeting, de kwaliteit en de kleur.",
    // Deze pagina legt uit hoe het werkt; de lijst /catalogus/tapijten/op-maat toont de kwaliteiten
    // (eigen titel in data/categorie-seo.ts), zodat de twee niet om dezelfde zoekvraag strijden.
  },
  {
    slug: "behang-en-fotobehang",
    title: "Behang en fotobehang",
    summary: `Geef ons de maten van uw muur, dan rekenen wij uit hoeveel rollen u nodig hebt. Weet u niet hoe u moet meten, dan komen wij gratis opmeten ${STREEK}.`,
    image: BEELD.dienstBehang,
    waarvoor: ["behang"],
    start: "offerte",
    steps: [
      { title: "Kiezen", text: "In de winkel bladert u in de stalenboeken." },
      { title: "Meten", text: "Meet de breedte en de hoogte van elke muur die u wilt behangen. Ramen en deuren trekt u niet af. Is het meer dan één muur, zet de andere maten dan in uw bericht." },
      { title: "Berekenen", text: "Behang koopt u per rol. Is het patroon groot, dan hebt u soms meer rollen nodig. Dat rekenen wij mee. Bij veel behangen kunt u het ook zelf berekenen op de productpagina." },
      { title: "Bestellen", text: "Behang op rol koopt u in de winkel. Het meeste bestelt u ook in de webshop. Voor fotobehang op maat krijgt u eerst een offerte." },
    ],
    body: [
      "Fotobehang bestaat in vaste maten. Past er geen, dan heeft Boråstapeter andere ontwerpen op de maat van uw muur.",
      "Fotobehang op maat nemen wij enkel terug als het onbeschadigd is en wij het nog kunnen verkopen. Kijk de maten dus goed na voor u de offerte goedkeurt.",
      `Wilt u behang laten plaatsen, vraag dan eerst of dat kan: ${SITE.phone.display}.`,
    ],
    relatedCategoryIds: ["c02"],
    seoTitle: "Behangadvies & fotobehang op maat",
    seoDescription: `Stalenboeken in onze winkel, hulp bij het aantal rollen en fotobehang op maat. Gratis opmeting ${STREEK}.`,
  },
  {
    slug: "projectinrichting",
    title: "Projectinrichting voor horeca & zorg",
    summary: "Voor een project maken wij een offerte voor gordijnstof, vasttapijt en tapijttegels.",
    image: BEELD.dienstProject,
    waarvoor: ["project"],
    start: "offerte",
    steps: [
      { title: "Gesprek", text: "Zeg om welke ruimtes het gaat en wanneer het klaar moet zijn. Kent u de brandklasse die nodig is, zeg die er dan bij." },
      { title: "Offerte", text: "In de offerte staat de prijs, en waar nodig de termijn. Pas als u akkoord gaat, beginnen we." },
    ],
    body: [
      "Bij de gordijnstoffen vindt u een aparte reeks brandvertragende stoffen.",
    ],
    relatedCategoryIds: ["s-stoffen-brandvrij", "c04"],
    seoTitle: "Projectinrichting: gordijnstof en vasttapijt",
    seoDescription: `Gordijnstof, vasttapijt en tapijttegels voor een project. Zeg ons om welke ruimtes het gaat, dan maken wij een offerte. Bel ${SITE.phone.display}.`,
  },
];

/* ------------------------------------------------------------------ */
/* Inspiratie & advies                                                  */
/* ------------------------------------------------------------------ */

export const ARTICLE_TOPICS = ["Stijl", "Kleur", "Advies", "Onderhoud"] as const;
export type ArticleTopic = (typeof ARTICLE_TOPICS)[number];

export type Article = {
  slug: string;
  title: string;
  topic: ArticleTopic;
  excerpt: string;
  image: ImageRef;
  /** Onder de foto: de stof van een leverancier, zodat ze niet voor eigen werk doorgaat. */
  bijschrift?: string;
  date: string;
  readingMinutes: number;
  sections: { heading: string; paragraphs: string[] }[];
  relatedCategoryId: CategoryId;
};

export const ARTICLES: Article[] = [
  {
    slug: "gordijnstof-kiezen",
    title: "Welke gordijnstof past bij uw ramen?",
    topic: "Advies",
    excerpt: "Welke stof u neemt voor de living en de slaapkamer, waar u op let en waarvan de hoeveelheid stof afhangt.",
    image: BEELD.artGordijnstof,
    date: "2026-09-25",
    readingMinutes: 2,
    sections: [
      {
        heading: "Begin bij wat het gordijn moet doen",
        paragraphs: [
          "In de living wilt u overdag licht en ’s avonds geen inkijk. In een slaapkamer wilt u het donker, ook in de zomer, als het vroeg licht wordt. In een bureau of een kamer op het zuiden hebt u vooral last van de zon. Neem daar een dichtere stof.",
          "Wilt u overdag én ’s avonds geen inkijk, neem dan een glasgordijn (vitrage) met een dicht overgordijn. Het glasgordijn blijft hangen, het overgordijn trekt u ’s avonds dicht.",
        ],
      },
      {
        heading: "Effen, met tekening of met structuur",
        paragraphs: [
          "Hebt u al behang met een motief of een opvallende zetel, dan past een effen stof daar goed bij. Ook effen stoffen verschillen: de ene heeft een grove linnenstructuur, de andere is fijn geweven. Een groot motief past beter bij een breed raam dan bij een smal.",
          "Bij een stof met tekening moeten de banen op elkaar aansluiten. Daar is soms iets meer stof voor nodig.",
        ],
      },
      {
        heading: "Isolerend en verduisterend",
        paragraphs: [
          "Isolerende en verduisterende stoffen zijn dichter geweven of hebben een extra laag aan de achterkant. Ze houden veel licht tegen, en in de winter gaat er minder warmte verloren langs het raam. Ze dempen ook wat geluid, maar ze vervangen geen goede beglazing.",
          "Verduisteren werkt het best wanneer het gordijn ruim over het raam valt, zowel in de breedte als in de hoogte. Langs de zijkanten kan altijd wat licht binnenkomen.",
        ],
      },
      {
        heading: "Hoeveel stof hebt u nodig?",
        paragraphs: [
          "Veel stoffen zijn kamerhoog, meestal 300 cm. Dan hebt u ook bij een breed raam geen naad. De breedte van de stof wordt de hoogte van het gordijn. Hoeveel stof u nodig hebt, hangt af van de breedte van de rail, van de plooi en van het patroon. Geef ons uw maten, dan rekenen wij het uit.",
        ],
      },
      {
        heading: "Bekijk de stof in de winkel",
        paragraphs: [
          "In de winkel in Ninove ziet u hoe een stof valt en hoe dicht ze is. U vindt er stoffen van onder meer ADO, Artelux en Loft79. Komen wij bij u opmeten, dan brengen we waar mogelijk stalen mee.",
        ],
      },
    ],
    relatedCategoryId: "c05",
  },
  {
    slug: "behang-kleine-ruimte",
    title: "Behang kiezen voor een kleine ruimte",
    topic: "Stijl",
    excerpt: "Ook een toilet, een gang of een kleine slaapkamer kunt u behangen. Let op de kleur, de grootte van het motief en de richting van de strepen.",
    image: BEELD.artBehangKlein,
    date: "2026-09-11",
    readingMinutes: 1,
    sections: [
      {
        heading: "Kleur en licht",
        paragraphs: [
          "Lichte kleuren weerkaatsen meer licht. De kamer lijkt daardoor groter. Effen behang met een linnenstructuur ziet er rustig uit. In een klein toilet mag het behang ook donker zijn.",
          "Ligt de kamer op het noorden, neem dan een warme kleur. Koele kleuren zien er daar snel kil uit.",
        ],
      },
      {
        heading: "Een klein of een groot motief",
        paragraphs: [
          "Een klein motief lijkt van ver bijna effen en blijft dus rustig. Een groot motief kan ook, het best op één muur. Een druk, middelgroot patroon op alle muren is in een kleine kamer snel te veel.",
          "Neemt u bloemen, kies dan behang met genoeg effen achtergrond tussen de bloemen.",
        ],
      },
      {
        heading: "Strepen voor hoogte of breedte",
        paragraphs: [
          "Verticale strepen laten een plafond hoger lijken. Dat is handig in een lage kamer of op zolder. Horizontale strepen laten een smalle gang breder lijken. Neem liever fijne strepen. Brede strepen in sterk contrast maken een kleine kamer druk.",
        ],
      },
      {
        heading: "Begin met één muur",
        paragraphs: [
          "Twijfelt u, behang dan eerst één muur: achter het bed, achter de zetel of tegenover de deur. Bij veel behangen vult u de maten in op de productpagina en ziet u hoeveel rollen u nodig hebt. U kunt ook de breedte en de hoogte meebrengen naar de winkel. Dan rekenen wij het uit.",
        ],
      },
    ],
    relatedCategoryId: "c02",
  },
  {
    slug: "tapijtmaat-bepalen",
    title: "Welke maat vloerkleed hebt u nodig?",
    topic: "Advies",
    excerpt: "Hoe groot een vloerkleed moet zijn in de living, onder de eettafel en in de slaapkamer. Met de maten in centimeter.",
    image: BEELD.artTapijtmaat,
    date: "2026-08-28",
    readingMinutes: 2,
    sections: [
      {
        heading: "Begin bij de meubels",
        paragraphs: [
          "Meet eerst de meubels die op of rond het vloerkleed komen te staan. Is het vloerkleed te klein, dan ligt het los in het midden en raakt het geen enkel meubel.",
          "Baken de maat af met afplakband op de vloer en laat dat een paar dagen liggen. Dan ziet u of ze past bij de meubels en of u er vlot langs kunt.",
        ],
      },
      {
        heading: "In de living",
        paragraphs: [
          "Zet de zetel en de fauteuils er volledig op, of enkel met de voorpoten. Dat laatste past vaak beter in een kleinere living. Laat tussen het vloerkleed en de muur 20 tot 40 cm vloer vrij.",
          "Neem het vloerkleed iets breder dan de zetel.",
        ],
      },
      {
        heading: "Onder de eettafel",
        paragraphs: [
          "Onder een eettafel moet u de stoelen achteruit kunnen schuiven zonder dat de achterpoten van het vloerkleed glijden. Reken op 60 à 70 cm extra rondom. Voor een tafel van 90 op 200 cm is dat minstens 210 op 320 cm. Neem dan 240 × 340 cm. Onder een ronde tafel past een rond vloerkleed.",
          "Kies onder een eettafel een vloerkleed met een korte, dichte pool. Stoelen schuiven er vlotter over en kruimels krijgt u er makkelijker uit.",
        ],
      },
      {
        heading: "In de slaapkamer",
        paragraphs: [
          "Leg het vloerkleed voor ongeveer twee derde onder het bed. Dan stapt u aan beide kanten op iets zachts. Laat het aan de zijkanten en aan het voeteinde een goede 50 cm uitsteken. Twee lopers naast het bed kunnen ook, of een kleiner vloerkleed aan het voeteinde.",
        ],
      },
      {
        heading: "Vaste maat of op maat",
        paragraphs: [
          "Vloerkleden van Lalee en Ragolle zijn er onder meer in 160 × 230 en 200 × 290 cm. Ronde vloerkleden zijn er van Ragolle en Louis De Poortere. Past geen vaste maat, dan is er tapijt op maat van Desso en Tarkett. Breng de maten van uw kamer en uw meubels mee naar de winkel, dan zoeken we het samen uit.",
        ],
      },
    ],
    relatedCategoryId: "c03",
  },
  {
    slug: "vasttapijt-kiezen",
    title: "Vasttapijt kiezen: waar let u op?",
    topic: "Advies",
    excerpt: "Het verschil tussen polyamide, wol en sisal, en tussen lussen en velours. Kijk eerst hoeveel er in de kamer gelopen wordt.",
    image: BEELD.artVasttapijt,
    date: "2026-08-14",
    readingMinutes: 1,
    sections: [
      {
        heading: "Waar komt het vasttapijt?",
        paragraphs: [
          "Op een trap, in een gang of in een speelkamer hebt u een sterk vasttapijt nodig. In een slaapkamer mag het zachter zijn. Zeg het ons ook als u huisdieren hebt of als er veel zon op de vloer valt.",
        ],
      },
      {
        heading: "Het materiaal",
        paragraphs: [
          "Polyamide is sterk en veert goed terug. Daardoor blijft het langer goed, ook waar veel gelopen wordt. Polypropyleen is kleurvast en goed bestand tegen vlekken, maar veert iets minder goed terug. Polyester voelt vaak zacht aan en bestaat in heldere kleuren.",
          "Wol veert goed terug en kan vocht uit de lucht opnemen en weer afgeven. Sisal is een stevige plantenvezel die slecht tegen vocht kan. Leg sisal dus liever niet waar u kunt morsen.",
        ],
      },
      {
        heading: "Lussen of velours",
        paragraphs: [
          "Een lussentapijt bestaat uit kleine lusjes garen. Het is stevig, heeft structuur en kan ertegen dat er veel gelopen wordt. Let wel op met huisdieren: nagels kunnen in de lussen haken. Bij velours zijn de lussen opengesneden. Dat voelt zachter en warmer aan, maar u ziet er sneller voetafdrukken in, en lichtere en donkere plekken naargelang het licht. Dat hoort bij velours.",
        ],
      },
      {
        heading: "Kleur, onderhoud en ondergrond",
        paragraphs: [
          "Op een gemêleerd tapijt ziet u vuil minder snel dan op een egale, heel lichte of heel donkere tint. Vraag ook naar de onderhoudsvoorschriften van de fabrikant: niet elk tapijt reageert hetzelfde op water of reinigingsmiddelen.",
          "De ondergrond moet vlak, droog en proper zijn. Hebt u vloerverwarming, kies dan een vasttapijt en een ondertapijt die daarvoor geschikt zijn. Vasttapijt komt meestal van een rol van 4 of 5 m breed. Is de rol breed genoeg, dan hebt u geen naad.",
        ],
      },
      {
        heading: "Vergelijk de stalen in de winkel",
        paragraphs: [
          `Leg velours en lussen eens naast elkaar en voel het verschil. Komt u voor één bepaald staal, bel dan eerst: ${SITE.phone.display}.`,
        ],
      },
    ],
    relatedCategoryId: "c04",
  },
  {
    slug: "stoffen-combineren",
    title: "Stoffen, behang en kleuren combineren",
    topic: "Kleur",
    excerpt: "Hoe u gordijnen, behang en een vloerkleed kiest die bij elkaar en bij uw zetel passen. U begint met één stuk, daarna komen de kleuren en de motieven.",
    image: BEELD.artCombineren,
    date: "2026-07-31",
    readingMinutes: 1,
    sections: [
      {
        heading: "Begin met wat er al staat",
        paragraphs: [
          "Is er een zetel, een vloer of een kast die blijft, begin dan daar. Of kies eerst één stof of behang met een motief. Uit dat motief haalt u twee of drie kleuren voor de rest van de kamer.",
        ],
      },
      {
        heading: "Verdeel de kleuren",
        paragraphs: [
          "Kies één kleur voor de muren en de vloer. Neem een tweede kleur voor de gordijnen, een vloerkleed of de zetel. Een derde kleur houdt u klein, bijvoorbeeld in de kussens of een plaid.",
        ],
      },
      {
        heading: "Structuren en motieven mengen",
        paragraphs: [
          "Houdt u alles in één kleur, neem dan verschillende structuren. Leg bijvoorbeeld een grof wollen tapijt bij fijn geweven gordijnen.",
          "Wilt u twee motieven, neem dan een groot en een klein. Een groot bloemenmotief op de muur gaat goed samen met een fijne streep in de gordijnen en een effen vloerkleed. Twee grote, drukke motieven naast elkaar zijn te veel.",
        ],
      },
      {
        heading: "Kleuren zien er thuis anders uit",
        paragraphs: [
          "Kleuren veranderen met het licht. Een stof die in de winkel warm grijs lijkt, kan er thuis kouder uitzien, zeker in een kamer op het noorden. Kijk ook of de kleur past bij uw vloer en uw houtwerk. Hebt u een staal of een foto van uw zetel, vloer of kasten, breng die dan mee naar de winkel. Komen wij bij u opmeten, dan brengen we waar mogelijk stalen mee.",
        ],
      },
    ],
    relatedCategoryId: "c05",
  },
  {
    slug: "warme-tinten",
    title: "Warme kleuren voor muur, gordijn en vloer",
    topic: "Kleur",
    excerpt: "Terracotta, oker, zand en olijfgroen zijn warme kleuren. Begin bij de muren en de vloer, kies daarna de gordijnen.",
    image: BEELD.artWarmeTinten,
    date: "2026-07-17",
    readingMinutes: 1,
    sections: [
      {
        heading: "Wat zijn warme kleuren?",
        paragraphs: [
          "In een warme kleur zit rood, oranje of geel. Voorbeelden zijn terracotta, roest, oker, karamel en zand. Ook olijfgroen, mosgroen en gebroken wit met een gele of roze schijn horen erbij.",
        ],
      },
      {
        heading: "Eerst de muren en de vloer",
        paragraphs: [
          "Neem voor de muren gebroken wit of zand in plaats van helder wit. Effen behang in een warme kleur kan ook. Op de vloer past een wollen vasttapijt of een vloerkleed in beige of bruin.",
        ],
      },
      {
        heading: "Daarna de gordijnen",
        paragraphs: [
          "Neemt u een dunne stof, kies dan zand of karamel. Een dichte stof mag donkerder zijn, in roest of flessengroen. Met een isolerende stof verliest u in de winter minder warmte langs het raam.",
          "Wilt u eerst proberen, begin dan met kussens of een vloerkleed. Die wisselt u makkelijker dan het behang of de vloer.",
        ],
      },
      {
        heading: "Niet alles in warme kleuren",
        paragraphs: [
          "Zet een lichte muur naast een donker gordijn, of leg een effen vloerkleed onder een zetel met motief.",
          "In een kamer op het zuiden worden warme kleuren snel fel. Neem daar een zachtere tint. In een kamer op het noorden passen ze goed.",
        ],
      },
      {
        heading: "Leg de kleuren naast elkaar",
        paragraphs: [
          "In de winkel in Ninove legt u gordijnstof, behang en vasttapijt naast elkaar. Breng een foto van uw kamer mee.",
        ],
      },
    ],
    relatedCategoryId: "c02",
  },
  {
    slug: "fotobehang-panoramisch",
    title: "Fotobehang en panoramisch behang kiezen",
    topic: "Stijl",
    excerpt: "Fotobehang is één groot beeld zonder herhaling, in een vaste maat of op maat van uw muur. Hier leest u welke muur u kiest en hoe u ze opmeet.",
    image: BEELD.artFotobehang,
    date: "2026-07-03",
    readingMinutes: 1,
    sections: [
      {
        heading: "Wat is het verschil?",
        paragraphs: [
          "Behang op rol herhaalt zijn motief over de hele muur. Fotobehang en panoramisch behang zijn één groot beeld, zonder herhaling. Panoramisch behang bestaat meestal uit genummerde banen die samen dat beeld vormen. Fotobehang is er in een vaste maat of op maat van uw muur.",
          "Fotobehang in een vaste maat is van ESTAhome en Origin Wallcoverings. Dat bestelt u online. Fotobehang op maat is van Boråstapeter. Daarvoor vraagt u een offerte aan.",
        ],
      },
      {
        heading: "Welke muur kiest u?",
        paragraphs: [
          "Neem de muur achter het bed, de zetel of de eettafel, of de muur die u ziet als u binnenkomt. Deuren, ramen en stopcontacten breken het beeld. Kies dus liefst een muur waar er weinig van zijn.",
          "Het kan ook in een inkom, een trapzaal of een toilet.",
        ],
      },
      {
        heading: "Het beeld kiezen",
        paragraphs: [
          "Een landschap of een beeld met perspectief, zoals een bos of een zicht in de verte, laat een kleine kamer dieper lijken.",
          "Neem één kleur uit het beeld over in de gordijnen, een kussen of het vloerkleed. Houd de andere muren effen.",
        ],
      },
      {
        heading: "De muur opmeten",
        paragraphs: [
          "Meet de breedte en de hoogte van de muur op verschillende plaatsen. Muren en plafonds zijn zelden kaarsrecht. Tel aan de randen de extra centimeters bij die de fabrikant vraagt. Die hebt u nodig om bij te snijden. Kijk ook vooraf welk deel van het beeld u zeker wilt zien, zodat het niet achter een kast of een bed verdwijnt.",
          "Kijk het beeld en de maten na voor u akkoord gaat. Fotobehang in een vaste maat mag u binnen 14 dagen terugsturen. Is het op de maat van uw muur gemaakt, dan nemen wij het enkel terug als het onbeschadigd is en wij het nog kunnen verkopen.",
        ],
      },
      {
        heading: "Breng een foto en uw maten mee",
        paragraphs: [
          "In de winkel bekijken we dan samen welk beeld op uw muur past.",
        ],
      },
    ],
    relatedCategoryId: "c02",
  },
  {
    slug: "tapijt-onderhouden",
    title: "Zo onderhoudt u vasttapijt en vloerkleden",
    topic: "Onderhoud",
    excerpt: "Hoe vaak u stofzuigt, wat u doet met een vlek en waarom een nieuw wollen tapijt pluist. Voor vasttapijt en voor losse vloerkleden.",
    image: BEELD.artTapijtOnderhoud,
    date: "2026-06-19",
    readingMinutes: 2,
    sections: [
      {
        heading: "Regelmatig stofzuigen",
        paragraphs: [
          "Zand en vuil zakken tussen de vezels en schuren daar bij elke stap. Stofzuig waar veel gelopen wordt een paar keer per week, en in de andere kamers één keer. Zuig in verschillende richtingen, zodat u ook het vuil tussen de vezels meeneemt.",
          "Neem voor een lussentapijt of een wollen tapijt liever een zuigmond zonder draaiende borstel, of zet de borstel hoger. Een draaiende borstel kan lussen doen uitrafelen of vezels doen pluizen.",
        ],
      },
      {
        heading: "Vlekken meteen deppen",
        paragraphs: [
          "Schep vaste resten eerst voorzichtig weg. Dep vocht meteen op met een droge, witte doek of keukenpapier. Werk van de buitenkant naar het midden, zodat de vlek niet groter wordt. Wrijf niet, want dan duwt u de vlek dieper en beschadigt u de vezels.",
          "Gebruik daarna enkel een reinigingsmiddel dat geschikt is voor uw tapijt, en test het eerst op een onopvallende plaats. Volg altijd het onderhoudsvoorschrift van de fabrikant: wol, sisal en synthetische vezels reageren elk anders op water en reinigingsmiddelen. Sisal verdraagt bijvoorbeeld weinig vocht.",
        ],
      },
      {
        heading: "Pluizen, schaduwen en drukplekken",
        paragraphs: [
          "Een nieuw wollen tapijt kan de eerste maanden wat pluizen. Dat zijn losse vezeltjes van de productie. Als u regelmatig stofzuigt, wordt het vanzelf minder. Bij velours ziet u soms lichtere en donkere zones, afhankelijk van de richting waarin de pool ligt. Dat hoort bij velours. Drukplekken van meubels kunt u vaak verminderen door de pool voorzichtig op te borstelen.",
        ],
      },
      {
        heading: "Vloerkleden draaien en beschermen",
        paragraphs: [
          "Draai een vloerkleed een of twee keer per jaar een halve slag. Dan slijt het gelijkmatiger en krijgt niet altijd dezelfde kant de zon. Een antislipmat eronder houdt het op zijn plaats en beschermt de vloer. Sommige vloerkleden mogen in de wasmachine. Dat staat bij het product, onder \"Wassen\".",
          "Leg een goede antivuilmat aan de voordeur. Die houdt een groot deel van het zand en het vuil tegen.",
        ],
      },
      {
        heading: "Grondig laten reinigen",
        paragraphs: [
          "Laat uw vasttapijt of vloerkleed af en toe grondig reinigen door een tapijtreiniger. Hoe vaak, hangt af van het gebruik. Vraag vooraf welke methode geschikt is voor uw materiaal.",
        ],
      },
    ],
    relatedCategoryId: "c04",
  },
  {
    slug: "gordijnen-onderhouden",
    title: "Gordijnen wassen en onderhouden",
    topic: "Onderhoud",
    excerpt: "De meeste van onze gordijnstoffen mogen op 30 °C gewassen worden, maar kijk altijd eerst op het label. Ook over drogen, ophangen en krimpen.",
    image: BEELD.artGordijnenOnderhoud,
    date: "2026-06-05",
    readingMinutes: 2,
    sections: [
      {
        heading: "Eerst het onderhoudslabel",
        paragraphs: [
          `Sommige stoffen mogen in de wasmachine, andere moeten naar de droogkuis. Kijk daarom altijd eerst naar het onderhoudslabel of het wasvoorschrift van de stof, en volg dat nauwkeurig. Bij de meeste stoffen in de webshop staat het wasvoorschrift bij het product. Vindt u het niet, bel ons dan: ${SITE.phone.display}.`,
        ],
      },
      {
        heading: "Regelmatig ontstoffen",
        paragraphs: [
          "Zuig uw gordijnen om de paar weken voorzichtig af met de zachte borstel van uw stofzuiger. Doe dat op een lage zuigkracht, van boven naar beneden. Schud ze af en toe even uit en verlucht de kamer regelmatig. Zo hoeft u ze minder vaak te wassen.",
        ],
      },
      {
        heading: "In de wasmachine",
        paragraphs: [
          "Mag uw gordijn in de wasmachine, kies dan het programma en de temperatuur die op het label staan. Meestal is dat fijnwas op 30 °C. Gebruik een mild wasmiddel zonder bleekmiddel en was niet te veel stof tegelijk, zodat de gordijnen vrij kunnen bewegen. Centrifugeer op een laag toerental om kreuken te beperken.",
          "Houd er rekening mee dat sommige stoffen, zoals linnen en katoen, bij het wassen licht kunnen krimpen. Twijfelt u, breng de gordijnen dan naar de droogkuis.",
        ],
      },
      {
        heading: "Drogen en ophangen",
        paragraphs: [
          "Stop gordijnen niet in de droogkast, tenzij op het label staat dat het mag. Hang ze licht vochtig terug op: door hun eigen gewicht trekken veel stoffen vanzelf recht. Moet u toch strijken, doe dat dan op de temperatuur die op het label staat, liefst langs de achterkant van de stof.",
          `Geef de gordijnen na het ophangen een paar dagen de tijd voor u de lengte beoordeelt: sommige stoffen moeten zich nog zetten. Hangt een gordijn na het wassen korter of langer dan voordien, bel ons dan: ${SITE.phone.display}.`,
        ],
      },
      {
        heading: "Bescherming tegen de zon",
        paragraphs: [
          "Door de zon kunnen stoffen aan de raamkant op den duur verkleuren of verzwakken, zeker op het zuiden. Een voering of een glasgordijn beschermt ze.",
        ],
      },
    ],
    relatedCategoryId: "c05",
  },
  {
    slug: "van-stof-tot-plaatsing",
    title: "Gordijnen op maat, van stof tot plaatsing",
    topic: "Advies",
    excerpt: "Wat u meebrengt naar de winkel, wat er in de offerte staat en wanneer het werk begint.",
    image: BEELD.artAtelier,
    bijschrift: "Stof: Sunset Dimout FR van ADO",
    date: "2026-05-15",
    readingMinutes: 1,
    sections: [
      {
        heading: "De stof kiezen",
        paragraphs: [
          "Breng een foto van uw ramen mee naar de winkel. Zeg voor welke kamer het is, en of u last hebt van inkijk of van de zon. Dan weten wij wat we u moeten tonen. We hebben stoffen van onder meer ADO, Artelux en Loft79.",
          "Veel stoffen zijn kamerhoog, meestal 300 cm. Dan hebt u ook bij een breed raam geen naad.",
        ],
      },
      {
        heading: "Opmeten",
        paragraphs: [
          `Wij komen gratis opmeten ${STREEK}. ${VERDER} De opmeting verplicht u tot niets.`,
          "Bekijk vooraf hoe lang u het gordijn wilt: net boven de vloer, tot op de vloer of iets langer. Zeg dat bij de opmeting.",
        ],
      },
      {
        heading: "Offerte, atelier en plaatsing",
        paragraphs: [
          "Daarna krijgt u een offerte met de prijs, de mogelijkheden voor plaatsing en waar nodig de termijn. Pas als u akkoord gaat, beginnen we.",
          "Uw gordijnen brengen we op maat in ons eigen atelier. Vakmannen hangen ze bij u op.",
        ],
      },
    ],
    relatedCategoryId: "c05",
  },
];

/* ------------------------------------------------------------------ */
/* Veelgestelde vragen (contactpagina + infopagina)                     */
/* ------------------------------------------------------------------ */

export type Vraag = { q: string; a: string; /** Deze woorden in het antwoord zijn een link. */ tekstlink?: { tekst: string; href: string } };
/** Staat in de FAQ en bij "Vaak gevraagd" op de winkelpagina. */
const TERUGSTUREN = `Ja. ${BEDENKTIJD} Voor maatwerk en voor een stuk dat wij van de rol snijden, geldt die wettelijke bedenktijd niet. ${TERUG_OP_MAAT}`;

export const FAQ: Vraag[] = [
  {
    q: "Is de opmeting aan huis echt gratis?",
    a: `Ja. Wij komen gratis opmeten ${STREEK}. Dat kan voor gordijnen, raamdecoratie, behang, vloeren en tapijt. ${VERDER} De opmeting verplicht u tot niets.`,
  },
  {
    q: "Verkoopt u raamdecoratie ook online?",
    a: `Nee. Rolgordijnen, plissés, jaloezieën en vouwgordijnen bekijkt u in de winkel. Wij komen ook gratis opmeten ${STREEK}. Daarna krijgt u een offerte met de prijs.`,
  },
  {
    q: "Waarom staat er bij sommige producten ‘prijs op aanvraag’?",
    a: `Voor die producten maken wij een offerte. Het gaat onder meer om tapijttegels, fotobehang op maat en veel gordijnstoffen. Klik bij het product op ‘Offerte aanvragen’. ${ZELFDE_DAG} Vinyl bestelt u online, net als het meeste behang en de meeste vasttapijten en vloerkleden.`,
  },
  {
    q: "Kan ik stoffen en stalen in de winkel bekijken?",
    a: `Ja. ${STAAL_BELLEN} Waar mogelijk brengen wij stalen mee bij de opmeting. Opsturen doen wij niet.`,
  },
  {
    q: "Hoe lang duurt het voor mijn gordijnen op maat klaar zijn?",
    a: "Dat hangt af van de stof en van het aantal ramen. Waar nodig staat de termijn in uw offerte. Moeten ze tegen een bepaalde datum hangen, zeg het dan bij de opmeting.",
  },
  {
    q: "Zorgt Brunic ook voor de plaatsing?",
    a: "Ja, gordijnen, raamdecoratie en vasttapijt laten wij plaatsen door vakmannen. De prijs en de mogelijkheden staan in uw offerte. Wilt u vasttapijt laten leggen, vraag dan een opmeting voor u online bestelt. Voor andere producten vraagt u het ons best.",
  },
  {
    q: "Hoe snel wordt mijn onlinebestelling geleverd?",
    a: `${LEVERTIJD_ZIN} Dan laten wij u iets weten.`,
  },
  {
    q: "Kan ik mijn bestelling afhalen in de winkel?",
    a: `${AFHALEN} In de kassa kunt u het niet kiezen.`,
  },
  {
    q: "Kan ik iets terugsturen?",
    a: TERUGSTUREN,
  },
  {
    q: "Hoe onderhoud ik mijn gordijnen of tapijt?",
    a: "Bij gordijnen volgt u het wasvoorschrift van de stof, bij tapijt het onderhoudsvoorschrift van de fabrikant. Stofzuig tapijt geregeld. Dep een vlek meteen met een droge, witte doek en wrijf niet. Meer leest u in onze artikels over gordijnen en tapijt, bij Inspiratie & advies.",
  },
  {
    q: "Hoe gebruik ik de verlanglijst?",
    a: "Tik op het hartje bij een product. De lijst kunt u afdrukken en meebrengen naar de winkel, doorsturen met een link of meesturen met een offerteaanvraag. Ze wordt bewaard op dit toestel. Wilt u ze ook op een ander toestel, stuur uzelf dan de link.",
  },
  {
    q: "Kan ik een offerte vragen voor mijn zaak of bedrijf?",
    a: `Ja. Vraag ze aan op de pagina Projectinrichting, of bel ons op ${SITE.phone.display}. Zeg erbij om welke ruimtes het gaat en wanneer het klaar moet zijn.`,
    tekstlink: { tekst: "Projectinrichting", href: "/op-maat-en-plaatsing/projectinrichting" },
  },
  {
    q: "Moet ik een afspraak maken om naar de winkel te komen?",
    a: "Nee, kom gewoon langs tijdens de openingsuren. Voor een groter project belt u best eerst, dan maken wij tijd voor u.",
  },
  {
    q: "Wanneer bent u open en hoe bereik ik u?",
    a: `Van maandag tot zaterdag, van 9 tot 18 uur. Op zon- en feestdagen zijn wij gesloten. U vindt ons aan de ${SITE.address.street} in ${SITE.address.city}. Bellen kan op ${SITE.phone.display}, mailen naar ${SITE.email}.`,
  },
];

/**
 * "Vaak gevraagd" op de winkelpagina: kort, met een link naar het volledige antwoord. De vraag over
 * de leverkost staat er los bij, want die bedragen komen uit de tarieven (lib/inhoud/verzending.ts).
 */
export const VAAK_GEVRAAGD: { q: string; a: string; link?: { info: string; label: string } }[] = [
  { q: "Kan ik iets terugsturen?", a: TERUGSTUREN, link: { info: "retourneren", label: "Zo stuurt u iets terug" } },
  { q: "Kan ik in de winkel afhalen?", a: AFHALEN },
  { q: "Hoe lang duurt een levering?", a: LEVERTIJD_ZIN, link: { info: "levering", label: "Alles over levering" } },
  { q: "Komt u ook in mijn gemeente?", a: `Wij komen gratis opmeten ${STREEK}. ${VERDER}` },
];

/* ------------------------------------------------------------------ */
/* Infopagina's (footerlinks)                                           */
/* ------------------------------------------------------------------ */

export type InfoPage = {
  slug: string;
  title: string;
  intro: string;
  sections: { heading?: string; paragraphs: string[]; link?: Vraag["tekstlink"] }[];
  /** Titel en omschrijving voor zoekmachines; zonder omschrijving geldt de intro. */
  seoTitle?: string;
  seoDescription?: string;
  /** ISO-datum van de laatste wijziging (juridische pagina's). */
  updated?: string;
};

const JURIDISCH_BIJGEWERKT = "2026-12-28";

/**
 * Metingen met toestemming (SHOPIFY_ANALYTICS) en de winkelmand bij Shopify
 * (NEXT_PUBLIC_SHOPIFY_WINKELMAND), zie docs/analytics-en-cookies.md. De cookiepagina en de
 * privacyverklaring volgen die schakelaars: de tekst zegt altijd wat de site op dat moment doet.
 * Cookienamen, doelen en looptijden: gemeten in de browser op 16/11/2026 en naast Shopify's
 * eigen cookielijst gelegd (shopify.com/legal/cookies, bijgewerkt 4/11/2026).
 */
const METEN = process.env.SHOPIFY_ANALYTICS === "1" || process.env.SHOPIFY_ANALYTICS === "test";
const MAND_BIJ_SHOPIFY = process.env.NEXT_PUBLIC_SHOPIFY_WINKELMAND === "1";
const COOKIES_BIJGEWERKT = METEN || MAND_BIJ_SHOPIFY ? "2026-12-29" : JURIDISCH_BIJGEWERKT;

/** Cookiepagina zolang er niets gemeten wordt en de winkelmand lokaal blijft. */
const COOKIES_ZONDER_METINGEN: InfoPage["sections"] = [
  {
    heading: "Wat zijn cookies en lokale opslag?",
    paragraphs: [
      "Cookies zijn kleine tekstbestanden die een website in uw browser plaatst. Lokale opslag werkt gelijkaardig: de website bewaart gegevens in uw browser, zodat ze er bij een volgend bezoek nog zijn. Beide technieken kunnen dienen om een website te laten werken, maar ook om surfgedrag te volgen. Wij gebruiken ze enkel voor het eerste.",
    ],
  },
  {
    heading: "Wat wij bewaren",
    paragraphs: [
      "Deze website bewaart enkel functionele gegevens in de lokale opslag van uw browser:",
      "• uw winkelmand;",
      "• uw verlanglijst, zodat u die later kunt bekijken of afdrukken;",
      "• de producten die u recent bekeken hebt.",
      "Deze gegevens blijven op uw toestel, worden niet naar ons verstuurd en worden niet gebruikt om u te volgen of te profileren. Omdat ze strikt noodzakelijk zijn voor functies die u zelf gebruikt, vragen wij hiervoor geen toestemming.",
    ],
  },
  {
    heading: "Geen statistieken, geen advertenties",
    paragraphs: [
      "Wij plaatsen geen statistische cookies of marketingcookies en werken niet met advertentienetwerken. Willen wij later statistieken bijhouden of marketingcookies gebruiken, dan vragen wij eerst uw toestemming via een duidelijke keuze op deze website, en passen wij deze pagina aan.",
    ],
  },
  {
    heading: "Gegevens wissen",
    paragraphs: [
      "U kunt de opgeslagen gegevens op elk moment wissen via de instellingen van uw browser, bij de websitegegevens of de browsegeschiedenis. Uw winkelmand, verlanglijst en recent bekeken producten zijn daarna leeg.",
    ],
  },
  {
    heading: "Externe websites",
    paragraphs: [
      "Klikt u door naar een externe website, zoals Google Maps, Facebook of Instagram, dan gelden de cookieregels van die website. Daar hebben wij geen invloed op.",
    ],
  },
];

/** Cookiepagina met de Shopify-winkelmand en/of metingen met toestemming. Ontwerp: na te lezen door Brunic. */
const COOKIES_MET_SHOPIFY: InfoPage["sections"] = [
  {
    heading: "Wat zijn cookies en lokale opslag?",
    paragraphs: [
      "Cookies zijn kleine tekstbestanden die een website in uw browser plaatst. Lokale opslag werkt gelijkaardig: de website bewaart gegevens in uw browser, zodat ze er bij een volgend bezoek nog zijn. Beide technieken kunnen dienen om een website te laten werken, maar ook om te meten hoe ze gebruikt wordt.",
    ],
  },
  {
    heading: "Wie plaatst ze?",
    paragraphs: [
      `Deze website is van ${SITE.legalName}, ${SITE.address.street}, ${SITE.address.postalCode} ${SITE.address.city} (${SITE.email}). Onze webshop draait op het platform van Shopify. De cookies hieronder worden geplaatst op het domein van deze website; Shopify verwerkt de gegevens in onze opdracht.`,
    ],
  },
  {
    heading: "Noodzakelijke cookies en opslag",
    paragraphs: [
      "Deze zijn nodig om de webshop te laten werken. Wij vragen er geen toestemming voor.",
      ...(METEN
        ? [
            "• _shopify_essential (cookie, 1 jaar): houdt uw sessie en de overgang naar de kassa bij en beveiligt de webshop tegen misbruik.",
            "• _shopify_cmp (cookie, 1 jaar): onthoudt uw cookiekeuze.",
          ]
        : []),
      ...(MAND_BIJ_SHOPIFY ? ["• cart (cookie, 14 dagen): verwijst naar uw winkelmand, zodat ze er bij uw volgende bezoek nog is en u ze kunt afrekenen."] : ["• Uw winkelmand (lokale opslag)."]),
      "• Uw verlanglijst en de producten die u recent bekeken hebt (lokale opslag). Deze gegevens blijven op uw toestel en worden niet naar ons verstuurd.",
    ],
  },
  ...(METEN
    ? [
        {
          heading: "Statistieken, enkel met uw toestemming",
          paragraphs: [
            "Geeft u toestemming, dan meten wij hoe onze webshop gebruikt wordt: welke pagina’s, categorieën en producten bekeken worden, waarnaar gezocht wordt, wat in een winkelmand komt en of een bezoek tot een bestelling leidt. Daarbij horen technische gegevens zoals het type browser, de pagina waarvan u kwam en uw IP-adres. Wij kunnen ook uw klikken, scrollen en muisbewegingen opnemen en later als een opname van uw bezoek bekijken, en foutmeldingen van de site registreren. Wat u in invulvelden typt, wordt in die opnames afgeschermd. Wij gebruiken dit alles enkel om onze webshop te verbeteren.",
            "• _shopify_analytics (cookie, 1 jaar): herkent uw browser en uw bezoek, zodat bezoeken correct geteld worden.",
            ...(MAND_BIJ_SHOPIFY ? ["• cartLastUpdatedAt (lokale opslag): voorkomt dat een wijziging van uw winkelmand twee keer geteld wordt."] : []),
            "• ph_…_posthog en namen die daarmee beginnen (cookies en lokale opslag, 1 jaar): herkennen uw browser en uw bezoek voor PostHog.",
            "• __ph_opt_in_out_… (lokale opslag): onthoudt of PostHog mag meten.",
            "• ph_…_window_id en ph_…_primary_window_exists (sessieopslag, tot u het tabblad sluit): houden de opname van uw bezoek samen.",
            "De metingen gaan naar Shopify (Shopify Analytics) en PostHog (op servers in de Europese Unie), die ze in onze opdracht verwerken. Wij delen ze niet met advertentienetwerken. Over de verwerking van gegevens buiten de Europese Economische Ruimte leest u meer in onze privacyverklaring.",
            "Zonder uw toestemming plaatsen wij deze cookies niet en meten wij uw bezoek niet. Trekt u uw toestemming in, dan stopt de meting en worden de cookies verwijderd.",
          ],
        },
        {
          heading: "Uw keuze aanpassen of intrekken",
          paragraphs: [
            "Bij uw eerste bezoek vragen wij uw keuze. Aanvaarden en weigeren zijn even eenvoudig, en weigeren heeft geen gevolgen voor het gebruik van de webshop. U kunt uw keuze op elk moment bekijken, aanpassen of intrekken via de link ‘Cookievoorkeuren’ onderaan elke pagina.",
            "Uw keuze geldt 6 maanden. Daarna, of wanneer dit cookiebeleid wijzigt, vragen wij ze opnieuw.",
          ],
        },
        {
          heading: "Geen advertentiecookies",
          paragraphs: ["Wij plaatsen geen marketingcookies en werken niet met advertentienetwerken. Verandert dat, dan passen wij deze pagina aan en vragen wij eerst opnieuw uw toestemming."],
        },
      ]
    : [
        {
          heading: "Geen statistieken, geen advertenties",
          paragraphs: [
            "Wij plaatsen geen statistische cookies of marketingcookies en werken niet met advertentienetwerken. Willen wij later statistieken bijhouden of marketingcookies gebruiken, dan vragen wij eerst uw toestemming via een duidelijke keuze op deze website, en passen wij deze pagina aan.",
          ],
        },
      ]),
  {
    heading: "In de kassa",
    paragraphs: [
      `U rondt uw bestelling af in de beveiligde kassa van Shopify. Daar plaatst Shopify de cookies die nodig zijn om uw bestelling en betaling af te handelen.${METEN ? " Uw cookiekeuze wordt aan de kassa doorgegeven: statistische cookies komen er enkel als u die toestond." : ""}`,
    ],
  },
  {
    heading: "Gegevens wissen",
    paragraphs: [
      "U kunt cookies en opgeslagen gegevens op elk moment wissen via de instellingen van uw browser, bij de websitegegevens of de browsegeschiedenis. Uw winkelmand, verlanglijst en recent bekeken producten zijn daarna leeg, en wij vragen uw cookiekeuze opnieuw.",
    ],
  },
  {
    heading: "Uw rechten",
    paragraphs: [
      `Meer over hoe wij met uw gegevens omgaan en over uw rechten (inzage, verbetering, wissen, bezwaar) leest u in onze privacyverklaring. Voor vragen mailt u naar ${SITE.email}. U hebt ook het recht om klacht in te dienen bij de Gegevensbeschermingsautoriteit, Drukpersstraat 35, 1000 Brussel (www.gegevensbeschermingsautoriteit.be).`,
      `Dit is versie ${BELEID_VERSIE} van ons cookiebeleid.`,
    ],
  },
  {
    heading: "Externe websites",
    paragraphs: [
      "Klikt u door naar een externe website, zoals Google Maps, Facebook of Instagram, dan gelden de cookieregels van die website. Daar hebben wij geen invloed op.",
    ],
  },
];

// Juridische teksten = ontwerp; te valideren door Brunic vóór livegang.
export const INFO_PAGES: InfoPage[] = [
  {
    slug: "over-ons",
    title: "Over Brunic",
    seoTitle: "Over ons: familiebedrijf sinds 1982",
    seoDescription: "Brunic is sinds 1982 een familiebedrijf in Ninove. Wij verkopen gordijnen, raamdecoratie, behang, vinyl, vasttapijt en vloerkleden.",
    intro: "Brunic is sinds 1982 een familiebedrijf in Ninove. Wij verkopen gordijnen, raamdecoratie, behang, vinyl, vasttapijt en vloerkleden.",
    sections: [
      {
        heading: "In de winkel of online",
        paragraphs: [
          `De winkel is aan de ${SITE.address.street} in ${SITE.address.city}. Wij zijn open van maandag tot zaterdag, van 9 tot 18 uur. Op zon- en feestdagen zijn wij gesloten.`,
          STAAL_BELLEN,
          "Vinyl kunt u ook online bestellen, net als het meeste behang en de meeste vasttapijten en vloerkleden.",
        ],
      },
      {
        heading: "Gordijnen en raamdecoratie op maat",
        paragraphs: [
          "Uw gordijnen brengen we op maat in ons eigen atelier. Rolgordijnen, plissés, jaloezieën en vouwgordijnen zijn niet online te koop. Die kiest u in de winkel.",
          "Vakmannen hangen uw gordijnen op en plaatsen uw raamdecoratie.",
        ],
      },
      {
        heading: "Opmeten bij u thuis",
        paragraphs: [
          `Wij komen gratis opmeten ${STREEK}. Dat kan ook voor vloeren en behang. ${VERDER}`,
        ],
      },
      {
        paragraphs: [
          "Sinds 1992 is Brunic een nv.",
        ],
      },
    ],
  },
  {
    slug: "levering",
    title: "Levering en afhalen",
    // Enkel voor zoekmachines (metadata); de bedragen, de termijn en het afhalen staan bovenaan de
    // pagina zelf (components/content/levering.tsx), met de tarieven uit lib/inhoud/verzending.ts.
    intro: "Wat kost de levering in België en hoe lang duurt ze? Wilt u afhalen, bel ons dan voor u bestelt.",
    sections: [
      {
        heading: "Gordijnen, raamdecoratie en vasttapijt laten plaatsen",
        paragraphs: [
          "Vraagt u een offerte met plaatsing, dan leveren en plaatsen vakmannen uw gordijnen, raamdecoratie of vasttapijt bij u thuis. In de offerte staat wat de levering en de plaatsing kosten, en waar nodig de termijn.",
        ],
      },
      {
        heading: "Wettelijke termijn",
        paragraphs: [
          "Tenzij anders afgesproken, leveren wij uiterlijk 30 dagen na het sluiten van de overeenkomst, zoals de wet voorschrijft. Lukt dat onverwacht niet, dan brengen wij u zo snel mogelijk op de hoogte.",
        ],
      },
      {
        heading: "Als uw bestelling aankomt",
        paragraphs: [
          `Kijk ze meteen na. Is er iets beschadigd, ontbreekt er iets of kreeg u het verkeerde product, bel dan ${SITE.phone.display}. U kunt ook een foto mailen naar ${SITE.email}.`,
        ],
      },
    ],
  },
  {
    slug: "retourneren",
    title: "Retourneren",
    seoTitle: "Retourneren en terugbetaling",
    seoDescription: "Zo stuurt u iets terug dat u online kocht. U leest hier ook wanneer u uw geld terugkrijgt.",
    intro: "Zo stuurt u iets terug dat u online kocht. U leest hier ook wanneer u uw geld terugkrijgt.",
    updated: JURIDISCH_BIJGEWERKT,
    sections: [
      {
        heading: "Online gekocht: 14 dagen bedenktijd",
        paragraphs: [
          "Kocht u als consument een product via onze webshop, of sloot u een overeenkomst buiten onze winkel, bijvoorbeeld bij u thuis, dan hebt u in principe het recht om de overeenkomst binnen 14 kalenderdagen te herroepen, zonder opgave van redenen. Bij goederen begint die termijn de dag nadat u, of iemand die u aanwees, het product ontvangen hebt. Alle voorwaarden en het modelformulier vindt u op de pagina Herroepingsrecht.",
          "Dat geldt voor alles wat wij in een vaste maat of per rol, per doos of per stuk verkopen: vloerkleden, behang, fotobehang in een vaste maat en vinyl in dozen. Voor maatwerk en gesneden stukken geldt een andere regel. Die staat verder op deze pagina.",
        ],
      },
      {
        heading: "Zo stuurt u een artikel terug",
        paragraphs: [
          `Laat ons binnen de termijn van 14 dagen weten dat u de overeenkomst herroept, per e-mail naar ${SITE.email} of per brief aan ${SITE.legalName}, ${ADRES}. U kunt daarvoor het modelformulier gebruiken, maar dat is niet verplicht. Vermeld uw naam, uw bestelnummer en om welke artikelen het gaat.`,
          `Bezorg ons het artikel daarna binnen 14 dagen terug. Wij spreken met u af hoe dat het best gebeurt: u brengt het binnen in onze winkel aan de ${SITE.address.street} in ${SITE.address.city}, of u stuurt het naar dat adres. De rechtstreekse kosten van het terugzenden zijn voor uw rekening, tenzij wij iets anders met u afspreken.`,
          "Stuur het artikel onbeschadigd terug, met alle toebehoren en indien mogelijk in de originele verpakking. U mag een product bekijken zoals u dat in een winkel zou doen. Is het beschadigd omdat u er meer mee deed dan nodig om de aard, de kenmerken en de werking vast te stellen, dan kunnen wij de waardevermindering aanrekenen. Een rol behang die al aangesneden of met lijm ingestreken is, kan bijvoorbeeld niet meer als nieuw verkocht worden.",
        ],
      },
      {
        heading: "Terugbetaling",
        paragraphs: [
          "Wij betalen alle bedragen die u betaald hebt, inclusief de kosten van de standaardlevering, terug binnen 14 dagen nadat wij uw herroeping ontvingen. Koos u voor een duurdere leveringswijze dan de standaardlevering, dan betalen wij enkel de kosten van de standaardlevering terug. Wij mogen wachten met terugbetalen tot wij het artikel terug hebben of tot u aantoont dat u het hebt teruggestuurd. Wij betalen terug met hetzelfde betaalmiddel dat u gebruikte, tenzij we samen iets anders afspreken; dat kost u niets.",
        ],
      },
      {
        heading: "Maatwerk en gesneden stukken",
        paragraphs: [
          "Het herroepingsrecht geldt niet voor producten die volgens uw specificaties worden gemaakt of die duidelijk voor u gepersonaliseerd zijn (artikel VI.53, 3° van het Wetboek van economisch recht). Bij Brunic gaat het om gordijnen, raamdecoratie, fotobehang en tapijten op maat, en om stof, passement, vinyl en vasttapijt die wij voor u van de rol snijden.",
          `${TERUG_OP_MAAT} Wij kijken het na en zeggen u of het terug kan. Gordijnen of raamdecoratie op de maat van uw raam kunnen wij meestal niet meer verkopen. Kijk de maten dus goed na voor u akkoord gaat.`,
        ],
      },
      {
        heading: "Aankopen in de winkel",
        paragraphs: [
          "Voor aankopen in onze winkel geldt geen wettelijk herroepingsrecht. Wilt u toch een standaardartikel ruilen of terugbrengen, vraag het ons dan; wij bekijken graag wat mogelijk is.",
        ],
      },
      {
        heading: "Een defect of een verkeerde levering",
        paragraphs: [
          "Is een product beschadigd, defect of niet wat u bestelde, dan valt dat niet onder de herroeping maar onder de wettelijke garantie van twee jaar, die ook voor maatwerk geldt. Meld het ons zo snel mogelijk, en in elk geval binnen twee maanden nadat u het probleem vaststelde, bij voorkeur met een foto. Wij zoeken dan samen met u naar een oplossing.",
        ],
      },
    ],
  },
  {
    slug: "veelgestelde-vragen",
    title: "Veelgestelde vragen",
    seoTitle: "Veelgestelde vragen",
    seoDescription: "Over de opmeting, levering, terugsturen en de winkel. Staat uw vraag er niet bij, bel of mail ons dan.",
    intro: "Hier vindt u antwoorden over de opmeting, de levering, terugsturen en de winkel. Staat uw vraag er niet bij, bel of mail ons dan.",
    sections: FAQ.map((f) => ({ heading: f.q, paragraphs: [f.a], link: f.tekstlink })),
  },
  {
    slug: "betaalmethoden",
    title: "Betaalmethoden",
    seoTitle: "Betalen met Bancontact, kaart of Klarna",
    seoDescription: "Online betaalt u met Bancontact, creditcard of Klarna, in de beveiligde kassa bij Shopify.",
    intro: "",
    sections: [
      {
        heading: "Online bestellen",
        paragraphs: [
          `${BETALEN} Uw volledige kaart- of bankgegevens komen niet bij ons terecht.`,
        ],
      },
      {
        heading: "Als u een offerte krijgt",
        paragraphs: [
          "In uw offerte staat wat u betaalt en wanneer, en of wij een voorschot vragen.",
        ],
      },
      {
        heading: "Factuur voor uw bedrijf",
        paragraphs: [
          "Geef bij uw aanvraag of bestelling uw bedrijfsgegevens en uw btw-nummer door.",
        ],
      },
    ],
  },
  {
    slug: "cookies",
    title: "Cookies",
    seoTitle: "Cookies",
    seoDescription: "Welke cookies en opslag deze webshop gebruikt, waarvoor ze dienen en hoelang ze bewaard blijven. U leest er ook hoe u ze in uw browser verwijdert.",
    intro: METEN
      ? "Deze website bewaart wat nodig is om te werken. Statistische cookies plaatsen wij enkel als u daarvoor toestemming geeft. Hier leest u welke cookies dat zijn, waarvoor ze dienen en hoe u uw keuze aanpast."
      : MAND_BIJ_SHOPIFY
        ? "Deze website gebruikt geen tracking- of advertentiecookies. Wij bewaren enkel wat nodig is om de website en uw winkelmand te laten werken."
        : "Deze website gebruikt geen tracking- of advertentiecookies. Wij bewaren enkel wat nodig is om de website te laten werken, en dat lokaal in uw browser.",
    updated: COOKIES_BIJGEWERKT,
    sections: METEN || MAND_BIJ_SHOPIFY ? COOKIES_MET_SHOPIFY : COOKIES_ZONDER_METINGEN,
  },
  {
    slug: "algemene-voorwaarden",
    title: "Algemene voorwaarden",
    seoTitle: "Algemene voorwaarden",
    seoDescription: "De voorwaarden voor offertes, bestellingen en overeenkomsten met Brunic nv, in de winkel, via de webshop en bij u thuis. Ook over betaling en garantie.",
    intro: `Deze algemene voorwaarden gelden voor alle offertes, bestellingen en overeenkomsten van ${SITE.legalName}, in de winkel, via de webshop en bij u thuis.`,
    updated: JURIDISCH_BIJGEWERKT,
    sections: [
      {
        heading: "1. Identiteit",
        paragraphs: [
          `De winkel en deze website worden uitgebaat door ${SITE.legalName}, ${ADRES}, België (hierna ‘Brunic’). U bereikt ons op ${SITE.phone.display} en via ${SITE.email}. Ons ondernemingsnummer en onze overige bedrijfsgegevens vindt u onderaan deze pagina.`,
        ],
      },
      {
        heading: "2. Toepassing",
        paragraphs: [
          "Deze voorwaarden gelden voor elke offerte, bestelling en overeenkomst tussen Brunic en de klant, ongeacht of die in de winkel, via de webshop, per e-mail, per telefoon of bij de klant thuis tot stand komt. Met ‘consument’ bedoelen we een natuurlijke persoon die handelt voor doeleinden buiten zijn beroeps- of bedrijfsactiviteit; met ‘professionele klant’ elke andere klant, zoals een horecazaak of een zorginstelling.",
          "Afwijkingen gelden enkel als Brunic ze schriftelijk aanvaardt. Algemene voorwaarden van een professionele klant zijn niet van toepassing, tenzij Brunic ze uitdrukkelijk en schriftelijk aanvaardt. Is een bepaling nietig of niet afdwingbaar, dan blijven de andere bepalingen gelden.",
        ],
      },
      {
        heading: "3. Aanbod, prijzen en offertes",
        paragraphs: [
          "Maatwerk en producten met ‘prijs op aanvraag’ worden aangeboden via een offerte. Een offerte is gebaseerd op de maten en gegevens die bij de opmeting werden genoteerd of die de klant zelf meedeelde, en blijft geldig gedurende de termijn die erop vermeld staat. Prijzen voor consumenten zijn uitgedrukt in euro, inclusief btw. Kosten voor levering, plaatsing of andere diensten worden vooraf afzonderlijk vermeld.",
          "Wij doen ons best om producten, kleuren en structuren zo correct mogelijk weer te geven. Kleuren op een scherm, stalen en de uiteindelijke levering kunnen echter licht van elkaar verschillen, onder meer door verschillende verfbaden bij textiel. Natuurlijke materialen zoals wol, linnen en sisal kunnen kleine onregelmatigheden vertonen die eigen zijn aan het materiaal. Kennelijke vergissingen of drukfouten in het aanbod binden Brunic niet.",
        ],
      },
      {
        heading: "4. Totstandkoming van de overeenkomst",
        paragraphs: [
          "Een bestelling via de webshop is definitief zodra Brunic ze per e-mail bevestigt. Een offerte leidt tot een overeenkomst zodra de klant ze ondertekent of schriftelijk aanvaardt, bijvoorbeeld per e-mail. Bij een aankoop in de winkel komt de overeenkomst tot stand bij de ondertekening van de bestelbon of bij de betaling. Wordt er een voorschot gevraagd, dan staat dat in de offerte of op de bestelbon.",
        ],
      },
      {
        heading: "5. Maatwerk en opmeting",
        paragraphs: [
          "Bij maatwerk, zoals gordijnen, raamdecoratie, tapijt of vasttapijt op maat, werkt Brunic op basis van een opmeting. Voert Brunic de opmeting zelf uit, dan is Brunic verantwoordelijk voor die maten. Deelt de klant zelf maten mee, dan is de klant daarvoor verantwoordelijk.",
          "Maatwerk wordt speciaal voor de klant gemaakt of besteld en valt niet onder het herroepingsrecht (zie artikel 8). Annuleert de klant een overeenkomst voor maatwerk nadat die tot stand kwam, dan kan Brunic een vergoeding vragen voor de reeds gemaakte kosten en voor de materialen die al besteld of gesneden zijn, zonder afbreuk aan de rechten die de wet de consument toekent.",
        ],
      },
      {
        heading: "6. Levering en plaatsing",
        paragraphs: [
          "Leverings- en plaatsingstermijnen worden in de offerte of bij de bestelling meegedeeld. Tenzij uitdrukkelijk anders afgesproken, levert Brunic aan consumenten uiterlijk 30 dagen na het sluiten van de overeenkomst. Levert Brunic niet binnen de afgesproken termijn, dan kan de consument een redelijke bijkomende termijn geven; wordt ook die niet gehaald, dan mag de consument de overeenkomst ontbinden.",
          "De klant zorgt ervoor dat de plaats van levering en plaatsing vlot bereikbaar en vrijgemaakt is, en dat de ondergrond of de muren in de staat zijn die vooraf besproken werd. Blijkt ter plaatse dat de werken door onvoorziene omstandigheden niet kunnen worden uitgevoerd zoals voorzien, dan overlegt Brunic met de klant voor er bijkomende kosten worden gemaakt.",
          "Het risico van verlies of beschadiging gaat over op de consument zodra hij, of een door hem aangewezen derde, de goederen fysiek in bezit neemt.",
        ],
      },
      {
        heading: "7. Betaling",
        paragraphs: [
          "De klant betaalt volgens de voorwaarden in de offerte, op de factuur of bij het afrekenen. De beschikbare betaalmethoden voor online bestellingen ziet u bij het afrekenen; in de winkel kunt u ter plaatse betalen.",
          "Bij laattijdige betaling door een consument stuurt Brunic eerst een kosteloze herinnering met een betalingstermijn van ten minste 14 kalenderdagen. Pas daarna kunnen de intresten en de forfaitaire schadevergoeding worden aangerekend die Boek XIX van het Wetboek van economisch recht toelaat. Voor professionele klanten gelden de regels van de wet van 2 augustus 2002 betreffende de bestrijding van de betalingsachterstand bij handelstransacties.",
        ],
      },
      {
        heading: "8. Herroepingsrecht",
        paragraphs: [
          "Consumenten hebben bij een overeenkomst op afstand of buiten de verkoopruimte in principe een herroepingsrecht van 14 kalenderdagen. Dat recht geldt niet voor goederen die volgens de specificaties van de consument vervaardigd zijn of duidelijk voor hem gepersonaliseerd zijn (art. VI.53, 3° WER), zoals maatwerk en stof, vinyl of vasttapijt die voor de klant van de rol gesneden worden. De volledige regeling en het modelformulier vindt u op de pagina Herroepingsrecht.",
          "Brunic neemt zulke goederen toch terug als ze onbeschadigd zijn en nog verkocht kunnen worden. De klant meldt dat binnen 14 kalenderdagen na ontvangst. Brunic kijkt de goederen na en laat de klant weten of ze terug kunnen.",
        ],
      },
      {
        heading: "9. Eigendomsvoorbehoud",
        paragraphs: [
          "Geleverde goederen blijven eigendom van Brunic tot de volledige prijs betaald is. Het risico gaat over zoals bepaald in artikel 6.",
        ],
      },
      {
        heading: "10. Conformiteit en wettelijke garantie",
        paragraphs: [
          "De consument geniet de wettelijke garantie van twee jaar vanaf de levering voor elk gebrek aan overeenstemming dat bestaat bij de levering. De consument meldt een gebrek zo snel mogelijk en uiterlijk binnen twee maanden nadat hij het heeft vastgesteld. Hij heeft dan recht op herstelling of vervanging, tenzij dat onmogelijk of onevenredig is; in dat geval heeft hij recht op een prijsvermindering of op ontbinding van de overeenkomst, zoals de wet bepaalt.",
          "Buiten de garantie vallen normale slijtage, schade door een ongeval, gebruik of onderhoud dat niet overeenstemt met de gebruiks- en onderhoudsvoorschriften, en eigenschappen die eigen zijn aan het materiaal, zoals lichte kleurverschillen tussen stalen en levering, de natuurlijke verkleuring van textiel onder invloed van zonlicht, schaduwwerking bij velours of het pluizen van een nieuw wollen tapijt.",
          "Voor professionele klanten gelden de wettelijke regels over verborgen gebreken; zichtbare gebreken meldt de professionele klant bij de levering.",
        ],
      },
      {
        heading: "11. Aansprakelijkheid",
        paragraphs: [
          "Brunic is aansprakelijk voor schade die het rechtstreekse gevolg is van een fout bij de uitvoering van de overeenkomst. Tegenover professionele klanten is die aansprakelijkheid, behalve bij opzet of zware fout, beperkt tot het bedrag van de betrokken opdracht, en is Brunic niet aansprakelijk voor onrechtstreekse schade zoals winstderving. Niets in deze voorwaarden beperkt de rechten die de wet aan consumenten toekent.",
        ],
      },
      {
        heading: "12. Privacy",
        paragraphs: [
          "Brunic verwerkt persoonsgegevens volgens de Algemene Verordening Gegevensbescherming (AVG). Meer informatie vindt u in onze privacyverklaring.",
        ],
      },
      {
        heading: "13. Klachten en bemiddeling",
        paragraphs: [
          `Hebt u een klacht, neem dan eerst contact met ons op via ${SITE.email} of ${SITE.phone.display}; wij zoeken graag samen met u naar een oplossing. Komen we er samen niet uit, dan kan de consument zich wenden tot de Consumentenombudsdienst, Koning Albert II-laan 8 bus 1, 1000 Brussel (www.consumentenombudsdienst.be). Die onderzoekt de klacht of verwijst ze door naar de bevoegde bemiddelingsinstantie. Voor grensoverschrijdende geschillen binnen de Europese Unie kunt u ook terecht bij het Europees Consumentencentrum België.`,
        ],
      },
      {
        heading: "14. Toepasselijk recht en bevoegde rechtbank",
        paragraphs: [
          "Op alle overeenkomsten met Brunic is het Belgische recht van toepassing, zonder afbreuk aan de dwingende bescherming die een consument geniet volgens het recht van het land waar hij gewoonlijk verblijft. Geschillen behoren tot de bevoegdheid van de bevoegde rechtbanken van het gerechtelijk arrondissement Oost-Vlaanderen, onverminderd het recht van de consument om zich te wenden tot de rechter die de wet voor hem bevoegd verklaart.",
        ],
      },
    ],
  },
  {
    slug: "privacy",
    title: "Privacyverklaring",
    seoTitle: "Privacyverklaring",
    seoDescription: "Welke gegevens Brunic nv van u verwerkt, waarom, hoelang wij ze bewaren en welke rechten u hebt. Vragen daarover stuurt u naar info@brunic.be.",
    intro: `${SITE.legalName} gaat zorgvuldig om met uw persoonsgegevens. In deze verklaring leest u welke gegevens wij verwerken, waarom, hoe lang we ze bewaren en welke rechten u hebt.`,
    updated: COOKIES_BIJGEWERKT,
    sections: [
      {
        heading: "Wie is verantwoordelijk?",
        paragraphs: [
          `De verwerkingsverantwoordelijke is ${SITE.legalName}, ${ADRES}, België. Voor vragen over uw gegevens of om uw rechten uit te oefenen, mailt u naar ${SITE.email} of schrijft u naar het adres hierboven.`,
        ],
      },
      {
        heading: "Welke gegevens verwerken wij?",
        paragraphs: [
          "Wij verwerken enkel de gegevens die wij nodig hebben: uw naam en voornaam, uw e-mailadres, uw telefoon- of gsm-nummer, uw adres of postcode, de beschrijving van uw project en de foto’s die u zelf meestuurt, de maten die wij bij een opmeting noteren, en gegevens over uw offertes, bestellingen, leveringen en betalingen.",
          MAND_BIJ_SHOPIFY
            ? "Uw verlanglijst en recent bekeken producten worden enkel lokaal in uw browser bewaard. Die gegevens komen niet bij ons terecht, tenzij u ze zelf met ons deelt, bijvoorbeeld door een afgedrukte verlanglijst mee te brengen naar de winkel. Uw winkelmand wordt bewaard bij Shopify, het platform van onze webshop, zodat u ze kunt afrekenen. Ze is niet aan uw naam gekoppeld zolang u niet bestelt."
            : "Uw verlanglijst, winkelmand en recent bekeken producten worden enkel lokaal in uw browser bewaard. Die gegevens komen niet bij ons terecht, tenzij u ze zelf met ons deelt, bijvoorbeeld door een afgedrukte verlanglijst mee te brengen naar de winkel.",
          ...(METEN
            ? [
                "Gaf u toestemming voor statistieken, dan verwerken wij ook gegevens over uw bezoek aan de webshop: de bekeken pagina’s en producten, uw zoekopdrachten, technische gegevens zoals het type browser en uw IP-adres. Meer daarover leest u op onze pagina Cookies.",
              ]
            : []),
        ],
      },
      {
        heading: "Waarvoor gebruiken wij uw gegevens?",
        paragraphs: [
          "• Om uw terugbel-, contact- of offerteaanvraag te beantwoorden en een opmeting in te plannen. Dat is nodig om op uw verzoek stappen te zetten vóór een overeenkomst.",
          "• Om uw bestelling of opdracht uit te voeren: maakwerk, levering, plaatsing, facturatie, klantendienst en de afhandeling van de wettelijke garantie. Dat is nodig voor de uitvoering van de overeenkomst.",
          "• Om te voldoen aan onze wettelijke verplichtingen, zoals de boekhoudkundige en fiscale bewaarplicht.",
          "• Om u onze nieuwsbrief te sturen, enkel als u daarvoor toestemming gaf. U kunt zich op elk moment uitschrijven via de link in de nieuwsbrief of door ons te mailen.",
          "• Om onze website veilig en goed te laten werken, op basis van ons gerechtvaardigd belang.",
          ...(METEN
            ? ["• Om te meten hoe onze webshop gebruikt wordt (statistieken), enkel als u daarvoor toestemming gaf. U kunt die toestemming op elk moment intrekken via ‘Cookievoorkeuren’ onderaan elke pagina."]
            : []),
          "Wij gebruiken uw gegevens niet voor geautomatiseerde besluitvorming of profilering, en wij verkopen ze nooit aan derden.",
        ],
      },
      {
        heading: "Met wie delen wij uw gegevens?",
        paragraphs: [
          `Wij werken met enkele dienstverleners die gegevens in onze opdracht verwerken. Onze webshop en de bijbehorende klantgegevens worden beheerd via Shopify.${METEN ? " Voor statistieken over het gebruik van de site werken wij, met uw toestemming, ook met PostHog, dat de gegevens in de Europese Unie bewaart." : ""} Deze website wordt gehost door een externe hostingprovider. Met deze verwerkers maken wij de nodige afspraken, zodat zij uw gegevens enkel volgens onze instructies en met passende beveiliging verwerken.`,
          "Sommige van deze dienstverleners kunnen gegevens verwerken buiten de Europese Economische Ruimte. Dat gebeurt dan enkel met de waarborgen die de AVG voorschrijft, zoals een adequaatheidsbesluit van de Europese Commissie of de standaardcontractbepalingen van de Europese Commissie. Daarnaast geven wij gegevens enkel door wanneer de wet ons daartoe verplicht.",
        ],
      },
      {
        heading: "Hoe lang bewaren wij uw gegevens?",
        paragraphs: [
          "• Aanvragen zonder vervolg: tot twee jaar na ons laatste contact.",
          "• Klant- en projectgegevens, zoals maten, offertes en bestellingen: zolang dat nodig is voor de uitvoering, de wettelijke garantie en eventuele nabestellingen, en in principe tot vijf jaar na de laatste levering of plaatsing.",
          "• Facturen en boekhoudkundige stukken: zolang de wettelijke bewaartermijnen dat vereisen.",
          "• Nieuwsbrief: tot u zich uitschrijft.",
          ...(METEN ? ["• Statistieken: de cookies die uw bezoek herkennen, blijven hoogstens één jaar staan en verdwijnen zodra u uw toestemming intrekt. Uw cookiekeuze vragen wij om de 6 maanden opnieuw."] : []),
          "Daarna verwijderen of anonimiseren wij uw gegevens.",
        ],
      },
      {
        heading: "Beveiliging",
        paragraphs: [
          "Wij nemen passende technische en organisatorische maatregelen om uw gegevens te beschermen tegen verlies, misbruik en ongeoorloofde toegang. Alleen wie de gegevens nodig heeft voor zijn werk, krijgt er toegang toe.",
        ],
      },
      {
        heading: "Uw rechten",
        paragraphs: [
          "U hebt het recht om uw gegevens in te zien, te laten verbeteren of te laten wissen. U kunt ook vragen om de verwerking te beperken, bezwaar maken tegen een verwerking op basis van ons gerechtvaardigd belang, en uw gegevens opvragen in een gangbaar formaat om ze aan een andere partij over te dragen. Gaf u toestemming, bijvoorbeeld voor de nieuwsbrief, dan kunt u die op elk moment intrekken.",
          `Stuur uw vraag naar ${SITE.email}. Wij kunnen u vragen uw identiteit te bevestigen en antwoorden u binnen één maand.`,
        ],
      },
      {
        heading: "Klacht",
        paragraphs: [
          "Bent u niet tevreden over de manier waarop wij met uw gegevens omgaan, laat het ons dan eerst weten. U hebt ook het recht om klacht in te dienen bij de Gegevensbeschermingsautoriteit, Drukpersstraat 35, 1000 Brussel (www.gegevensbeschermingsautoriteit.be).",
        ],
      },
      {
        heading: "Cookies en wijzigingen",
        paragraphs: [
          "Meer over de gegevens die in uw browser worden bewaard, leest u op onze pagina Cookies. Wij kunnen deze privacyverklaring aanpassen, bijvoorbeeld wanneer wij nieuwe diensten aanbieden. De datum van de laatste wijziging vindt u op deze pagina.",
        ],
      },
    ],
  },
  {
    slug: "herroepingsrecht",
    title: "Herroepingsrecht",
    intro:
      "Koopt u als consument op afstand of buiten onze winkel, dan kunt u in principe binnen 14 kalenderdagen afzien van de overeenkomst. Voor maatwerk geldt een wettelijke uitzondering.",
    updated: JURIDISCH_BIJGEWERKT,
    sections: [
      {
        heading: "Wanneer geldt het herroepingsrecht?",
        paragraphs: [
          `Het herroepingsrecht geldt voor consumenten die met ${SITE.legalName} een overeenkomst op afstand sluiten, zoals een bestelling via de webshop, of een overeenkomst buiten onze verkoopruimte, bijvoorbeeld een offerte die u bij u thuis ondertekent. Voor aankopen in onze winkel geldt het wettelijke herroepingsrecht niet. Deze regels volgen uit Boek VI van het Wetboek van economisch recht.`,
        ],
      },
      {
        heading: "Termijn",
        paragraphs: [
          "U kunt de overeenkomst binnen 14 kalenderdagen herroepen, zonder opgave van redenen. Bij de aankoop van goederen begint die termijn de dag nadat u, of een door u aangewezen derde die niet de vervoerder is, het goed fysiek in bezit hebt genomen. Worden meerdere goederen van één bestelling afzonderlijk geleverd, dan begint de termijn de dag na ontvangst van het laatste goed. Bij een overeenkomst voor diensten begint de termijn de dag na het sluiten van de overeenkomst.",
        ],
      },
      {
        heading: "Hoe herroept u?",
        paragraphs: [
          `Om uw herroepingsrecht uit te oefenen, laat u ons via een ondubbelzinnige verklaring weten dat u de overeenkomst herroept, bijvoorbeeld per e-mail naar ${SITE.email} of per brief aan ${SITE.legalName}, ${ADRES}. U kunt daarvoor het modelformulier hieronder gebruiken, maar dat is niet verplicht. U bent op tijd als u uw verklaring verstuurt voor de termijn van 14 dagen verstreken is.`,
        ],
      },
      {
        heading: "Gevolgen van de herroeping",
        paragraphs: [
          "Wij betalen u alle betalingen terug die wij van u ontvingen, inclusief de kosten van de standaardlevering, uiterlijk 14 dagen nadat wij uw beslissing tot herroeping ontvangen hebben. Koos u uitdrukkelijk voor een duurdere leveringswijze dan de goedkoopste standaardlevering, dan betalen wij die meerkost niet terug. Wij betalen terug met hetzelfde betaalmiddel waarmee u betaalde, tenzij u uitdrukkelijk met een ander betaalmiddel instemt; in geen geval rekenen wij u daarvoor kosten aan. Wij mogen wachten met terugbetalen tot wij de goederen terug ontvangen hebben of tot u aantoont dat u ze hebt teruggestuurd, naargelang wat het eerst gebeurt.",
          "U bezorgt de goederen onverwijld en uiterlijk 14 dagen na de mededeling van uw herroeping terug aan het adres hierboven. De rechtstreekse kosten van het terugzenden zijn voor uw rekening. Voor goederen die door hun omvang niet met de post kunnen worden teruggestuurd, spreken wij het terugbrengen of ophalen met u af. Werden zulke goederen bij een overeenkomst buiten onze winkel bij u thuis geleverd op het moment dat de overeenkomst gesloten werd, dan halen wij ze op onze kosten op.",
          "U bent enkel aansprakelijk voor de waardevermindering van de goederen die het gevolg is van een behandeling die verder gaat dan nodig om de aard, de kenmerken en de werking ervan vast te stellen.",
          "Vroeg u ons uitdrukkelijk om een dienst, zoals een plaatsing, al tijdens de herroepingstermijn uit te voeren, dan betaalt u bij herroeping een bedrag dat in verhouding staat tot wat al gepresteerd werd.",
        ],
      },
      {
        heading: "Uitzonderingen",
        paragraphs: [
          "Het herroepingsrecht geldt onder meer niet voor:",
          "• goederen die volgens uw specificaties vervaardigd zijn of duidelijk voor u gepersonaliseerd zijn (art. VI.53, 3° WER), zoals gordijnen, raamdecoratie, fotobehang en tapijten op maat, en stof, passement, vinyl en vasttapijt die wij voor u van de rol snijden;",
          "• diensten die volledig uitgevoerd zijn met uw uitdrukkelijke voorafgaande toestemming, nadat u erkende dat u uw herroepingsrecht verliest zodra de dienst volledig uitgevoerd is;",
          "• verzegelde goederen die om redenen van gezondheidsbescherming of hygiëne niet geschikt zijn om te worden teruggezonden en waarvan de verzegeling na de levering verbroken is.",
          "Maatwerk en gesneden stukken nemen wij in één geval toch terug: als ze onbeschadigd zijn en wij ze nog kunnen verkopen. Hoe dat gaat, leest u op de pagina Retourneren.",
        ],
      },
      {
        heading: "Modelformulier voor herroeping",
        paragraphs: [
          "(Dit formulier alleen invullen en terugzenden als u de overeenkomst wilt herroepen.)",
          `— Aan ${SITE.legalName}, ${ADRES}, ${SITE.email}:`,
          "— Ik/Wij (*) deel/delen (*) u hierbij mede dat ik/wij (*) onze overeenkomst betreffende de verkoop van de volgende goederen/levering van de volgende dienst (*) herroep/herroepen (*):",
          "— Besteld op (*)/Ontvangen op (*):",
          "— Naam/Namen consument(en):",
          "— Adres consument(en):",
          "— Handtekening van consument(en) (alleen wanneer dit formulier op papier wordt ingediend):",
          "— Datum:",
          "(*) Doorhalen wat niet van toepassing is.",
        ],
      },
    ],
  },
];
