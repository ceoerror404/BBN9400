"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FocusEvent as ReactFocusEvent } from "react";
import { Drawer } from "@/components/ui/drawer";
import { ALLES_AAN, ALLES_UIT, CATEGORIEEN, type Keuze } from "@/lib/consent/regels";
import { bewaarKeuze, openVoorkeuren, sluitVoorkeuren, useToestemming } from "@/lib/consent/toestemming";
import { routes } from "@/lib/routes";
import { naarCssPx } from "@/lib/site/zoom";

const ACTIEF = CATEGORIEEN.filter((c) => c.actief);

/**
 * Cookiemelding + voorkeurenpaneel. De melding verschijnt zodra Shopify's privacy-API geladen is
 * en er geen geldige keuze is; ze ligt over de pagina (geen verspringende inhoud) en blokkeert
 * niets: wie ze laat staan, wordt niet gemeten. Weigeren en accepteren staan naast elkaar en
 * zien er hetzelfde uit; scrollen, sluiten of doorklikken telt niet als toestemming. Waar
 * een vaste balk staat (--balk in globals.css), sluit ze erop aan, zodat die bruikbaar blijft. Haar eigen
 * hoogte staat in `--melding-h`: de toetsenbordfocus blijft er zo boven. In een heel laag venster (400% ingezoomd)
 * zou ze alles bedekken: daar staat ze gewoon bovenaan de pagina en scrolt ze mee.
 *
 * Na een keuze gaat de focus terug naar waar de klant was, anders naar de inhoud van de pagina.
 */
