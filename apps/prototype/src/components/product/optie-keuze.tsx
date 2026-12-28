"use client";

import { type ReactNode } from "react";
import type { Product, ProductOption, Variant } from "@/lib/catalog/types";
import { bedragInZin } from "@/lib/site/verzending";
import { Price } from "@/components/catalog/price";
import { Drawer } from "@/components/ui/drawer";
import { Icon } from "@/components/ui/icon";
import { ImageSlot } from "@/components/ui/image-slot";
import { kleurNaam, openWaarden } from "./keuze";

/** Voor de waarde in kwestie: de uitvoering die de klant krijgt, en of ze bestaat met de andere keuzes. */
export type Aanbod = { variant?: Variant; past: boolean };

/** De gekozen knop in een thema met hoog contrast: schaduw en randkleur vallen daar weg. */
const CONTRAST_AAN = "forced-colors:forced-color-adjust-none forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]";

/** Kleurstalen open op de pagina. De naam van de gekozen kleur staat erboven. */
export function KleurKeuze({
  product,
  optie,
  gekozen,
  aanbod,
  onKies,
  onAlle,
}: {
  product: Product;
  optie: ProductOption;
  gekozen: string;
  aanbod: (waarde: string) => Aanbod;
  onKies: (waarde: string) => void;
  onAlle: () => void;
}) {
  const n = optie.values.length;
  const plaats = optie.values.findIndex((v) => v.value === gekozen);
  // Past alles niet, dan neemt het vakje "Alle 13" de laatste plaats in.
  const klassen = openWaarden(n, plaats, n > 5 ? 4 : 5, n > 8 ? 7 : 8);
  return (
    <div role="group" aria-labelledby="keuze-kleur">
      <p id="keuze-kleur" className="mb-2 text-base font-semibold">
        {kleurNaam(product, gekozen).voluit}
      </p>
      <ul role="list" className="flex flex-wrap gap-2.5">
        {optie.values.map((v, i) => {
          if (klassen[i] === null) return null;
          const aan = v.value === gekozen;
          const naam = kleurNaam(product, v.value).voluit;
          const uit = aanbod(v.value).variant?.availability === "uitverkocht";
          return (
            <li key={v.value} className={klassen[i] ?? ""}>
              <button
                type="button"
                onClick={() => onKies(v.value)}
                aria-pressed={aan}
                aria-label={uit ? `${naam}, uitverkocht` : naam}
                title={naam}
                // Met hoog contrast (Windows) houdt een staal zijn kleur en de ring van de keuze; een knop met tekst krijgt de keuzekleur van het systeem.
                className={`flex min-w-12 items-center justify-center rounded-[var(--radius-field)] border border-line-strong text-klein hover:border-ink ${v.swatch ? "size-12 forced-color-adjust-none" : `h-12 px-3 ${aan ? CONTRAST_AAN : ""}`} ${
                  aan ? "shadow-[0_0_0_2px_#fff,0_0_0_5px_var(--color-ink)]" : ""
                }`}
                style={v.swatch ? { background: v.swatch } : undefined}
              >
                {v.swatch ? null : v.value}
              </button>
            </li>
          );
        })}
        {n > 5 && (
          <li className={n > 8 ? "" : "md:hidden"}>
            <button
              type="button"
              onClick={onAlle}
              aria-haspopup="dialog"
              aria-label={`Alle ${n} kleuren bekijken`}
              className="flex size-12 flex-col items-center justify-center rounded-[var(--radius-field)] border border-line-strong text-klein font-semibold leading-tight hover:border-ink"
            >
              <span>Alle </span>
              <span>{n}</span>
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}

/** Maten of rolbreedtes als knoppen, met hun prijs erbij als die telt. */
export function KnopKeuze({
  optie,
  titel,
  gekozen,
  aanbod,
  metPrijs,
  andereKeuze,
  schrijf = (w) => w,
  nadruk = false,
  onKies,
  onAlle,
  alleTekst,
  children,
}: {
  optie: ProductOption;
  titel: string;
  /** Leeg = nog niets gekozen. */
  gekozen: string | undefined;
  aanbod: (waarde: string) => Aanbod;
  metPrijs: boolean;
  /** "kleur": waarom een knop niet te kiezen is. */
  andereKeuze: string;
  /** Hoe de waarde op de knop staat, als dat anders is dan in de gegevens ("400 cm" → "4 m"). */
  schrijf?: (waarde: string) => string;
  /** De klant tikte op "Kies uw rolbreedte": de keuze springt in het oog. */
  nadruk?: boolean;
  onKies: (waarde: string) => void;
  onAlle?: () => void;
  alleTekst?: string;
  children?: ReactNode;
}) {
  const n = optie.values.length;
  const plaats = optie.values.findIndex((v) => v.value === gekozen);
  const klassen = onAlle ? openWaarden(n, plaats, 4, 8) : optie.values.map(() => "");
  const smal = n <= 4 && optie.values.every((v) => v.value.length <= 8);
  const id = `keuze-${optie.name.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <div role="group" aria-labelledby={id} aria-describedby={children ? `${id}-uitleg` : undefined}>
      <p id={id} className="mb-2 text-base font-semibold">
        {titel}
      </p>
      <ul
        role="list"
        className={`grid gap-2 ${smal ? (n === 4 ? "grid-cols-4" : n === 2 ? "grid-cols-2" : "grid-cols-3") : "grid-cols-2 md:grid-cols-4 lg:grid-cols-2 xl:grid-cols-3"} ${
          nadruk ? "rounded-[var(--radius-field)] outline-2 outline-offset-4 outline-ink" : ""
        }`}
      >
        {optie.values.map((v, i) => {
          if (klassen[i] === null) return null;
          const { variant, past } = aanbod(v.value);
          const aan = v.value === gekozen;
          const uit = variant?.availability === "uitverkocht";
          const onder = !past ? `niet in deze ${andereKeuze}` : uit ? "uitverkocht" : metPrijs && variant?.price ? bedragInZin(variant.price.amount.amount) : null;
          return (
            <li key={v.value} className={klassen[i] ?? ""}>
              <button
                type="button"
                onClick={() => past && onKies(v.value)}
                aria-pressed={aan}
                aria-disabled={!past || undefined}
                className={`flex min-h-12 w-full flex-col justify-center rounded-[var(--radius-field)] border px-2.5 py-1.5 text-[max(15px,var(--klein))] leading-snug aria-disabled:cursor-not-allowed aria-disabled:border-line aria-disabled:text-ink-60 ${
                  smal ? "items-center text-center" : "text-left"
                } ${aan ? `border-ink font-semibold shadow-[inset_0_0_0_1.5px_var(--color-ink)] ${CONTRAST_AAN}` : "border-line-strong hover:border-ink"}`}
              >
                <span className="line-clamp-2">{schrijf(v.value)}</span>
                {onder && <span className={past && !uit ? "" : "text-klein font-normal"}>{onder}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {children && (
        <div id={`${id}-uitleg`} className="mt-3">
          {children}
        </div>
      )}
      {onAlle && n > 4 && (
        <button
          type="button"
          onClick={onAlle}
          aria-haspopup="dialog"
          className={`min-h-11 text-base font-semibold underline underline-offset-4 hover:no-underline ${n > 8 ? "" : "md:hidden"}`}
        >
          {alleTekst}
        </button>
      )}
    </div>
  );
}

/** Alle waarden van één optie in een zijpaneel, met foto en prijs. */
export function AlleLade({
  product,
  optie,
  gekozen,
  aanbod,
  onKies,
  onClose,
}: {
  product: Product;
  optie: ProductOption | null;
  gekozen: string | undefined;
  aanbod: (waarde: string) => Aanbod;
  onKies: (waarde: string) => void;
  onClose: () => void;
}) {
  const isKleur = optie ? /kleur|color|colour/i.test(optie.name) : false;
  const andere = product.options.filter((o) => o !== optie && o.values.length > 1).map((o) => o.name.toLowerCase());
  return (
    <Drawer open={optie !== null} onClose={onClose} title={optie ? `Kies: ${optie.name.toLowerCase()}` : ""}>
      {optie && (
        <ul role="list" className="space-y-2 p-4">
          {optie.values.map((val) => {
            const { variant: v, past } = aanbod(val.value);
            const img = product.images.find((im) => im.optionValue === val.value);
            const aan = gekozen === val.value;
            return (
              <li key={val.value}>
                <button
                  type="button"
                  onClick={() => onKies(val.value)}
                  aria-pressed={aan}
                  className={`flex w-full items-center gap-4 rounded-[var(--radius-field)] border-2 p-3 text-left transition-colors ${aan ? "border-ink bg-mist" : "border-line-strong hover:border-ink"}`}
                >
                  {img ? (
                    <ImageSlot src={img.src} alt="" sizes="64px" className="size-16 shrink-0 rounded-lg" />
                  ) : val.swatch ? (
                    <span className="size-10 shrink-0 rounded-full ring-1 ring-line-strong/40" style={{ background: val.swatch }} aria-hidden="true" />
                  ) : null}
                  {/* Past de prijs niet naast de naam ("€ 93,95 per meter stof"), dan komt hij eronder. */}
                  <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-0.5">
                    <span className="min-w-0 flex-[1_1_9rem]">
                      <span className="block font-medium first-letter:uppercase">{isKleur ? kleurNaam(product, val.value).voluit.replace(/^Kleur: /, "") : val.value}</span>
                      {v && !past ? (
                        <span className="mt-0.5 block text-klein text-ink-60">Enkel met een andere {andere.join(" of ")}</span>
                      ) : (
                        v?.availability === "uitverkocht" && <span className="mt-0.5 block text-klein text-brand-dark">Uitverkocht</span>
                      )}
                    </span>
                    {v?.price && <Price price={v.price} type={product.facets.type?.[0]} size="sm" />}
                  </span>
                  {aan && <Icon name="check" size={20} className="shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Drawer>
  );
}
