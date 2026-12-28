import type { Product, Spec } from "@/lib/catalog/types";
import { breedtesTekst, maatTekst } from "@/lib/catalog/rol";

/** Kenmerken per soort, in volgorde van belang: [naam op de pagina, kenmerken van de leverancier waaruit we het lezen]. */
const FEITEN: Record<string, [string, string[]][]> = {
  Vinylvloer: [
    ["Slijtlaag", ["slijtlaag", "dikte van de slijtlaag", "slijtlaagdikte"]],
    ["Dikte", ["dikte", "totale dikte"]],
    ["Plankmaat", ["plank afmeting"]],
    ["Tegelmaat", ["tegel afmeting"]],
    ["Inhoud per doos", ["oppervlakte / doos"]],
    ["Vloerverwarming", ["vloerverwarming"]],
  ],
  Vasttapijt: [
    ["Materiaal", ["materiaal", "poolmateriaal"]],
    ["Structuur", ["structuur"]],
    ["Poolhoogte", ["poolhoogte", "effectieve pooldikte"]],
    ["Dikte", ["totale hoogte", "totale dikte"]],
    ["Vloerverwarming", ["vloerverwarming"]],
    ["Gebruik", ["residentieel gebruik", "residentiële gebruiksklasse"]],
  ],
  Tapijttegel: [
    ["Formaat", ["formaat"]],
    ["Materiaal", ["materiaal", "poolvezel"]],
    ["Dikte", ["totale dikte"]],
    ["Inhoud per doos", ["oppervlakte per doos"]],
    ["Gebruik", ["residentiële gebruiksklasse"]],
  ],
  Behang: [
    ["Materiaal", ["samenstelling"]],
    ["Aanbrengen", ["aanbrengen"]],
    ["Onderhoud", ["onderhoud"]],
    ["Geschikt voor", ["geschikt voor"]],
  ],
  Fotobehang: [
    ["Afmetingen", ["afmetingen"]],
    ["Materiaal", ["samenstelling"]],
    ["Aanbrengen", ["aanbrengen"]],
    ["Geschikt voor", ["geschikt voor"]],
  ],
  Vloerkleed: [
    ["Materiaal", ["poolmateriaal", "samenstelling", "materiaal"]],
    ["Poolhoogte", ["poolhoogte"]],
    ["Hoogte", ["hoogte"]],
    ["Gebruik", ["gebruik"]],
    ["Vloerverwarming", ["vloerverwarming"]],
    ["Wassen", ["wasvoorschriften"]],
  ],
  Gordijnstof: [
    ["Stofbreedte", ["stofbreedte"]],
    ["Lichtdoorlatendheid", ["transparantie", "dichtheid"]],
    ["Samenstelling", ["samenstelling", "materiaal"]],
    ["Patroon (b × h)", ["rapport (b × h)"]],
    ["Vouwgordijn", ["geschikt voor vouwgordijnen"]],
    ["Onderhoud", ["onderhoud"]],
  ],
};
FEITEN.Wanddecoratie = FEITEN.Fotobehang;