export function CookieMelding() {
  const { geladen, keuze, paneel, bezig, fout } = useToestemming();
  const titel = useId();
  const melding = useRef<HTMLElement>(null);
  const voorkeurenKnop = useRef<HTMLButtonElement>(null);
  const vandaan = useRef<HTMLElement | null>(null);
  const vorigPaneel = useRef(paneel);

  useEffect(() => {
    const vorig = vorigPaneel.current;
    vorigPaneel.current = paneel;
    if (vorig === paneel || vorig === "dicht" || (document.activeElement && document.activeElement !== document.body)) return;
    const naar = paneel === "melding" ? voorkeurenKnop.current : paneel === "dicht" ? (vandaan.current?.isConnected ? vandaan.current : document.getElementById("inhoud")) : null;
    naar?.focus({ preventScroll: true });
  }, [paneel]);

  useEffect(() => {
    const el = melding.current;
    if (paneel !== "melding" || !el) return;
    const stijl = document.documentElement.style;
    const meet = new ResizeObserver(() => stijl.setProperty("--melding-h", getComputedStyle(el).position === "static" ? "0px" : `${Math.ceil(naarCssPx(el.getBoundingClientRect().height))}px`));
    meet.observe(el);
    return () => {
      meet.disconnect();
      stijl.removeProperty("--melding-h");
    };
  }, [paneel]);

  const onFocus = (e: ReactFocusEvent<HTMLElement>) => {
    const van = e.relatedTarget;
    if (van instanceof HTMLElement && !e.currentTarget.contains(van)) vandaan.current = van;
  };

  return (
    <>
      {paneel === "melding" && (
        <section
          ref={melding}
          onFocus={onFocus}
          aria-labelledby={titel}
          className="fixed inset-x-0 bottom-[var(--balk)] z-[75] transition-[bottom] duration-200 motion-reduce:transition-none border-t border-line-strong bg-white p-4 shadow-[0_-12px_40px_-16px_rgb(19_12_12/0.28)] print:hidden sm:inset-x-auto sm:bottom-[calc(var(--balk)+16px)] sm:left-4 min-[90rem]:bottom-4 sm:w-[min(440px,calc(100vw-32px))] sm:rounded-[var(--radius-field)] sm:border sm:p-5 [@media(max-height:340px)]:static"
        >
          <h2 id={titel} className="sr-only">
            Cookies
          </h2>
          <p className="text-klein leading-snug">
            Mogen wij met cookies meten hoe bezoekers onze site gebruiken?{" "}
            <Link href={routes.info("cookies")} className="underline underline-offset-2">
              Meer over cookies
            </Link>
          </p>
          {fout && (
            <p role="alert" className="mt-2 text-klein text-brand-dark">
              {fout}
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" aria-disabled={bezig || undefined} onClick={() => void bewaarKeuze(ALLES_UIT)} className="btn btn-outline flex-1 px-4">
              Weigeren
            </button>
            <button type="button" aria-disabled={bezig || undefined} onClick={() => void bewaarKeuze(ALLES_AAN)} className="btn btn-outline flex-1 px-4">
              Accepteren
            </button>
            <button type="button" ref={voorkeurenKnop} aria-disabled={bezig || undefined} onClick={() => !bezig && openVoorkeuren()} className="min-h-11 px-2 text-klein underline underline-offset-2">
              Voorkeuren
            </button>
          </div>
        </section>
      )}

      <Drawer open={paneel === "voorkeuren"} onClose={sluitVoorkeuren} title="Cookievoorkeuren">
        {/* Bij elk openen opnieuw opgebouwd: de schakelaars starten op de vastgelegde keuze (of uit). */}
        {paneel === "voorkeuren" && <Voorkeuren geladen={geladen} start={keuze ?? ALLES_UIT} bezig={bezig} fout={fout} />}
      </Drawer>
    </>
  );
}

function Voorkeuren({ geladen, start, bezig, fout }: { geladen: boolean; start: Keuze; bezig: boolean; fout: string }) {
  const [keuze, setKeuze] = useState<Keuze>(start);

  if (!geladen) {
    return (
      <div className="space-y-3 p-5 text-klein leading-relaxed text-ink-80">
        <p>Uw cookievoorkeuren laden nu niet. Misschien houdt uw browser of een extensie ze tegen. Vernieuw de pagina of probeer het later opnieuw. Bestellen kan intussen wel.</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex-1 space-y-5 p-5 text-klein leading-relaxed text-ink-80">
        <p>
          Kies waarvoor wij cookies mogen gebruiken. U kunt uw keuze altijd aanpassen of intrekken. Na 6 maanden vragen wij het opnieuw.{" "}
          <Link href={routes.info("cookies")} onClick={sluitVoorkeuren} className="font-medium text-ink underline underline-offset-2">
            Cookiebeleid
          </Link>
        </p>

        <div className="rounded-[var(--radius-field)] border border-line p-4">
          <div className="flex items-center justify-between gap-4">
            <p className="font-medium text-ink">Noodzakelijk</p>
            <p className="text-klein text-ink-60">Altijd actief</p>
          </div>
          <p className="mt-1">Nodig om de webshop te laten werken: uw winkelmand, uw verlanglijst, de beveiligde kassa en het onthouden van deze keuze.</p>
        </div>

        {ACTIEF.map((c) => (
          <Schakelaar key={c.sleutel} titel={c.titel} uitleg={c.uitleg} aan={keuze[c.sleutel]} onChange={(aan) => setKeuze((k) => ({ ...k, [c.sleutel]: aan }))} />
        ))}

        {fout && (
          <p role="alert" className="text-brand-dark">
            {fout}
          </p>
        )}
      </div>

      <div className="sticky bottom-0 grid gap-2 border-t border-line bg-white p-5">
        <button type="button" aria-disabled={bezig || undefined} onClick={() => void bewaarKeuze(keuze)} className="btn btn-primary w-full">
          {bezig ? "Even geduld…" : "Mijn keuze bewaren"}
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" aria-disabled={bezig || undefined} onClick={() => void bewaarKeuze(ALLES_AAN)} className="btn btn-outline btn-sm w-full">
            Alles accepteren
          </button>
          <button type="button" aria-disabled={bezig || undefined} onClick={() => void bewaarKeuze(ALLES_UIT)} className="btn btn-outline btn-sm w-full">
            Alles weigeren
          </button>
        </div>
      </div>
    </div>
  );
}

function Schakelaar({ titel, uitleg, aan, onChange }: { titel: string; uitleg: string; aan: boolean; onChange: (aan: boolean) => void }) {
  const id = useId();
  return (
    <div className="rounded-[var(--radius-field)] border border-line p-4">
      <div className="flex items-center justify-between gap-4">
        <label htmlFor={id} className="font-medium text-ink">
          {titel}
        </label>
        <span className="relative inline-flex h-7 w-12 shrink-0 items-center">
          <input
            id={id}
            type="checkbox"
            role="switch"
            checked={aan}
            onChange={(e) => onChange(e.target.checked)}
            aria-describedby={`${id}-uitleg`}
            className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0"
          />
          <span aria-hidden="true" className="h-7 w-12 rounded-full bg-line-strong/60 transition-colors peer-checked:bg-success peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink motion-reduce:transition-none" />
          <span aria-hidden="true" className="pointer-events-none absolute left-1 size-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5 motion-reduce:transition-none" />
        </span>
      </div>
      <p id={`${id}-uitleg`} className="mt-1">
        {uitleg} <span className="text-ink-60">{aan ? "Aan" : "Uit"}</span>
      </p>
    </div>
  );
}
