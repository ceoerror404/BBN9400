import { SITE } from "@/lib/site/config";

/**
 * Teksten per Shopify-collectie-handle. De ondertitel van een hoofdcategorie is de zin onder haar titel;
 * de intro staat onder de productlijst (indexeerbare tekst) en levert de omschrijving voor zoekmachines.
 * Wijzigt een tekst hier, zet de oude dan bij VROEGERE_TEKST onderaan.
 */
export const CATEGORIE_TEKST: Record<string, { subtitle?: string; intro: string }> = {
  "gordijnen-stoffen": {
    subtitle: "Kies een stof per meter, of laat ons uw ramen opmeten voor gordijnen op maat.",
    intro:
      "De gordijnstoffen van ADO, Artelux en Loft79 worden per lopende meter verkocht. De prijs die u ziet, is die van de stof, niet van een afgewerkt gordijn. Veel stoffen zijn kamerhoog, meestal 300 cm. Dan hebt u ook bij een breed raam geen naad. Staat er bij een stof geen prijs, vraag dan een offerte aan.",
  },
  "behang": {
    subtitle: "Behang koopt u per rol, fotobehang per stuk of op maat.",
    intro:
      "Een rol behang is meestal 53 cm breed en 10,05 m lang. Meet de breedte en de hoogte van uw muur en vul ze in bij het behang dat u kiest. Vaak ziet u dan meteen hoeveel rollen u nodig hebt. Verspringt het patroon van baan tot baan, bel ons dan: wij rekenen het voor u uit. In de winkel kunt u door de stalenboeken bladeren.",
  },
  "vloerbekleding": {
    subtitle: "Vinyl op rol en vasttapijt koopt u per m². Is de rol breed genoeg, dan hebt u geen naad.",
    intro:
      "Vinyl kan tegen vocht, dus u kunt het ook in de keuken of de badkamer leggen. Vasttapijt dempt geluid en voelt warm aan onder blote voeten. Tapijttegels zijn bedoeld voor kantoren. Is er één beschadigd, dan vervangt u enkel die tegel. Vinyl is er meestal op rollen van 2, 3 en 4 m breed, vasttapijt meestal op rollen van 4 of 5 m. Meet dus eerst hoe breed uw kamer is.",
  },
  "tapijten": {
    subtitle: "Vloerkleden in vaste maten, rond of in een bijzondere vorm, en tapijt op maat.",
    intro:
      "Meet eerst hoeveel plaats u hebt en kies dan uw maat bij de filters. De meeste vloerkleden bestaan in 160 × 230 cm en 200 × 290 cm. Onder een eettafel neemt u best een korte pool: daar schuiven stoelen vlotter over. Staat er bij een vloerkleed geen prijs, vraag dan een offerte aan.",
  },

  "stoffen-effen": {
    intro:
      "Een effen gordijnstof kiest u op kleur en op weefsel, glad of met structuur. Nog meer effen stoffen vindt u bij Gordijnen & stoffen: zet de filter Motief daar op Effen of Structuur. Staat er bij een stof geen prijs, vraag dan een offerte aan.",
  },
  "stoffen-tekening": {
    intro:
      "Een gordijnstof met een groot motief past beter bij een breed raam dan bij een smal. Soms hebt u ook wat meer stof nodig, omdat het patroon van baan tot baan moet doorlopen. Geef ons uw maten, dan rekenen wij het uit. Staat er bij een stof geen prijs, vraag dan een offerte aan.",
  },
  "stoffen-isolerend-verduisterend": {
    intro:
      `Bij de meeste van deze gordijnstoffen staat dim-out of black-out. Dim-out dempt het licht, black-out verduistert. Laat het gordijn breder vallen dan het raam, want langs de randen komt altijd nog wat licht binnen. Staat er bij een stof geen prijs, vraag dan een offerte aan. Zoekt u een isolerende stof, bel ons dan: ${SITE.phone.display}.`,
  },
  "stoffen-brandvrij": {
    intro:
      `Deze gordijnstoffen zijn brandvertragend. Welke brandklasse u nodig hebt, hangt af van het gebouw. Vraag ons voor u bestelt welke klasse de stof heeft: ${SITE.phone.display}. Staat er bij een stof geen prijs, vraag dan een offerte aan.`,
  },
  "stoffen-benodigdheden": {
    intro:
      "Sierranden van ADO voor uw gordijnen: boorden, onderranden en franjes van 3 tot 15 cm breed. Voor de prijs vraagt u een offerte aan.",
  },
  "behang-effen": {
    intro:
      "Bij het meeste effen behang hoeft u geen patroon te laten aansluiten van baan tot baan. Naast glad behang vindt u hier ook behang met een linnenstructuur of een betonlook. Die structuur ziet u moeilijk op een foto. Bekijk ze in de stalenboeken in de winkel.",
  },
  "behang-bloemen": {
    intro:
      "Bloemenbehang met kleine bloemen blijft rustig in een kleine kamer. Grote bloemen kunt u op één muur houden, bijvoorbeeld achter het bed. Soms hebt u een rol meer nodig, omdat de bloemen van baan tot baan moeten aansluiten.",
  },
  "behang-streep": {
    intro:
      "Behang met verticale strepen laat een lage kamer hoger lijken. Met horizontale strepen lijkt een smalle gang breder. Fijne strepen blijven rustig op vier muren. Brede strepen in twee kleuren houdt u best op één muur.",
  },
  "behang-jeugd-jongens": {
    intro:
      "Jeugdbehang hangt u best op één muur. Is het motief over een paar jaar te kinderachtig, dan behangt u enkel die muur opnieuw. Naast behang per rol vindt u hier ook fotobehang en stickers. Kijk dus bij elk product hoe groot het is en hoe u het aanbrengt.",
  },
  "behang-jeugd-meisjes": {
    intro:
      "Jeugdbehang met bloemen, stippen of een grafisch patroon past later ook in een tienerkamer. Met de filter Motief ziet u enkel wat u zoekt. Naast behang per rol vindt u hier ook fotobehang en stickers. Kijk dus bij elk product hoe groot het is en hoe u het aanbrengt.",
  },
  "behang-baby": {
    intro:
      "Babybehang bestaat per rol, als fotobehang en als zelfklevende sticker. Kijk dus bij elk product hoe groot het is en hoe u het aanbrengt.",
  },
  "vloerbekleding-vinyl": {
    intro:
      "Vinyl koopt u per m². De rol is meestal 2, 3 of 4 m breed. Is uw kamer 3,80 m breed, neem dan 4 m en u hebt geen naad. Vinyl kan tegen vocht. U kunt het dus ook in de keuken of de badkamer leggen.",
  },
  "vloerbekleding-click-vinyl": {
    intro:
      "Click vinyl zijn planken of tegels die u in elkaar klikt, zonder lijm. U koopt het per doos. Bij elk product staat hoeveel m² er in een doos zit. Staat er bij een vloer geen prijs, vraag dan een offerte aan.",
  },
  "vloerbekleding-vasttapijt": {
    intro:
      "Wordt er veel gelopen, zoals op de trap of in de gang, neem dan een sterk vasttapijt met korte lussen. In een slaapkamer mag het zachter zijn. Hebt u een kat of een hond, let dan op met lussen: nagels kunnen erin haken.",
  },
  "tapijten-modern": {
    intro:
      "Een modern vloerkleed met een korte pool legt u onder de eettafel, een hoge pool in de zithoek. Op poolhoogte kunt u filteren. Kies een maat waarbij minstens de voorpoten van de zetel op het vloerkleed staan.",
  },
  "tapijten-klassiek": {
    intro:
      "Een klassiek vloerkleed van 240 × 340 cm past onder een tafel van 1 × 2 m. Rondom blijft dan 70 cm over voor de stoelen. Die maat vindt u bij Ragolle.",
  },
  "tapijten-binnen-buiten": {
    intro:
      "Deze vloerkleden kunt u binnen en buiten leggen, bijvoorbeeld op het terras. Die van Louis De Poortere zijn maar 3 mm dun en mogen volgens de fabrikant in de wasmachine op 30 °C. Zoekt u een dik, zacht vloerkleed om uw voeten in weg te laten zakken, dan is dit het niet. Staat er bij een vloerkleed geen prijs, vraag dan een offerte aan.",
  },
  "tapijten-kinder": {
    intro:
      "Deze kindertapijten van Lalee bestaan in 80 × 150, 120 × 170 en 160 × 230 cm. Leg er op een gladde vloer een antislipmat onder.",
  },
  "tapijten-rond": {
    intro:
      "Voor een ronde tafel van 120 cm neemt u een rond vloerkleed van minstens 240 cm. Dan hebt u rondom 60 cm voor de stoelen. Deze vloerkleden bestaan ook rechthoekig: kies bij het product dus de ronde maat. Staat er bij een vloerkleed geen prijs, vraag dan een offerte aan.",
  },
  "tapijten-speciale-vormen": {
    intro:
      "Deze vloerkleden van Louis De Poortere bestaan in de vorm van een boon. Kies bij het product een maat met ‘Organisch’ ervoor: 170 × 235 cm of 235 × 340 cm. De andere maten zijn rechthoekig of rond. Staat er bij een vloerkleed geen prijs, vraag dan een offerte aan.",
  },
  "tapijten-op-maat": {
    intro:
      "Voor een tapijt op maat kiest u eerst de kwaliteit en de kleur, van Desso of Tarkett. De prijs bij het product is die per m² van de rol, niet die van een tapijt op maat. Bestel het dus niet online. Geef ons de maat door, dan krijgt u een offerte.",
  },
};

