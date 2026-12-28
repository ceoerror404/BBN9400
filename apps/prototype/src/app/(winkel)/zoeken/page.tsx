import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { SERVICES } from "@/data/content";
import { BEELD } from "@/data/beelden";
import type { ImageRef } from "@/lib/catalog/types";
import { getBrands } from "@/lib/catalog/brands";
import { categoryImage } from "@/lib/catalog/imagery";
import type { SearchParamsRecord } from "@/lib/catalog/listing";
import { toMegaMenu } from "@/lib/catalog/menu-data";
import { catalog } from "@/lib/catalog/repository";
import { getIngangen } from "@/lib/inhoud/home";
import { meld } from "@/lib/melding";
import { SITE } from "@/lib/site/config";
import { routes } from "@/lib/routes";
import { KLEUR_ONVOLLEDIG } from "@/lib/site/teksten";
import type { Wegen } from "@/lib/zoeken/wegen";
import { zoekResultaten, zoekterm, type Zoekresultaat } from "@/lib/zoeken/zoeken";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { PaginaTitel } from "@/components/ui/pagina-titel";
import { SectieKop } from "@/components/ui/sectie-kop";
import { Icon } from "@/components/ui/icon";
import { ImageSlot } from "@/components/ui/image-slot";
import { ProductListing } from "@/components/catalog/product-listing";
import { Ingangen } from "@/components/home/ingangen";
import { ZoekTracker } from "@/components/analytics/trackers";

type Props = { searchParams: Promise<SearchParamsRecord> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = zoekterm((await searchParams).q);
  // Zoekresultaten horen niet in de index (dunne, eindeloos variërende pagina's).
  return { title: q ? `Zoeken: ${q}` : "Zoeken", robots: { index: false, follow: true } };
}

/** Op gsm staan de producten nog in beeld; vandaar hoogstens vier kaarten. */
const MAX_KAARTEN = 4;

type Kaart = { href: string; naam: string; uitleg?: string; image?: ImageRef };

/** De afdelingen, diensten en merken met een foto. Een pagina zonder eigen foto krijgt een icoon. */
async function kaartenVan({ opMaat, categories, pages }: Wegen): Promise<Kaart[]> {
  const [tree, menu, merken] = await Promise.all([catalog.getTree(), toMegaMenu(), getBrands()]);
  const uitMenu = new Map(menu.flatMap((m) => [m, ...m.children]).map((n) => [n.id, n.image]));
  const dienstFoto = (href: string) => SERVICES.find((s) => routes.service(s.slug) === href.split("#")[0])?.image;
  const afdelingen = await Promise.all(
    categories.map(async (c) => {
      const node = tree.byId.get(c.id);
      return { href: c.href, naam: c.name, uitleg: c.trail || undefined, image: uitMenu.get(c.id) ?? (node ? await categoryImage(node) : undefined) };
    }),
  );
  return [
    ...(opMaat ? [{ href: opMaat.href, naam: opMaat.title, uitleg: "Met opmeting", image: dienstFoto(opMaat.href) ?? BEELD.dienstRaamdecoratie }] : []),
    ...afdelingen,
    ...pages.map((p) => {
      const merk = merken.find((b) => routes.brand(b.slug) === p.href);
      return { href: p.href, naam: p.title, uitleg: merk && "Merk", image: merk?.image ?? dienstFoto(p.href) };
    }),
  ].slice(0, MAX_KAARTEN);
}

/**
 * Zoekresultaten uit Shopify Search (lib/zoeken/zoeken.ts), met daarboven de afdelingen en diensten
 * die bij de zoekterm horen (lib/zoeken/wegen.ts). Zoekterm, filters, sortering en pagina staan in de
 * URL; de lijst is dezelfde component als op elke andere productlijst.
 */
