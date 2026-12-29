"use client";

import posthog from "posthog-js";
import { useEffect, type CSSProperties } from "react";
import { SITE } from "@/lib/site/config";
import "./globals.css";

/**
 * Vangnet voor een fout in de layout zelf (header, voettekst): daar komt (winkel)/error.tsx niet aan.
 * Vervangt de hele pagina, dus met eigen <html> en <body>. Zelfde tekst als (winkel)/error.tsx. De
 * lettertypes van de site laadt de layout, en die is er hier niet: vandaar de systeemletters.
 */
const LETTERS = { "--font-poppins": '"Segoe UI"', "--font-fraunces": "Georgia" } as CSSProperties;

export default function GlobaleFout({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
    posthog.captureException(error);
  }, [error]);
  return (
    <html lang="nl-BE" style={LETTERS}>
      <body>
        <title>Er liep iets mis · Brunic Ninove</title>
        <main className="shell-inset py-16 text-center lg:py-24">
          <h1 className="titel-pagina">Er liep iets mis</h1>
          <p className="mx-auto mt-3 max-w-xl text-base text-ink-80">
            Probeer het opnieuw. Lukt het nog niet, bel ons dan op{" "}
            <a href={SITE.phone.href} className="font-medium underline">
              {SITE.phone.display}
            </a>
            , {SITE.hoursZin}.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={retry} className="btn btn-primary">
              Opnieuw proberen
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- de layout is stuk: de startpagina moet helemaal opnieuw laden */}
            <a href="/" className="btn btn-outline">
              Naar de startpagina
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
