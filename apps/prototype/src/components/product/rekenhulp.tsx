"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { REKENHULP } from "@/data/rekenhulp";
import { maatTekst, stukLengteCm, stukTekst, type BehangUitkomst, type VloerUitkomst } from "@/lib/catalog/rol";
import { formatMoney } from "@/lib/catalog/product";
import { SITE } from "@/lib/site/config";
import { STREEK } from "@/lib/site/teksten";
import { Icon } from "@/components/ui/icon";
import { hoeveelheid, maatInVeld, maatUitVeld } from "./keuze";

/**
 * De rekenhulp op de productpagina: van kamer of muur naar rolbreedte en hoeveelheid. Het rekenwerk
 * zit in lib/catalog/rol.ts; wat de klant intikt, bewaart ProductView, want ook de hoofdknop en de
 * koopbalk volgen de uitkomst. Op een gsm een dichte rij, vanaf 1024 px altijd open.
 */
function Kader({ kader, titel, begintOpen = false, children }: { kader: RefObject<HTMLElement | null>; titel: string; begintOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(begintOpen);
  const id = useId();
  return (
    <section ref={kader} aria-label="Rekenhulp" className="mt-5">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={id}
        className="flex min-h-12 w-full items-center justify-between gap-3 rounded-[var(--radius-field)] border border-line-strong px-3.5 py-2.5 text-left text-base lg:hidden"
      >
        <span>
          Hoeveel hebt u nodig? <b className="font-semibold">Reken het uit</b>
        </span>
        <Icon name={open ? "minus" : "plus"} size={20} className="shrink-0" />
      </button>
      <div id={id} className={`rounded-[var(--radius-tile)] bg-sand px-5 py-4 max-lg:mt-2 max-lg:px-4 ${open ? "" : "max-lg:hidden"}`}>
        <h2 className="text-lg font-semibold">{titel}</h2>
        {children}
      </div>
    </section>
  );
}

function MaatVeld({ label, eenheid, voorbeeld, waarde, onChange }: { label: string; eenheid: "m" | "cm"; voorbeeld: string; waarde: string; onChange: (tekst: string) => void }) {
  const id = useId();
  const [verlaten, setVerlaten] = useState(false);
  const cm = maatUitVeld(waarde, eenheid);
  const fout = verlaten && waarde.trim() !== "" && cm === null;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[max(15px,var(--klein))] font-semibold">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder={voorbeeld}
          value={waarde}
          onChange={(e) => {
            setVerlaten(false);
            onChange(e.target.value);
          }}
          onBlur={(e) => {
            setVerlaten(true);
            // Wat de rekenhulp begreep, staat er na het invullen ook: "420" wordt "4,20".
            const begrepen = maatUitVeld(e.target.value, eenheid);
            if (begrepen !== null && maatInVeld(begrepen, eenheid) !== e.target.value) onChange(maatInVeld(begrepen, eenheid));
          }}
          aria-invalid={fout || undefined}
          aria-describedby={fout ? `${id}-fout` : undefined}
          className={`field pr-12 ${fout ? "border-2 border-brand-dark" : ""}`}
        />
        <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-klein text-ink-60">
          {eenheid}
        </span>
      </div>
      {fout && (
        <p id={`${id}-fout`} className="mt-1 text-klein font-medium text-brand-dark">
          Vul een maat in, zoals {voorbeeld.replace(/^bv\. /, "")}.
        </p>
      )}
    </div>
  );
}

/**
 * Maten die de klant op een trage verbinding al intikte vóór de scripts er waren (lib/site/vroeg.ts). Beide velden
 * samen, want ze zitten in één keuze. Is hij al uit het veld, dan komt de maat er meteen netjes te staan.
 */
function useVroegeMaten(maten: Maten, eenheid: "m" | "cm", onMaten: (m: Maten) => void) {
  const kader = useRef<HTMLElement>(null);
  const bijStart = useEffectEvent(() => {
    const [a = "", b = ""] = [...(kader.current?.querySelectorAll("input") ?? [])].map((el) => {
      const cm = el === document.activeElement ? null : maatUitVeld(el.value, eenheid);
      return cm === null ? el.value : maatInVeld(cm, eenheid);
    });
    if (a !== maten.a || b !== maten.b) onMaten({ a, b });
  });
  useEffect(() => bijStart(), []);
  return kader;
}