/** Schrijfwijze gelijktrekken: "0,15mm" → "0,15 mm", "10 x 47cm" → "10 × 47 cm". De waarde zelf blijft. */
const netjes = (s: string) => {
  const t = s
    .trim()
    .replace(/(\d)\s*(mm|cm|m²|m)(?![a-zà-ÿ²])/gi, "$1\u00a0$2")
    .replace(/(\d(?:\u00a0c?m)?)\s*x\s*(?=\d)/g, "$1 × ");
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** De woorden van de leverancier → wat de klant leest, dezelfde als in de filter. */
function klantwoord(label: string, waarde: string): string {
  if (label === "Aanbrengen") {
    if (/^(wand|muur) inlijmen$/i.test(waarde)) return "Lijm op de muur";
    if (/^behang inlijmen$/i.test(waarde)) return "Lijm op het behang";
    if (/^zelfklevend/i.test(waarde)) return "Zelfklevend, zonder lijm";
  }
  if (label === "Lichtdoorlatendheid") {
    if (/black[\s-]?out/i.test(waarde)) return "Verduisterend (black-out)";
    if (/dim[\s-]?out/i.test(waarde)) return "Lichtdempend (dim-out)";
    if (/semi|inbetween/i.test(waarde)) return "Lichtdoorlatend";
  }
  if (label === "Geschikt voor") return waarde.replace(/\bhal\b/gi, "inkom").replace(/\bwoonkamer\b/gi, "living");
  return waarde;
}

/** De afmeting die de leverancier geeft als er geen rolmaat is ("2,65 × 3,60 m" bij een muurbeeld). */
export const vasteMaat = (p: Product): string | undefined => {
  const waarde = p.dimensions.find((s) => s.label === "Afmeting")?.value;
  return waarde && netjes(waarde);
};

/** Lange woorden krijgen een zacht koppelteken: op een smalle gsm breken ze dan netjes af. */
const LANG_WOORD = /(?<=^Licht)(?=doorlatendheid$)|(?<=^Lichtdoorlatend)(?=heid$)|(?<=^Vloer)(?=verwarming$)|(?<=^Fabrieks)(?=garantie$)|(?<=\bmachine)(?=wasbaar)/gi;

/** De feiten die een klant nodig heeft om te kiezen. Enkel wat in de productgegevens staat. */
export function feitenVan(p: Product): Spec[] {
  const type = p.facets.type?.[0] ?? "";
  const alle = [...p.specs, ...p.dimensions];
  const uit: Spec[] = [];
  if (p.rol?.soort === "vloer" && p.rol.breedtes.length) uit.push({ label: "Rolbreedte", value: breedtesTekst(p.rol.breedtes) });
  if (p.rol?.soort === "behang") {
    if (p.rol.breedteCm && p.rol.lengteCm) uit.push({ label: "Rolmaat", value: `${maatTekst(p.rol.breedteCm)} × ${maatTekst(p.rol.lengteCm)}` });
    else if (vasteMaat(p)) uit.push({ label: "Afmeting", value: vasteMaat(p)! });
    const herhaling = p.rol.herhalingCm ? `herhaalt om de ${maatTekst(p.rol.herhalingCm)}` : undefined;
    const patroon = [p.rol.aansluiting === "vrij" ? "vrij aan te sluiten" : p.rol.aansluiting === "recht" ? "sluit recht aan" : p.rol.aansluiting === "verspringend" ? "verspringt per baan" : p.rol.aansluiting, herhaling].filter(Boolean).join(", ");
    if (patroon) uit.push({ label: "Patroon", value: netjes(patroon) });
  }
  const lijst = FEITEN[type] ?? [];
  for (const [label, bronnen] of lijst) {
    const waarde = bronnen.map((b) => alle.find((s) => s.label.toLowerCase() === b)?.value).find((v) => v && !/^allover$/i.test(v));
    // "100 cm × –": de helft van een maat zegt niets.
    if (waarde && !/[×x]\s*[–-]\s*$|^\s*[–-]\s*[×x]/.test(waarde)) uit.push({ label, value: netjes(klantwoord(label, waarde.trim())) });
  }
  if (!lijst.length) uit.push(...alle.filter((s) => !/^(merk|verkoopeenheid|collectie)$/i.test(s.label)).slice(0, 5));
  // De garantie staat enkel in de beschrijving, als garantie van de fabrikant. Zo blijft ze hier ook.
  const garantie = p.description.match(/(\S[^.\n]*?) geeft op deze vloer (\d+ jaar) fabrieksgarantie( bij residentieel gebruik)?/);
  if (garantie) uit.push({ label: "Fabrieksgarantie", value: `${garantie[2]} van ${garantie[1]}${garantie[3] ?? ""}` });
  return uit;
}

export function DitMoetUWeten({ product }: { product: Product }) {
  const feiten = feitenVan(product);
  if (feiten.length === 0) return null;
  return (
    <section aria-labelledby="weten-titel" className="rounded-[var(--radius-tile)] bg-cloud px-5 py-5 lg:px-7 lg:py-6">
      <h2 id="weten-titel" className="titel-sectie">
        Dit moet u weten
      </h2>
      {/* Grote letters in de browser: de waarde komt onder het label (rem volgt die letter). */}
      <dl className="mt-3 grid grid-cols-[fit-content(38%)_minmax(0,1fr)] gap-x-4 gap-y-2 text-base sm:grid-cols-[9.375rem_minmax(0,1fr)] max-[18rem]:grid-cols-1 max-[18rem]:gap-y-0 max-[18rem]:[&_dd]:mb-2">
        {feiten.map((f) => (
          <div key={f.label} className="contents">
            <dt className="text-ink-60 break-words">{f.label.replace(LANG_WOORD, "\u00ad")}</dt>
            <dd className="hyphens-auto break-words">{f.value.replace(LANG_WOORD, "\u00ad")}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
