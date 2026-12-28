/**
 * Alles wat op een rol zit: vinyl en vasttapijt (per m² van een rol van 2 tot 5 m breed) en behang
 * (per rol van bv. 53 cm × 10,05 m). Puur rekenwerk, zonder React: de server vult `Product.rol`
 * (shopify-adapter.ts), de productpagina, de lade, de mand en de verlanglijst rekenen ermee.
 *
 * Eén regel geldt overal: nooit in het nadeel van de klant afronden. Een hoeveelheid gaat naar
 * boven, een lengte die we beloven gaat naar beneden (op de centimeter).
 */

/** Rolgoed per m² of een rol behang. Ontbreekt dit op een product, dan komt het niet van een rol. */
export type RolInfo =
  | {
      soort: "vloer";
      /** Naam van de optie waarin de klant de breedte kiest ("Breedte"). Zonder: er valt niets te kiezen. */
      optie?: string;
      /** Alle rolbreedtes in cm, van smal naar breed. Leeg = niet bekend: de site zegt dan dat Brunic het navraagt. */
      breedtes: number[];
    }
  | {
      soort: "behang";
      /** Leeg = rolmaat niet bekend. */
      breedteCm?: number;
      lengteCm?: number;
      /** Hoe het patroon aansluit. Enkel bij "recht" en "vrij" mag de rekenhulp een aantal geven. */
      aansluiting?: "recht" | "vrij" | "verspringend";
      herhalingCm?: number;
    };


const getal = (s: string) => Number(s.replace(",", "."));
const naarCm = (n: number, eenheid: string | undefined) => Math.round((eenheid === "m" ? n * 100 : eenheid === "mm" ? n / 10 : n) * 10) / 10;

/** "4 m" → 400 · "400 cm" → 400. */
export function breedteInCm(tekst: string): number | undefined {
  const m = tekst.match(/(\d+(?:[.,]\d+)?)\s*(mm|cm|m)\b/i);
  if (!m) return undefined;
  const cm = Math.round(naarCm(getal(m[1]), m[2].toLowerCase()));
  return cm >= 50 ? cm : undefined;
}

/** "3m, 4 m, 5 m", "2, 3 en 4 m", "4m en 3m", "400 cm" → [200, 300, 400]. */
export function breedtesUitTekst(tekst: string): number[] {
  const eenheid = tekst.match(/\d\s*(cm|m)\b/i)?.[1]?.toLowerCase();
  if (!eenheid) return [];
  const uit = new Set<number>();
  for (const m of tekst.matchAll(/\d+(?:[.,]\d+)?/g)) {
    const cm = Math.round(naarCm(getal(m[0]), eenheid));
    // Een rol vloerbekleding is minstens 1 m breed: kleinere getallen horen bij een tegel of een strook.
    if (cm >= 100 && cm <= 600) uit.add(cm);
  }
  return [...uit].sort((a, b) => a - b);
}

/** "53 cm x 10,05 m", "53 x 300 cm", "10,05 m × 0,53 m" → { breedteCm: 53, lengteCm: 1005 }. */
export function rolmaatUitTekst(tekst: string): { breedteCm: number; lengteCm: number } | undefined {
  const m = tekst.match(/(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?\s*[×x]\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|m)\b/i);
  if (!m) return undefined;
  const tweede = m[4].toLowerCase();
  const a = naarCm(getal(m[1]), (m[2] ?? tweede).toLowerCase());
  const b = naarCm(getal(m[3]), tweede);
  const [breedteCm, lengteCm] = a < b ? [a, b] : [b, a];
  // Een rol is minstens dubbel zo lang als breed en hoogstens 1,5 m breed; anders is het een paneel.
  return breedteCm > 0 && breedteCm <= 150 && lengteCm >= breedteCm * 2 ? { breedteCm, lengteCm } : undefined;
}

const nl = (n: number, decimalen = 0) => n.toLocaleString("nl-BE", { minimumFractionDigits: decimalen, maximumFractionDigits: 2, useGrouping: false });

/** 400 → "4 m" · 366 → "3,66 m" · 53 → "53 cm". */
export function maatTekst(cm: number): string {
  if (cm < 100) return `${nl(cm)}\u00a0cm`;
  return cm % 100 === 0 ? `${nl(cm / 100)}\u00a0m` : `${nl(cm / 100, 2)}\u00a0m`;
}

/** [200, 300, 400] → "2, 3 of 4 m". */
export function breedtesTekst(breedtes: number[], voegwoord: "of" | "en" = "of"): string {
  if (breedtes.length === 0) return "";
  if (breedtes.length === 1) return maatTekst(breedtes[0]);
  const m = breedtes.map((b) => nl(b / 100));
  return `${m.slice(0, -1).join(", ")} ${voegwoord} ${m.at(-1)}\u00a0m`;
}

/** Lengte in cm van het stuk dat de klant krijgt, naar beneden afgerond: 17 m² van 3 m → 566 cm. */
export function stukLengteCm(m2: number, breedteCm: number): number {
  return Math.floor((m2 * 10000) / breedteCm + 1e-6);
}

/** "4 m breed en 4,50 m lang" (voor een zin met "een stuk van"). */
export function stukTekst(m2: number, breedteCm: number): string {
  return `${maatTekst(breedteCm)} breed en ${maatTekst(stukLengteCm(m2, breedteCm))} lang`;
}

/** Korte vorm voor de mand: "4 × 4,50 m". */
export function stukKort(m2: number, breedteCm: number): string {
  const l = stukLengteCm(m2, breedteCm);
  const kaal = (cm: number) => nl(cm / 100, cm % 100 === 0 ? 0 : 2);
  return `${kaal(breedteCm)} × ${kaal(l)}\u00a0m`;
}