/** Het telefoonnummer als link, in een zin. */
const Bel = () => (
  <a href={SITE.phone.href} className="whitespace-nowrap font-medium underline underline-offset-2">
    {SITE.phone.display}
  </a>
);

const vak = "mt-3 rounded-[var(--radius-field)] bg-white p-4 text-[max(15px,var(--klein))]";

/** Het stuk van de rol met de kamer erop, op schaal. */
function Tekening({ uitkomst, lengteCm, breedteCm }: { uitkomst: Extract<VloerUitkomst, { soort: "past" }>; lengteCm: number; breedteCm: number }) {
  const lang = stukLengteCm(uitkomst.m2, uitkomst.breedteCm);
  const [dwars, langs] = uitkomst.gedraaid ? [lengteCm, breedteCm] : [breedteCm, lengteCm];
  const schaal = Math.min(116 / uitkomst.breedteCm, 124 / lang);
  const [w, h, kw, kh] = [uitkomst.breedteCm * schaal, lang * schaal, dwars * schaal, langs * schaal];
  const [x, y] = [(120 - w) / 2, (128 - h) / 2];
  const past = kw > 66 && kh > 16;
  return (
    <svg viewBox="0 0 120 128" className="w-[84px] shrink-0 sm:w-[120px]" role="img" aria-label={`Uw kamer van ${maatTekst(lengteCm)} op ${maatTekst(breedteCm)}, op een stuk van ${stukTekst(uitkomst.m2, uitkomst.breedteCm)}`}>
      <rect x={x} y={y} width={w} height={h} className="fill-sand-2 stroke-ink" strokeWidth="2" />
      <rect x={x + (w - kw) / 2} y={y + (h - kh) / 2} width={kw} height={kh} className="fill-white stroke-brand-dark" strokeWidth="2" strokeDasharray="5 4" />
      {past && (
        <text x="60" y="68" fontSize="13" textAnchor="middle">
          uw kamer
        </text>
      )}
    </svg>
  );
}

export type Maten = { a: string; b: string };

export function VloerRekenhulp({
  maten,
  onMaten,
  uitkomst,
  bedrag,
  ingevuld,
  kiestBreedte,
  teSmalCm,
  onNeemOver,
  opmetingHref,
}: {
  maten: Maten;
  onMaten: (m: Maten) => void;
  uitkomst: VloerUitkomst | null;
  /** Prijs van het berekende stuk. */
  bedrag: number | null;
  /** De pagina staat al op deze breedte en hoeveelheid; null = meer dan online te bestellen is, dan valt er niets over te nemen. */
  ingevuld: boolean | null;
  /** De uitkomst vraagt een andere breedte dan de gekozen: de knop noemt ze. */
  kiestBreedte: boolean;
  /** De rol die de klant koos, als zijn kamer er niet op past. */
  teSmalCm?: number;
  onNeemOver: () => void;
  opmetingHref: string;
}) {
  const l = maatUitVeld(maten.a, "m");
  const b = maatUitVeld(maten.b, "m");
  const kader = useVroegeMaten(maten, "m", onMaten);
  return (
    // Draait de klant zijn tablet, dan verhuist de rekenhulp: met maten erin blijft ze open.
    <Kader kader={kader} titel="Hoe groot is uw kamer?" begintOpen={maten.a !== "" || maten.b !== ""}>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <MaatVeld label="Lengte" eenheid="m" voorbeeld="bv. 4,20" waarde={maten.a} onChange={(a) => onMaten({ ...maten, a })} />
        <MaatVeld label="Breedte" eenheid="m" voorbeeld="bv. 3,60" waarde={maten.b} onChange={(x) => onMaten({ ...maten, b: x })} />
      </div>
      <div role="status">
        {uitkomst?.soort === "past" && l && b && (
          <div className={`${vak} flex items-center gap-4`}>
            <Tekening uitkomst={uitkomst} lengteCm={l} breedteCm={b} />
            <p>
              {teSmalCm && <b className="block font-semibold">De rol van {maatTekst(teSmalCm)} die u koos, is te smal voor uw kamer.</b>}
              <b className="font-semibold">{hoeveelheid(uitkomst.m2, "m2")}</b>: een stuk van {stukTekst(uitkomst.m2, uitkomst.breedteCm)}, zonder naad. Daar zit {REKENHULP.vloerMargeCm} cm snijmarge in,
              op de lengte en op de breedte.
              {bedrag !== null && <b className="block font-semibold">{formatMoney(bedrag)}</b>}
            </p>
          </div>
        )}
        {uitkomst?.soort === "naad" && (
          <p className="mt-3 rounded-[var(--radius-field)] border-2 border-brand-dark bg-white p-4 text-[max(15px,var(--klein))]">
            {l && b && Math.min(l, b) <= uitkomst.breedste ? (
              <>
                <b className="font-semibold">
                  Met {REKENHULP.vloerMargeCm} cm snijmarge erbij is de rol van {maatTekst(uitkomst.breedste)} net te smal voor uw kamer.
                </b>{" "}
                Bel ons voor u bestelt: <Bel />. Dan bekijken wij of de rol breed genoeg is.
              </>
            ) : (
              <>
                <b className="font-semibold">Uw kamer is breder dan de rol.</b> De breedste rol is {maatTekst(uitkomst.breedste)}. Bel ons op <Bel /> of{" "}
                <Link href={opmetingHref} className="font-medium underline underline-offset-2">
                  laat gratis opmeten
                </Link>{" "}
                {STREEK}.
              </>
            )}
          </p>
        )}
      </div>
      {uitkomst?.soort === "past" && (
        <NeemOver ingevuld={ingevuld} onClick={onNeemOver}>
          {kiestBreedte ? `Kies ${maatTekst(uitkomst.breedteCm)} breed en ${hoeveelheid(uitkomst.m2, "m2")}` : `Kies ${hoeveelheid(uitkomst.m2, "m2")}`}
        </NeemOver>
      )}
    </Kader>
  );
}

