import Link from "next/link";
import { AANBIEDINGEN, FOOTER_COLUMNS, JURIDISCH, type FooterColumn } from "@/lib/site/navigation";
import { SITE } from "@/lib/site/config";
import { Icon, type IconName } from "@/components/ui/icon";
import { CookievoorkeurenKnop } from "@/components/consent/cookievoorkeuren-knop";
import { analyticsStand } from "@/lib/shopify/hydrogen";
import { FooterGroep } from "./footer-groep";
import { NIEUWSBRIEF_AAN } from "@/lib/leads/consent";
import { NewsletterBand } from "./newsletter-band";

/**
 * Voettekst: de winkel in Ninove, drie kolommen links en de wettelijke regel. `afdelingen` zijn de
 * hoofdcategorieën: zo linkt elke pagina met gewone links naar elke afdeling. Het megamenu staat
 * pas na een klik in de HTML (B24). Daarom staan ook de aanbiedingen hier, zolang er zijn.
 */
export function SiteFooter({ showNewsletter = true, afdelingen = [], metAanbiedingen = false }: { showNewsletter?: boolean; afdelingen?: FooterColumn["links"]; metAanbiedingen?: boolean }) {
  const kolommen = FOOTER_COLUMNS.map((col) => (col.metAfdelingen ? { ...col, links: [...afdelingen, ...col.links, ...(metAanbiedingen ? [AANBIEDINGEN] : [])] } : col));
  return (
    <footer className="mt-16 lg:mt-24">
      {showNewsletter && NIEUWSBRIEF_AAN && <NewsletterBand />}

      <div className="bg-mist">
        {/* Op gsm sluit de lijn van de wettelijke regel de laatste groep af. */}
        <div className="shell grid pt-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:gap-10 lg:pb-12 lg:pt-14">
          <div className="pb-8 lg:pb-0">
            <h2 className="titel-klein">Brunic in Ninove</h2>
            <address className="mt-3 text-base not-italic leading-relaxed">
              {SITE.address.street}, {SITE.address.postalCode} {SITE.address.city}
              <br />
              {SITE.hoursLang}
              <br />
              <a href={`mailto:${SITE.email}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
                {SITE.email}
              </a>
            </address>
            <div className="mt-2 flex flex-wrap gap-2">
              <a href={SITE.phone.href} className="btn btn-outline px-5">
                Bel {SITE.phone.display}
              </a>
              <a href={SITE.mapsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline px-5">
                Route<span className="sr-only"> (opent in een nieuw venster)</span>
              </a>
            </div>
            <ul role="list" aria-label="Volg ons" className="mt-4 flex gap-2">
              {SITE.social.map((s) => (
                <li key={s.label}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex size-11 items-center justify-center rounded-full border border-line-strong hover:border-ink"
                    aria-label={`${s.label} (opent in een nieuw venster)`}
                  >
                    <Icon name={s.icon as IconName} size={20} />
                  </a>
                </li>
              ))}
            </ul>
          </div>
          {kolommen.map((col) => (
            <FooterGroep key={col.title} title={col.title} links={col.links} />
          ))}
        </div>

        <div className="shell">
          <div className="flex flex-wrap items-center gap-x-5 border-t border-line-strong/40 py-4 text-klein">
            <p className="py-2">
              © {new Date().getFullYear()} {SITE.legalName}
              {SITE.companyNumber && ` · ${SITE.companyNumber}`}
            </p>
            {JURIDISCH.map((l) => (
              <Link key={l.href} href={l.href} className="flex min-h-11 items-center underline-offset-2 hover:underline">
                {l.label}
              </Link>
            ))}
            {/* Vaste link op elke pagina: toestemming bekijken, aanpassen of intrekken. */}
            {analyticsStand() !== "uit" && <CookievoorkeurenKnop className="min-h-11 underline-offset-2 hover:underline" />}
          </div>
        </div>
      </div>
    </footer>
  );
}
