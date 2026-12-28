import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { VAAK_GEVRAAGD } from "@/data/content";
import { levertarieven } from "@/lib/inhoud/verzending";
import { routes } from "@/lib/routes";
import { SITE } from "@/lib/site/config";
import { STAAL_BELLEN } from "@/lib/site/teksten";
import { localBusinessJsonLd } from "@/lib/site/seo";
import { Accordion } from "@/components/ui/accordion";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Icon } from "@/components/ui/icon";
import { PaginaTitel } from "@/components/ui/pagina-titel";
import { VraagForm } from "@/components/content/lead-form";
import { leverkostZin } from "@/components/content/levering";
import { MetTelefoon } from "@/components/content/met-telefoon";
import { JsonLd } from "@/components/seo/json-ld";

export const metadata: Metadata = {
  title: "Winkel, openingsuren en contact",
  description: `${SITE.address.street}, ${SITE.address.postalCode} ${SITE.address.city}. Open van maandag tot zaterdag, 9 tot 18 uur. Bel ${SITE.phone.display} of mail ${SITE.email}. Breng uw maten en een foto mee.`,
  alternates: { canonical: routes.store() },
};

const link = "font-medium text-ink underline underline-offset-2";

export default async function StorePage() {
  const vragen: typeof VAAK_GEVRAAGD = [{ q: "Wat kost de levering?", a: leverkostZin(await levertarieven()), link: { info: "levering", label: "Alle leverkosten" } }, ...VAAK_GEVRAAGD];

  return (
    <div className="shell-inset">
      <JsonLd data={localBusinessJsonLd()} />
      <Breadcrumbs items={[{ label: "Winkel & contact" }]} />
      <PaginaTitel>Winkel & contact</PaginaTitel>

      <div className="mt-3 grid gap-x-12 gap-y-8 lg:grid-cols-2">
        <section aria-label="Adres en openingsuren">
          <p className="text-lg leading-relaxed lg:text-xl lg:leading-relaxed">
            <strong className="block font-semibold">{SITE.hoursLang}</strong>
            {SITE.address.street}, {SITE.address.postalCode} {SITE.address.city}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <a href={SITE.phone.href} className="btn btn-primary">
              Bel {SITE.phone.display}
            </a>
            <a href={SITE.mapsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline">
              Route<span className="sr-only"> naar de winkel, opent Google Maps</span>
            </a>
          </div>
          <div className="mt-5 rounded-[var(--radius-tile)] bg-mist p-5 md:px-6">
            <dl className="grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-6 gap-y-2 text-base max-[22.4rem]:grid-cols-1 max-[22.4rem]:gap-y-0 max-[22.4rem]:[&_dd]:mb-2">
              {SITE.hours.map((h) => (
                <Fragment key={h.days}>
                  <dt className="text-ink-60">{h.days}</dt>
                  <dd>{h.time}</dd>
                </Fragment>
              ))}
              <dt className="text-ink-60">E-mail</dt>
              <dd className="[overflow-wrap:anywhere]">
                <a href={`mailto:${SITE.email}`} className="underline underline-offset-2">
                  {SITE.email}
                </a>
              </dd>
            </dl>
            <p className="mt-3 text-klein text-ink-60">Tijdens verlofperiodes kunnen de openingsuren afwijken.</p>
            <p className="mt-3 text-base">In de winkel bekijkt u gordijnstoffen, behang, vasttapijt, vloerkleden en raamdecoratie.</p>
          </div>
        </section>

        <section aria-labelledby="meebrengen" className="self-start rounded-[var(--radius-tile)] bg-sand p-5 md:p-7">
          <h2 id="meebrengen" className="titel-klein">
            Breng dit mee
          </h2>
          <ul role="list" className="mt-3 space-y-2 text-base">
            {["Uw maten", "Een foto van de kamer"].map((x) => (
              <li key={x} className="flex items-center gap-2.5">
                <Icon name="check" size={20} className="shrink-0" /> {x}
              </li>
            ))}
            <li className="flex items-center gap-2.5">
              <Icon name="check" size={20} className="shrink-0" />
              <span>
                Uw{" "}
                <Link href={routes.wishlist()} className={link}>
                  verlanglijst
                </Link>
              </span>
            </li>
          </ul>
          <p className="mt-4 text-base">
            <MetTelefoon tekst={STAAL_BELLEN} />
          </p>
          <p className="mt-4 text-base">
            Hebt u nog geen maten? Wij kunnen ze bij u thuis komen nemen.{" "}
            <Link href={routes.measurement()} className={link}>
              Opmeting aanvragen
            </Link>
          </p>
        </section>
      </div>

      <div className="sectie grid grid-cols-1 gap-x-12 gap-y-10 lg:grid-cols-2">
        <div id="formulier">
          <VraagForm titelId="formulier-titel" />
        </div>
        <section id="hulp" aria-labelledby="faq-titel">
          <h2 id="faq-titel" className="titel-sectie">
            Vaak gevraagd
          </h2>
          <div className="mt-2">
            {vragen.map((f) => (
              <Accordion key={f.q} title={f.q} variant="line">
                <p>
                  <MetTelefoon tekst={f.a} />
                </p>
                {f.link && (
                  <p className="mt-2">
                    <Link href={routes.info(f.link.info)} className={link}>
                      {f.link.label}
                    </Link>
                  </p>
                )}
              </Accordion>
            ))}
          </div>
          <Link href={routes.info("veelgestelde-vragen")} className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-klein font-medium underline underline-offset-2">
            Alle veelgestelde vragen <Icon name="arrowRight" size={16} />
          </Link>
        </section>
      </div>
    </div>
  );
}