export function BehangRekenhulp({
  maten,
  onMaten,
  uitkomst,
  bedrag,
  ingevuld,
  onNeemOver,
}: {
  maten: Maten;
  onMaten: (m: Maten) => void;
  uitkomst: BehangUitkomst | null;
  bedrag: number | null;
  ingevuld: boolean | null;
  onNeemOver: () => void;
}) {
  const teHoog = !uitkomst && maatUitVeld(maten.a, "cm") !== null && maatUitVeld(maten.b, "cm") !== null;
  const kader = useVroegeMaten(maten, "cm", onMaten);
  return (
    <Kader kader={kader} titel="Hoeveel rollen hebt u nodig?">
      <div className="mt-3 grid grid-cols-2 gap-3">
        <MaatVeld label="Breedte muur" eenheid="cm" voorbeeld="bv. 490" waarde={maten.a} onChange={(a) => onMaten({ ...maten, a })} />
        <MaatVeld label="Hoogte muur" eenheid="cm" voorbeeld="bv. 260" waarde={maten.b} onChange={(b) => onMaten({ ...maten, b })} />
      </div>
      <div role="status">
        {uitkomst ? (
          <p className={vak}>
            <b className="font-semibold">{hoeveelheid(uitkomst.rollen, "rol")}</b>: u hebt {uitkomst.banen} {uitkomst.banen === 1 ? "baan" : "banen"} nodig en u haalt er {uitkomst.banenPerRol} uit een rol. Per baan rekenen
            wij {REKENHULP.behangMargeCm} cm snijmarge.
            {bedrag !== null && <b className="block font-semibold">Samen {formatMoney(bedrag)}</b>}
          </p>
        ) : teHoog ? (
          <p className={vak}>
            Bij dit behang kunnen wij het aantal rollen hier niet berekenen. Bel ons met de breedte en de hoogte van uw muur, dan rekenen wij het uit: <Bel />.
          </p>
        ) : null}
      </div>
      {uitkomst && (
        <NeemOver ingevuld={ingevuld} onClick={onNeemOver}>
          Kies {hoeveelheid(uitkomst.rollen, "rol")}
        </NeemOver>
      )}
      <p className="mt-3 text-klein">Trek ramen en deuren niet af.</p>
    </Kader>
  );
}

function NeemOver({ ingevuld, onClick, children }: { ingevuld: boolean | null; onClick: () => void; children: ReactNode }) {
  if (ingevuld === null) return null;
  return ingevuld ? (
    <p className="mt-3 flex min-h-12 items-center gap-2 text-[max(15px,var(--klein))] font-medium">
      <Icon name="check" size={20} className="shrink-0" /> Dit is nu voor u ingevuld.
    </p>
  ) : (
    <button type="button" onClick={onClick} className="btn btn-outline mt-3 w-full whitespace-normal">
      {children}
    </button>
  );
}