/**
 * De standaardteksten van vroeger. Ze staan nog letterlijk in Shopify ("Categorie | Tekst en foto"), waar
 * ze ooit uit de code naartoe gekopieerd zijn: dat is geen aanpassing van Brunic. Zo'n tekst telt daarom
 * niet mee en de tekst hierboven geldt; elke andere tekst uit Shopify wint (lib/inhoud/categorie.ts).
 */
export const VROEGERE_TEKST: Record<string, { subtitle?: string; intro?: string }> = {
  "gordijnen-stoffen": {
    subtitle: "Gordijnstoffen, op maat gebracht in ons eigen atelier",
  },
  behang: {
    subtitle: "Behang en fotobehang van ESTAhome, Boråstapeter, Origin en meer",
  },
  vloerbekleding: {
    subtitle: "Vasttapijt, tapijttegels en lopers, vakkundig gelegd",
    intro:
      "Vasttapijt maakt een ruimte warm, stil en comfortabel. Bij Brunic kiest u uit vasttapijt van Associated Weavers, Desso, Lano, Balsan en Tarkett, in polyamide, polypropyleen, polyester, wol of sisal. Voor kantoren en projecten zijn er tapijttegels van Desso en Balsan, en voor gangen en trappen vindt u ook tapijtlopers. Vloerbekleding wordt per vierkante meter verkocht. In onze winkel in Ninove voelt en vergelijkt u de stalen; daarna meten wij gratis bij u thuis op en leggen vakmannen het tapijt.",
  },
  tapijten: {
    subtitle: "Vloerkleden en tapijten op maat voor elke ruimte",
    intro:
      "Een vloerkleed brengt een zithoek, eethoek of slaapkamer samen en maakt de ruimte meteen warmer. Bij Brunic vindt u vloerkleden van Louis De Poortere, in rechthoekige maten maar ook rond, in bijzondere vormen en in uitvoeringen voor binnen en buiten. Past geen enkele standaardmaat, dan kiest u voor een tapijt op maat, onder meer in kwaliteiten van Desso en Tarkett. In onze winkel in Ninove helpen wij u de juiste maat, het materiaal en de afwerking te kiezen, zodat uw tapijt echt bij uw ruimte en uw meubels past.",
  },
};
