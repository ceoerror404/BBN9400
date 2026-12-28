import type { Product, ProductOption, QuantityRule, SalesUnit, Variant } from "@/lib/catalog/types";
import { formatQuantity, kleurOptie, UNIT_NAME } from "@/lib/catalog/product";
import { SITE } from "@/lib/site/config";

/**
 * Hulp bij de keuzes op de productpagina: hoe een kleur heet, welke waarden open staan, en de zin
 * bij een afgeronde hoeveelheid. Puur rekenwerk en tekst, zonder React.
 */

/** "162L", "03", "6727": een nummer van de leverancier, geen naam. */
const isCode = (s: string) => !/[a-zà-ÿ]{3}/i.test(s);

export type KleurNaam = {
  /** "Kleur: beige · 162L", "Kleur: Coral 120", "Kleur 1 van 5, nr. 4747". */
  voluit: string;
  /** In een regel met andere gegevens: "beige", "Coral 120", "kleur nr. 4747". */
  kort: string;
};

/**
 * Heeft een kleur enkel een nummer, dan komt haar kleurwoord ervoor, maar alleen als dat binnen dit
 * product precies die ene kleur aanwijst. Anders zegt het woord niets en tellen we: "Kleur 1 van 5".
 */
export function kleurNaam(p: Product, waarde: string): KleurNaam {
  const optie = kleurOptie(p);
  if (!optie || !isCode(waarde)) return { voluit: `Kleur: ${waarde}`, kort: waarde };
  const familie = (w: string) => p.variants.find((v) => v.options[optie.name] === w)?.kleurfamilies ?? [];
  const eigen = familie(waarde);
  if (eigen.length === 1 && optie.values.every((v) => v.value === waarde || !familie(v.value).includes(eigen[0]))) {
    const woord = eigen[0].toLowerCase();
    return { voluit: `Kleur: ${woord} · ${waarde}`, kort: woord };
  }
  const plaats = optie.values.findIndex((v) => v.value === waarde) + 1;
  return { voluit: optie.values.length > 1 ? `Kleur ${plaats} van ${optie.values.length}, nr. ${waarde}` : `Kleur: nr. ${waarde}`, kort: `kleur nr. ${waarde}` };
}

/**
 * De gekozen uitvoering in één regel: "Kleur nr. 04", "Beige · 162L", "Ivoor · 80 × 150 cm". Zonder de rolbreedte van
 * vinyl en vasttapijt: die staat apart ("rolbreedte 4 m").
 */
export function keuzeInWoorden(p: Product, v: Variant): string {
  const kleur = kleurOptie(p)?.name;
  const rol = p.rol?.soort === "vloer" ? p.rol.optie : undefined;
  const woord = (waarde: string) => {
    const { voluit, kort } = kleurNaam(p, waarde);
    return /^Kleur: (?!nr\.)/.test(voluit) ? voluit.slice(7) : kort;
  };
  const tekst = Object.entries(v.options).filter(([naam]) => naam !== rol).map(([naam, w]) => (naam === kleur ? woord(w) : w)).join(" · ");
  return tekst.charAt(0).toUpperCase() + tekst.slice(1);
}

/** Moet de klant zelf een rolbreedte kiezen? Dan is dit de optie. Bij één breedte valt er niets te kiezen. */
export function breedteOptie(p: Product): ProductOption | undefined {
  return p.rol?.soort === "vloer" && p.rol.optie && p.rol.breedtes.length > 1 ? p.options.find((o) => o.name === (p.rol as { optie?: string }).optie) : undefined;
}

/** Zelfde keuzes, op één optie na. */
export const zelfdeKeuze = (v: Variant, keuze: Record<string, string>, behalve?: string) => Object.entries(keuze).every(([k, w]) => k === behalve || v.options[k] === w);

