import { Fragment } from "react";
import { SITE } from "@/lib/site/config";

const DOELEN = new RegExp(`(${[SITE.phone.display, SITE.email].map((s) => s.replace(/[.+]/g, "\\$&")).join("|")})`);

/**
 * Lopende tekst waarin het telefoonnummer en het e-mailadres van de winkel een link zijn, zodat de klant op
 * gsm meteen kan bellen of mailen. De teksten zelf (src/data, lib/site/teksten.ts) blijven gewone tekst: ze staan ook in
 * omschrijvingen en in JSON-LD.
 */
export function MetTelefoon({ tekst }: { tekst: string }) {
  return tekst.split(DOELEN).map((deel, i) =>
    i % 2 ? (
      <a key={i} href={deel === SITE.email ? `mailto:${SITE.email}` : SITE.phone.href} className="whitespace-nowrap font-medium text-ink underline underline-offset-2">
        {deel}
      </a>
    ) : (
      <Fragment key={i}>{deel}</Fragment>
    ),
  );
}