/**
 * De raad na "18 m² = een stuk van …". Enkel wie een bredere rol kán kiezen, leest dat hij er een
 * moet kiezen; op de breedste (of enige) rol is het antwoord bellen of laten opmeten.
 */
export function stukRaad(breedteCm: number, breedtes: number[]): { breder: "kies" | "bel"; breedste: boolean } {
  const breedste = breedteCm >= Math.max(...breedtes, 0);
  return { breder: breedste ? "bel" : "kies", breedste };
}

/** Banen uit één rol bij een muurhoogte, zonder snijverlies en patroon: "hoogstens". */
export function banenHoogstens(rolLengteCm: number, muurHoogteCm: number): number {
  return Math.floor(rolLengteCm / muurHoogteCm);
}

/* ---------------- rekenhulp ---------------- */

/** Een prijs per m² van een rol: de kleinste hoeveelheid waarmee de kamer in één stuk past, of een naad. */
export type VloerUitkomst =
  | { soort: "past"; breedteCm: number; m2: number; lengteNodigCm: number; gedraaid: boolean }
  /** Geen enkele rol is breed genoeg: er komt een naad, dat is vakwerk. Bewust geen hoeveelheid. */
  | { soort: "naad"; breedste: number };

/**
 * @param lengteCm de langste kant van de kamer, @param breedteCm de andere kant (volgorde maakt niet uit).
 * @param margeCm snijmarge die er per richting in totaal bij komt.
 */
export function rekenVloer(lengteCm: number, breedteCm: number, breedtes: number[], margeCm: number): VloerUitkomst | null {
  if (!(lengteCm > 0) || !(breedteCm > 0) || breedtes.length === 0) return null;
  const l = lengteCm + margeCm;
  const b = breedteCm + margeCm;
  let beste: Extract<VloerUitkomst, { soort: "past" }> | null = null;
  for (const rol of [...breedtes].sort((x, y) => x - y)) {
    // Eerst zoals ingevuld (de lengte loopt mee met de rol), dan een kwartslag gedraaid.
    for (const [dwars, langs, gedraaid] of [
      [b, l, false],
      [l, b, true],
    ] as const) {
      if (dwars > rol + 1e-6) continue;
      const m2 = Math.ceil((rol * langs) / 10000 - 1e-6);
      if (!beste || m2 < beste.m2) beste = { soort: "past", breedteCm: rol, m2, lengteNodigCm: langs, gedraaid };
    }
  }
  return beste ?? { soort: "naad", breedste: Math.max(...breedtes) };
}

/**
 * De kamer past net op de rol, maar niet met de snijmarge erbij, en de klant bestelt ze toch: de m²
 * voor die kamer. De marge zit dan enkel in de lengte, want in de breedte is er geen plaats voor.
 * `null` als de kamer ook zonder marge niet past: dan bestaat er geen hoeveelheid die klopt.
 */
export function rekenZonderMarge(lengteCm: number, breedteCm: number, rolCm: number, margeCm: number): number | null {
  if (!(lengteCm > 0) || !(breedteCm > 0)) return null;
  const langs = [
    [breedteCm, lengteCm],
    [lengteCm, breedteCm],
  ].flatMap(([dwars, l]) => (dwars <= rolCm + 1e-6 ? [l + margeCm] : []));
  return langs.length ? Math.ceil((rolCm * Math.min(...langs)) / 10000 - 1e-6) : null;
}

export type BehangUitkomst = { banen: number; banenPerRol: number; rollen: number };

/**
 * Aantal rollen per baan gerekend, niet per m² (dat komt te laag uit). Enkel voor een recht of vrij
 * patroon met bekende rolmaat; bij een verspringend patroon geeft dit `null`.
 */
export function rekenBehang(rol: Extract<RolInfo, { soort: "behang" }>, muurBreedteCm: number, muurHoogteCm: number, margeCm: number): BehangUitkomst | null {
  if (!rol.breedteCm || !rol.lengteCm || !(muurBreedteCm > 0) || !(muurHoogteCm > 0)) return null;
  if (rol.aansluiting !== "recht" && rol.aansluiting !== "vrij") return null;
  if (rol.aansluiting === "recht" && !rol.herhalingCm) return null;
  let baan = muurHoogteCm + margeCm;
  if (rol.aansluiting === "recht" && rol.herhalingCm) baan = Math.ceil(baan / rol.herhalingCm - 1e-6) * rol.herhalingCm;
  const banenPerRol = Math.floor(rol.lengteCm / baan + 1e-6);
  if (banenPerRol < 1) return null;
  const banen = Math.ceil(muurBreedteCm / rol.breedteCm - 1e-6);
  return { banen, banenPerRol, rollen: Math.ceil(banen / banenPerRol) };
}

/** "Een rol is 53 cm breed …": enkel met een bekende rolmaat, anders undefined. */
export function rolZin(rol: Extract<RolInfo, { soort: "behang" }>, muurHoogteCm = 260): string | undefined {
  if (!rol.breedteCm || !rol.lengteCm) return undefined;
  const maat = `Een rol is ${maatTekst(rol.breedteCm)} breed en ${maatTekst(rol.lengteCm)} lang.`;
  const banen = banenHoogstens(rol.lengteCm, muurHoogteCm);
  if (banen < 1) return maat;
  return `${maat} Bij een muur van ${maatTekst(muurHoogteCm)} hoog haalt u er hoogstens ${banen} ${banen === 1 ? "baan" : "banen"} uit, samen ${maatTekst(banen * rol.breedteCm)} breed.`;
}
