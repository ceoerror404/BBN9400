"use client";

import Link from "next/link";
import posthog from "posthog-js";
import { usePathname } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from "react";
import { schrijfIn } from "@/lib/leads/actions";
import { NIEUWSBRIEF_TEKST } from "@/lib/leads/consent";
import { nieuwsbriefFout } from "@/lib/leads/regels";
import type { FormState } from "@/lib/leads/types";
import { verstuurFormulier } from "@/lib/leads/versturen";
import { routes } from "@/lib/routes";
import { BLOK, FOUTRAND, Lokveld, naarVeld, useGeladen, Veldfout } from "@/components/content/formulier-velden";
import { Icon } from "@/components/ui/icon";

/**
 * Nieuwsbriefband boven de footer. Inschrijven = klant in Shopify met e-mailtoestemming
 * (single opt-in, met tijdstip) — Shopify Email of een gekoppelde mailtool leest die lijst.
 * Gedraagt zich als de aanvraagformulieren: zelfde controle, het adres blijft staan bij een fout.
 */
export function NewsletterBand() {
  const geladen = useGeladen();
  const [geopend] = useState(() => performance.now());
  const [state, setState] = useState<FormState>({ status: "leeg" });
  const [bezig, setBezig] = useState(false);
  const pathname = usePathname();
  const verstuurdOp = useRef("");
  const blok = useRef<HTMLDivElement>(null);
  const veld = useRef<HTMLInputElement>(null);
  const melding = useRef<HTMLParagraphElement>(null);
  const veldFout = state.velden?.email;

  // De knop verloor de focus tijdens het versturen: terug naar wat de klant nu nodig heeft. Is hij intussen
  // elders bezig (een ander veld, een andere pagina, weggescrold), dan blijft hij daar: de melding wordt voorgelezen.
  const toonAntwoord = useEffectEvent(() => {
    const doel = (state.velden ? veld : melding).current;
    const actief = document.activeElement;
    if (!doel || !blok.current || verstuurdOp.current !== pathname) return;
    const { top, bottom } = blok.current.getBoundingClientRect();
    if (blok.current.contains(actief) || (actief === document.body && bottom > 0 && top < window.innerHeight)) naarVeld(doel);
  });
  useEffect(() => {
    if (state.status !== "leeg") toonAntwoord();
  }, [state]);

  async function verstuur(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (bezig) return;
    verstuurdOp.current = pathname;
    const data = new FormData(e.currentTarget);
    const fout = nieuwsbriefFout(String(data.get("email") ?? "").trim());
    if (fout) return setState({ status: "fout", velden: { email: fout } });
    setBezig(true);
    const antwoord = await verstuurFormulier(schrijfIn, data, geopend);
    if (antwoord.status === "ok") posthog.capture("newsletter_subscribed", { page_path: pathname });
    setState(antwoord);
    setBezig(false);
  }

  return (
    <section aria-labelledby="nieuwsbrief-titel" className="border-y border-line bg-mist">
      <div className="shell grid items-center gap-4 py-8 lg:grid-cols-2 lg:gap-10">
        <div>
          <h2 id="nieuwsbrief-titel" className="titel-klein">
            <strong className="font-semibold">Inspiratie</strong> in uw mailbox
          </h2>
          <p className="mt-1 text-klein text-ink-80">{NIEUWSBRIEF_TEKST}</p>
        </div>
        <div ref={blok} data-veld className={BLOK}>
          {state.status === "ok" ? (
            <p ref={melding} tabIndex={-1} role="status" className="flex items-center gap-2 text-[max(15px,var(--klein))] font-medium outline-none">
              <Icon name="check" size={20} /> Bedankt, u bent ingeschreven.
            </p>
          ) : (
            <form noValidate aria-labelledby="nieuwsbrief-titel" onSubmit={verstuur} className="relative flex flex-wrap gap-2">
              <Lokveld />
              <label htmlFor="nieuwsbrief-email" className="sr-only">
                Uw e-mailadres
              </label>
              <input
                ref={veld}
                id="nieuwsbrief-email"
                name="email"
                type="email"
                required
                maxLength={160}
                placeholder="Uw e-mailadres"
                autoComplete="email"
                aria-invalid={veldFout ? true : undefined}
                aria-describedby={veldFout ? "nieuwsbrief-fout" : undefined}
                onInput={() => veldFout && setState({ status: "leeg" })}
                // Past het adres niet meer naast de knop (320 px, grote letters), dan komt de knop eronder.
                className={`field min-w-0 flex-[999_1_10em] ${FOUTRAND}`}
              />
              <button type="submit" className="btn btn-primary grow px-5" disabled={bezig || !geladen}>
                {bezig ? "Even geduld…" : "Inschrijven"}
              </button>
            </form>
          )}
          <Veldfout id="nieuwsbrief-fout">{veldFout}</Veldfout>
          <div role="alert">
            {state.status === "fout" && state.message && (
              <p ref={melding} tabIndex={-1} className="mt-2 text-klein text-brand-dark">
                {state.message}
              </p>
            )}
          </div>
          {state.status !== "ok" && (
            <p className="mt-2 min-h-5 text-klein text-ink-60">
              Lees onze{" "}
              <Link href={routes.info("privacy")} className="underline underline-offset-2">
                privacyverklaring
              </Link>
              .
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
