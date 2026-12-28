/**
 * Van wat de klant in een hoeveelheidsveld intikt naar een geldig aantal. Puur rekenwerk, zonder React;
 * getest in scripts/test-winkelmand.mjs.
 */
import type { QuantityRule } from "@/lib/catalog/types";

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * "2,5" of "2.5" → 2.5; leeg of ongeldig → NaN. Een punt is een kommagetal ("14.125" m²), tenzij de
 * laatste groep van drie op 00 eindigt: "1.000" en "1.500" zijn duizendtallen.
 */
function parseDecimal(text: string): number {
  const ruw = text.trim();
  const t = (/^[1-9]\d{0,2}(\.\d{3})*\.\d00(,\d+)?$/.test(ruw) ? ruw.replaceAll(".", "") : ruw).replace(",", ".");
  return t === "" ? Number.NaN : Number(t);
}

/** Het ingetikte aantal, of null als het veld leeg, nul of onleesbaar is: dan verandert er niets. */
export function leesAantal(tekst: string): number | null {
  const n = parseDecimal(tekst);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Naar de stapgrootte en binnen min/max. Altijd naar boven: met 15,12 m² ingevuld is 15 m² te weinig
 * voor de kamer. De kleine marge vangt zwevendekommafouten op (0,1 + 0,2).
 */
export function clampQuantity(q: number, rule: QuantityRule): number {
  if (!Number.isFinite(q)) return rule.min;
  const stepped = rule.min + Math.ceil((q - rule.min) / rule.step - 1e-6) * rule.step;
  return round(Math.min(rule.max ?? 999, Math.max(rule.min, stepped)));
}