/**
 * Welke waarden open op de pagina staan: hoogstens `gsm` op een telefoon en `desktop` op een groter
 * scherm. De gekozen waarde is er altijd bij. Geeft per waarde een klasse, of null als ze enkel
 * achter "Alle …" staat.
 */
export function openWaarden(aantal: number, gekozen: number, gsm: number, desktop: number): (string | null)[] {
  const open = (i: number, max: number) => aantal <= max || (gekozen < max ? i < max : i < max - 1 || i === gekozen);
  return Array.from({ length: aantal }, (_, i) => {
    const klein = open(i, gsm);
    const groot = open(i, desktop);
    return klein && groot ? "" : klein ? "md:hidden" : groot ? "max-md:hidden" : null;
  });
}

/** "17,2 m²", "1 rol", "3 rollen". */
export const hoeveelheid = (q: number, unit: SalesUnit) => `${formatQuantity(q)}\u00a0${q === 1 ? UNIT_NAME[unit].one : UNIT_NAME[unit].many}`;

/** Waarom de hoeveelheid anders is dan wat de klant intikte. `vet` = wat het geworden is. */
export function afgerondZin(ingevuld: number, wordt: number, unit: SalesUnit, rule: QuantityRule): { tekst: string; vet: string; na: string } | null {
  if (ingevuld === wordt || unit === "stuk") return null;
  const vet = hoeveelheid(wordt, unit);
  if (rule.max !== undefined && ingevuld > rule.max) return { tekst: "Online bestelt u hoogstens ", vet, na: ` van dit product. Hebt u meer nodig? Bel ons op ${SITE.phone.display}.` };
  const per = rule.step === 1 ? `per hele ${UNIT_NAME[unit].one}` : `per ${hoeveelheid(rule.step, unit)}`;
  return { tekst: `U vulde ${hoeveelheid(ingevuld, unit)} in. Wij verkopen dit ${per}, dus wordt het `, vet, na: "." };
}

/**
 * Een maat uit een invoerveld, in cm. Wie in een veld voor meters "420" typt, bedoelt centimeter, en
 * wie bij centimeters "2,6" typt, bedoelt meter: een kamer van 420 m of een muur van 2,6 cm bestaat niet.
 * Na het invullen staat in het veld wat we begrepen (`maatInVeld`).
 */
export function maatUitVeld(tekst: string, eenheid: "m" | "cm"): number | null {
  const m = tekst.trim().toLowerCase().match(/^(\d+(?:[.,]\d+)?)\s*(cm|m)?$/);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  const isCm = m[2] ? m[2] === "cm" : n >= (eenheid === "m" ? 100 : 30);
  // Naar boven op de centimeter: een kamer mag nooit kleiner uitvallen dan ze is.
  const cm = Math.ceil((isCm ? n : n * 100) - 1e-6);
  return cm > 0 && cm < 10000 ? cm : null;
}

/** Dezelfde maten, anders geschreven ("4,2" en "4,20")? Dan verandert er niets aan wat de klant koos. */
export const zelfdeMaten = (x: { a: string; b: string }, y: { a: string; b: string }, eenheid: "m" | "cm") =>
  maatUitVeld(x.a, eenheid) === maatUitVeld(y.a, eenheid) && maatUitVeld(x.b, eenheid) === maatUitVeld(y.b, eenheid);

/**
 * Vervalt het aantal dat de klant zelf invulde? Ja als de rolbreedte verandert terwijl zijn kamer ingevuld is:
 * 25 m² van de rol van 5 m is korter dan 25 m² van die van 4 m. `undefined` = nog geen breedte gekozen.
 */
export const eigenAantalVervalt = (vroeger: number | undefined, nu: number | undefined, kamerIngevuld: boolean) => kamerIngevuld && vroeger !== nu;

/** 420 → "4,20" (veld in meter) of "420" (veld in cm). */
export const maatInVeld = (cm: number, eenheid: "m" | "cm") => (eenheid === "m" ? (cm / 100).toFixed(2).replace(".", ",") : String(cm));