export default async function SearchPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = zoekterm(sp.q);

  let resultaat: Zoekresultaat | null = null;
  let mislukt = false;
  if (q) {
    try {
      const buyerIp = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || undefined;
      resultaat = await zoekResultaten(q, sp, { buyerIp });
    } catch (e) {
      mislukt = true;
      // Geen zoekterm in de melding: die kan persoonsgegevens bevatten.
      meld("zoeken", "Shopify Search antwoordt niet", { fout: (e as Error).message.slice(0, 200) });
    }
  }
  const listing = resultaat?.listing;
  const toonLijst = Boolean(listing && (listing.items.length > 0 || resultaat?.gefilterd));
  const opMaat = resultaat?.opMaat;
  const kaarten = resultaat ? await kaartenVan(resultaat) : [];
  const ingangen = toonLijst ? [] : await getIngangen();
  const benodigdheden = toonLijst ? undefined : (await catalog.getTree()).byId.get("s-stoffen-benodigdheden");
  const snel = [
    ...(benodigdheden && !benodigdheden.hidden ? [{ label: benodigdheden.name, href: routes.category(benodigdheden) }] : []),
    { label: "Gordijnen op maat", href: routes.service("gordijnen-op-maat") },
    { label: "Winkel & openingsuren", href: routes.store() },
  ];
  const nietsGevonden = Boolean(q && resultaat && !toonLijst);
  const vooralStof = listing ? listing.items.filter((p) => p.type === "Gordijnstof").length > listing.items.length / 2 : false;

  return (
    <div className="shell-inset">
      {/* Meting "zoekresultaten bekeken": enkel wanneer er echt een resultatenpagina is. */}
      {q && resultaat && !mislukt && <ZoekTracker term={q} aantal={listing?.total ?? null} />}
      <Breadcrumbs items={[{ label: "Zoeken" }]} />
      {/* Op gsm iets kleiner dan een andere paginatitel: de zoekterm staat erin en kan lang zijn. */}
      <PaginaTitel className="pb-3 [overflow-wrap:anywhere] max-lg:text-[max(30px,min(1.875rem,9.6vw))]">
        {!q ? "Wat zoekt u?" : mislukt ? "Zoeken lukt even niet" : nietsGevonden && kaarten.length === 0 ? <>Niets gevonden voor ‘{q}’</> : <>Resultaten voor ‘{q}’</>}
      </PaginaTitel>

      {resultaat?.bedoeld && (
        <p className="text-base">
          Bedoelt u{" "}
          <Link href={routes.search(resultaat.bedoeld)} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
            {resultaat.bedoeld}
          </Link>
          ?
        </p>
      )}

      {kaarten.length > 0 && (
        <section aria-labelledby="wegen-titel" className="mt-3">
          <h2 id="wegen-titel" className="titel-klein">
            Afdelingen en diensten
          </h2>
          <ul role="list" className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
            {kaarten.map((k) => (
              <li key={k.href}>
                <Link href={k.href} className="flex h-full items-center gap-3 rounded-[var(--radius-field)] border border-line-strong p-2 hover:border-ink">
                  {k.image ? (
                    <ImageSlot src={k.image.src} alt="" sizes="64px" className="size-16 shrink-0 rounded-lg" />
                  ) : (
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-sand">
                      <Icon name={k.href.startsWith(routes.store()) ? "store" : "help"} size={26} />
                    </span>
                  )}
                  <span className="min-w-0 pr-2">
                    <span className="block text-base font-semibold leading-snug">{k.naam}</span>
                    {k.uitleg && <span className="block text-klein">{k.uitleg}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {opMaat && (
        <div className="mt-4 flex flex-col items-start gap-x-6 gap-y-3 rounded-[var(--radius-tile)] bg-sand px-5 py-4 md:flex-row md:items-center md:justify-between">
          <p className="text-base">{opMaat.zin}</p>
          <Link href={routes.measurement()} className="btn btn-primary shrink-0">
            Opmeting aanvragen
          </Link>
        </div>
      )}

      {toonLijst && listing && (
        <section aria-labelledby="producten-titel" className="mt-6 lg:mt-8">
          <h2 id="producten-titel" className={kaarten.length > 0 ? "titel-klein mb-3" : "sr-only"}>
            {opMaat && vooralStof ? "Gordijnstoffen" : "Producten"}
          </h2>
          <ProductListing data={listing} kop={false} showOffersToggle={false} noten={resultaat?.behangZonderKleur ? { kleur: KLEUR_ONVOLLEDIG } : undefined} />
        </section>
      )}

      {!toonLijst && (
        <>
          <div className="mt-4 max-w-[62ch] text-base">
            {mislukt ? (
              <>
                <p>
                  De resultaten laden niet. Probeer het zo meteen opnieuw, of bel ons:{" "}
                  <a href={SITE.phone.href} className="whitespace-nowrap font-semibold underline underline-offset-4">
                    {SITE.phone.display}
                  </a>
                  .
                </p>
                <Link href={routes.search(q)} className="btn btn-primary mt-4">
                  Opnieuw proberen
                </Link>
              </>
            ) : nietsGevonden ? (
              <>
                {!opMaat && !resultaat?.bedoeld && (
                  <p>Wij vonden geen producten met deze zoekterm. Kijk de spelling na of probeer een ander woord.</p>
                )}
                <p className="mt-2">
                  {opMaat ? "Hebt u een vraag?" : "Vindt u het niet?"} Bel{" "}
                  <a href={SITE.phone.href} className="whitespace-nowrap font-semibold underline underline-offset-4">
                    {SITE.phone.display}
                  </a>
                  , {SITE.hoursZin}.
                </p>
              </>
            ) : (
              <p>Typ een zoekterm in het zoekveld bovenaan, of kies hieronder een afdeling.</p>
            )}
          </div>
          <ul role="list" className="mt-5 flex flex-wrap gap-2">
            {snel.map((s) => (
              <li key={s.href}>
                <Link href={s.href} className="chip">
                  {s.label}
                </Link>
              </li>
            ))}
          </ul>
          <section aria-labelledby="afdelingen-titel" className="sectie">
            <SectieKop id="afdelingen-titel" titel="Onze afdelingen" />
            <Ingangen items={ingangen} />
          </section>
        </>
      )}
    </div>
  );
}
