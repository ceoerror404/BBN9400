"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { QuantityRule, SalesUnit } from "@/lib/catalog/types";
import { formatQuantity, UNIT_NAME } from "@/lib/catalog/product";
import { useVroegGetypt } from "@/lib/site/vroeg";
import { Icon } from "@/components/ui/icon";
import { clampQuantity, leesAantal } from "./aantal";

export { clampQuantity };

/**
 * Tekstveld: de invoer blijft lokaal tijdens het typen en wordt pas bij verlaten gecorrigeerd naar
 * min/stap/max. Een leeg of onleesbaar veld verandert niets: het aantal van vóór het typen komt terug.
 * Wijzigt het aantal elders (een ander tabblad, een wijziging die mislukt), dan volgt het veld, maar nooit
 * tussen twee toetsen: een volgend cijfer zou anders achter het nieuwe aantal belanden.
 * Komma en punt zijn allebei geldig als decimaalteken.
 */
function DecimalField({
  id,
  value,
  rule,
  onChange,
  onAfgerond,
  className = "w-14",
}: {
  id: string;
  value: number;
  rule: QuantityRule;
  onChange: (q: number) => void;
  onAfgerond?: (ingevuld: number, wordt: number) => void;
  className?: string;
}) {
  /** De tekst zolang de klant typt; null = het veld toont `value`. Enkel de cursor in het veld zetten telt niet als typen. */
  const [draft, setDraft] = useState<string | null>(null);
  const typt = draft !== null;
  /** Het aantal bij het begin van het typen. Wie "18" wist met de backspace, gaf onderweg "1" door. */
  const ervoor = useRef(value);
  /** Wat de klant bij dit typen het laatst doorgaf; null = nog niets. */
  const gegeven = useRef<number | null>(null);
  const veld = useRef<HTMLInputElement>(null);
  // Safari laat de cursor in het veld staan als de klant op een knop klikt. Ook dan is het typen gedaan.
  // Bij het indrukken, niet bij het loslaten: wie het aantal met de muis selecteert, laat vaak naast het veld los.
  // Een klik van spraakbediening of een schermlezer (detail 0) heeft geen indrukken.
  useEffect(() => {
    if (!typt) return;
    const elders = (e: MouseEvent) => {
      if (e.target !== veld.current && (e.type === "mousedown" || e.detail === 0)) veld.current?.blur();
    };
    document.addEventListener("mousedown", elders, true);
    document.addEventListener("click", elders, true);
    return () => {
      document.removeEventListener("mousedown", elders, true);
      document.removeEventListener("click", elders, true);
    };
  }, [typt]);

  const typ = (tekst: string) => {
    if (!typt) {
      ervoor.current = value;
      gegeven.current = null;
    }
    setDraft(tekst);
    const n = leesAantal(tekst);
    if (n === null) return;
    const wordt = clampQuantity(n, rule);
    gegeven.current = wordt;
    onChange(wordt);
    // Ook tijdens het typen: verschijnt de uitleg pas bij het verlaten, dan schuift de knop weg onder een klik.
    onAfgerond?.(n, wordt);
  };
  /** De klant is klaar met typen: het veld toont weer wat er echt in de mand zit. */
  const rondAf = (tekst: string) => {
    setDraft(null);
    const n = leesAantal(tekst);
    // Onleesbaar: een tussenstand die al doorging, wordt weer het aantal van ervoor. Leesbaar: enkel nog eens
    // doorgeven als het intussen mislukte, zodat de kassa krijgt wat er in het veld staat.
    const wordt = n !== null ? clampQuantity(n, rule) : value === gegeven.current ? ervoor.current : value;
    if (wordt !== value) onChange(wordt);
  };
  useVroegGetypt(veld, formatQuantity(value), (tekst, klaar) => {
    typ(tekst);
    if (!klaar) return;
    setDraft(null);
    if (leesAantal(tekst) === null && veld.current) veld.current.value = formatQuantity(value);
  });

  return (
    <input
      ref={veld}
      id={id}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={draft ?? formatQuantity(value)}
      onChange={(e) => typ(e.target.value)}
      onBlur={(e) => {
        if (typt) rondAf(e.target.value);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      className={`h-full bg-transparent text-center text-[max(15px,var(--klein))] ${className}`}
    />
  );
}

/** `erbij` is er enkel bij − en +: het verschil met wat er stond. Een ingetikt aantal is vast. */
type BijWijziging = (q: number, erbij?: number) => void;

/** Eén keer − of +. Op de grens gebeurt er niets, behalve dat + op het maximum gemeld wordt. */
function stap(richting: 1 | -1, value: number, rule: QuantityRule, onChange: BijWijziging, onMaximum?: (max: number) => void) {
  const max = rule.max ?? Number.POSITIVE_INFINITY;
  const opGrens = richting === 1 ? value >= max : value <= rule.min;
  const q = opGrens ? value : clampQuantity(value + richting * rule.step, rule);
  if (!opGrens) onChange(q, q - value);
  if (richting === 1 && q >= max) onMaximum?.(max);
}

/**
 * Compacte −/+ voor een regel in het winkelmandpaneel: alle eenheden, in stappen van de
 * productregel. Bewust zonder invoerveld: op een telefoon schuift er dan geen toetsenbord over
 * de knoppen onderaan. Een knop op zijn grens blijft focusbaar (aria-disabled), zodat wie met
 * het toetsenbord tot het minimum klikt zijn plek niet verliest.
 */
export function QuantityStepper({
  unit,
  rule,
  value,
  onChange,
  onMaximum,
  naam,
}: {
  unit: SalesUnit;
  rule: QuantityRule;
  value: number;
  onChange: BijWijziging;
  /** Met + op het maximum gekomen, of er nog eens op gedrukt; na `onChange`. */
  onMaximum?: (max: number) => void;
  /** Productnaam, voor de labels van de knoppen. */
  naam: string;
}) {
  const opMin = value <= rule.min;
  const opMax = rule.max !== undefined && value >= rule.max;
  // Knoppen van 44 × 44 px (raakvlak op een telefoon); de rand van het kader komt daar nog bij.
  const knop = "flex size-11 items-center justify-center hover:bg-mist aria-disabled:cursor-not-allowed aria-disabled:text-ink-40 aria-disabled:hover:bg-transparent";
  return (
    <div role="group" aria-label={`Hoeveelheid: ${naam}`} className="inline-flex shrink-0 items-center rounded-[var(--radius-field)] border border-line-strong bg-white">
      <button
        type="button"
        onClick={() => stap(-1, value, rule, onChange)}
        aria-disabled={opMin}
        className={`${knop} rounded-l-[var(--radius-field)]`}
        aria-label={`${formatQuantity(rule.step)} ${UNIT_NAME[unit].short} minder`}
      >
        <Icon name="minus" size={18} />
      </button>
      {/* Vaste minimumbreedte: van 9 naar 10 verschuift de +-knop niet. */}
      <output className={`px-1 text-center text-[max(15px,var(--klein))] tabular-nums ${unit === "stuk" ? "min-w-9" : "min-w-16"}`}>
        <span className="sr-only">Hoeveelheid: </span>
        {formatQuantity(value)}
        {unit !== "stuk" && <span className="ml-1 text-klein text-ink-60">{unit === "rol" ? UNIT_NAME.rol[value === 1 ? "one" : "many"] : UNIT_NAME[unit].short}</span>}
      </output>
      <button
        type="button"
        onClick={() => stap(1, value, rule, onChange, onMaximum)}
        aria-disabled={opMax}
        className={`${knop} rounded-r-[var(--radius-field)]`}
        aria-label={`${formatQuantity(rule.step)} ${UNIT_NAME[unit].short} meer`}
      >
        <Icon name="plus" size={18} />
      </button>
    </div>
  );
}

/**
 * Hoeveelheid kiezen in de verkoopeenheid: −/+ met een invoerveld en de eenheid erbij
 * ("− 4 rollen +"). Stap, minimum en maximum komen uit de productregel.
 */
export function QuantityInput({
  unit,
  rule,
  value,
  onChange,
  onAfgerond,
}: {
  unit: SalesUnit;
  rule: QuantityRule;
  value: number;
  onChange: BijWijziging;
  /**
   * Na `onChange`, tijdens het typen en bij het verlaten van het veld: wat de klant intikte en wat het werd.
   * Gelijk = er is niets afgerond. Ook met + op het maximum: dan is het eerste getal één stap te veel.
   */
  onAfgerond?: (ingevuld: number, wordt: number) => void;
}) {
  const id = useId();
  const decimal = unit === "meter" || unit === "m2";

  const opMin = value <= rule.min;
  const opMax = rule.max !== undefined && value >= rule.max;
  // Op de grens aria-disabled, niet disabled: de knop houdt de focus.
  const knop = "flex h-full w-11 items-center justify-center hover:bg-mist aria-disabled:cursor-not-allowed aria-disabled:text-ink-40 aria-disabled:hover:bg-transparent";
  return (
    <div className="flex h-12 shrink-0 items-center rounded-[var(--radius-field)] border border-line-strong bg-white">
      <button
        type="button"
        onClick={() => stap(-1, value, rule, onChange)}
        aria-disabled={opMin}
        className={`${knop} rounded-l-[var(--radius-field)]`}
        aria-label={`${formatQuantity(rule.step)} ${UNIT_NAME[unit].short} minder`}
      >
        <Icon name="minus" size={18} />
      </button>
      <label htmlFor={id} className="sr-only">
        Hoeveelheid in {UNIT_NAME[unit].many}
      </label>
      <DecimalField id={id} value={value} rule={rule} onChange={onChange} onAfgerond={onAfgerond} className={decimal ? "w-14" : "w-11"} />
      <span className="pr-1 text-klein text-ink-60" aria-hidden="true">
        {decimal ? UNIT_NAME[unit].short : value === 1 ? UNIT_NAME[unit].one : UNIT_NAME[unit].many}
      </span>
      <button
        type="button"
        onClick={() => stap(1, value, rule, onChange, (max) => onAfgerond?.(max + rule.step, max))}
        aria-disabled={opMax}
        className={`${knop} rounded-r-[var(--radius-field)]`}
        aria-label={`${formatQuantity(rule.step)} ${UNIT_NAME[unit].short} meer`}
      >
        <Icon name="plus" size={18} />
      </button>
    </div>
  );
}
