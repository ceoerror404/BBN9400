/**
 * Vaste zinnen die op meer dan één plaats staan. Eén bron, zodat de productpagina, de mand, de
 * infopagina's en het formulier nooit iets anders beloven. Enkel wat Brunic bevestigde
 * (docs/teksten-en-beloftes.md) of wat uit de instellingen van de winkel volgt.
 */
import { SITE } from "./config";

/** Waar Brunic gratis komt opmeten. Woont iemand verder, dan is het antwoord "vraag het ons", geen nee. */
export const STREEK = "in Ninove en de ruime Denderstreek";

/** Bij de kleurfilter, op de afdeling Behang en in de zoekresultaten: wie op kleur filtert, mist de producten zonder kleur. */
export const KLEUR_ONVOLLEDIG = "Bij een deel van het behang is de kleur nog niet ingevuld.";
/** Voor wie buiten de streek woont; staat altijd na STREEK. */
export const VERDER = "Woont u verder, vraag het ons.";

/** Afhalen is in de kassa nog niet te kiezen (Shopify: vestiging instellen). Tot dan overal deze zin. */
export const AFHALEN = `Wilt u afhalen, bel ons dan voor u bestelt: ${SITE.phone.display}.`;

const LANGER = "Moet het product nog bij de leverancier besteld worden, dan kan het langer duren.";
export const LEVERTIJD = `Binnen de week bij u. ${LANGER}`;
/** Dezelfde belofte als volle zin, als antwoord op een vraag. */
export const LEVERTIJD_ZIN = `Wij leveren binnen de week. ${LANGER}`;

/**
 * Terugsturen, beslist op 28/12/2026: alles mag terug als het onbeschadigd en nog verkoopbaar is.
 * De wet (WER VI.47, VI.51 en VI.53) maakt twee groepen:
 * - Wat in een vaste maat of per rol, stuk of doos verkocht wordt: 14 dagen, altijd. Brunic mag een
 *   beschadigd stuk niet weigeren, wel de waardevermindering aanrekenen.
 * - Wat op maat gemaakt of voor de klant gesneden wordt: geen wettelijke bedenktijd. Daar geldt de regel van Brunic.
 */
export const BEDENKTIJD = "U hebt 14 dagen bedenktijd na ontvangst.";
export const TERUG_OP_MAAT = "Is het stuk onbeschadigd en kunnen wij het nog verkopen, dan nemen wij het toch terug. Laat het ons weten binnen 14 dagen na ontvangst.";

export const BETALEN = "Bancontact, creditcard of Klarna. U betaalt in de beveiligde kassa van Brunic bij Shopify.";

export const STAAL_BELLEN = `De stalen liggen in de winkel. Komt u voor één bepaald staal, bel dan eerst: ${SITE.phone.display}.`;
/** Zonder rolmaat weet niemand hoeveel hij nodig heeft: deze producten gaan via een offerte (viaOfferte in lib/catalog/product.ts). */
export const ROLMAAT_BEHANG = `De maat van deze rol staat er nog niet bij. Zet in uw aanvraag hoe breed en hoe hoog uw muur is. Dan rekenen wij uit hoeveel rollen u nodig hebt.`;
export const ROLMAAT_VLOER = `De rolbreedte staat er nog niet bij. Zet in uw aanvraag hoe groot uw kamer is. Dan rekenen wij uit hoeveel m² u nodig hebt.`;

export const ZELFDE_DAG = "Wij nemen nog dezelfde dag contact met u op.";
