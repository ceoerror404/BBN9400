"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { MAX_WISHLIST, useWishlist } from "@/lib/store/stores";
import { useAfrekenen, useMand, type MandRij } from "@/lib/store/use-mand";
import { routes } from "@/lib/routes";
import { eenheidInWoorden, formatMoney, formatQuantity, UNIT_NAME } from "@/lib/catalog/product";
import { AFHALEN, BETALEN, LEVERTIJD } from "@/lib/site/teksten";
import { SITE } from "@/lib/site/config";
import { bedragInZin, type Levertarieven } from "@/lib/site/verzending";
import { MetTelefoon } from "@/components/content/met-telefoon";
import { ImageSlot } from "@/components/ui/image-slot";
import { Spinner } from "@/components/ui/spinner";
import { QuantityInput } from "@/components/product/quantity-input";
import { useCartUi } from "./cart-ui";
import { LaadFout } from "./laad-fout";
import { MandLeeg } from "./mand-leeg";
import { RegelWeg } from "./regel-weg";
import { fotoVan, hoeveelheidRegel, keuzeRegel, maximumZin, offerteHref, zonderBedrag, zonderTotaal } from "./mand-regel";
import { MandTotaal, mandTotaal } from "./mand-totaal";
import { RecentlyViewed } from "./recently-viewed";

const LINK = "inline-flex min-h-11 items-center text-left text-klein underline underline-offset-4 hover:no-underline";
const VERDWENEN_WEG = "Wat niet meer beschikbaar is, is verwijderd.";
const VLOER_TYPES = new Set(["Vasttapijt"]);

type Mand = ReturnType<typeof useMand>;

/**
 * Winkelmandpagina. Regels, bedragen en afrekenen komen uit lib/store/use-mand.ts, dezelfde
 * bron als het winkelmandpaneel (cart-drawer.tsx): beide tonen altijd hetzelfde.
 * "Veilig afrekenen" vraagt de kassa-URL op (/api/kassa, met controle op etalage/prijs) en stuurt
 * door naar de beveiligde Shopify-kassa.
 */
export function CartView() {
  const mand = useMand();
  const { cart, rijen, geldig, geblokkeerd, laden, laadFout } = mand;
  const { tarieven } = useCartUi();
  const wish = useWishlist();
  const kassa = useAfrekenen();
  const lijst = useRef<HTMLDivElement>(null);
  const leegKop = useRef<HTMLHeadingElement>(null);
  const [melding, setMelding] = useState("");
  // Een mislukte wijziging hoort bij dit bezoek, niet bij het volgende.
  const { wisFout } = cart;
  useEffect(() => () => wisFout(), [wisFout]);
  /** De klant haalde net iets uit de mand: de knop met de focus verdwijnt mee, dus die moet ergens heen. */
  const zoektFocus = useRef(false);

  const leeg = !laden && !laadFout && cart.lines.length === 0;
  useEffect(() => {
    // Naar de lijst, of naar de titel die in haar plaats kwam. Tijdens het laden staat geen van beide er: dan wachten.
    const doel = leegKop.current ?? lijst.current;
    if (!zoektFocus.current || !doel) return;
    zoektFocus.current = false;
    doel.focus({ preventScroll: true });
  });

  // Eén vaste statusregel, ook als de mand leeg wordt: anders leest een schermlezer de melding niet voor.
  const statusregel = (
    <p role="status" className={melding ? "mt-3 text-base" : "sr-only"}>
      {melding}
    </p>
  );

  if (laden || laadFout || leeg) {
    return (
      <div>
        {statusregel}
        {laden ? (
          <p className="py-20 text-center text-ink-60">Uw winkelmand wordt geladen…</p>
        ) : laadFout ? (
          <LaadFout
            wat="winkelmand"
            onOpnieuw={() => {
              zoektFocus.current = true;
              mand.opnieuwLaden();
            }}
            className="mt-4"
          />
        ) : (
          <div className="mt-4">
            <MandLeeg kopRef={leegKop} />
            <RecentlyViewed />
          </div>
        )}
      </div>
    );
  }

  /** @returns of het gelukt is. Mislukt het, dan komt de regel terug, met de fout erbij. */
  const haalWeg = async (rijenWeg: MandRij[]) => {
    zoektFocus.current = true;
    for (const r of rijenWeg) cart.remove(r.line.variantId);
    if (!(await cart.bevestigd(rijenWeg.length === 1 ? rijenWeg[0].line.variantId : undefined))) return true;
    // De titel van de lege mand is dan weer weg, en de focus met haar.
    if (document.activeElement === document.body) lijst.current?.focus({ preventScroll: true });
    return false;
  };

  // Bij allebei: pas zeggen wat er gebeurd is als dat bevestigd is.
  const verwijder = async (rijenWeg: MandRij[]) => {
    setMelding("");
    if (await haalWeg(rijenWeg)) setMelding(rijenWeg.length === 1 ? `${rijenWeg[0].p?.card.title ?? "Het product"} is verwijderd uit uw winkelmand.` : "De producten zijn verwijderd uit uw winkelmand.");
  };

  /**
   * Pas uit de mand als het product echt op de verlanglijst staat: is die vol, dan gaat er niets verloren.
   * Wat niet meer in de catalogus staat, kan er niet op en gaat enkel uit de mand.
   */
  const naarVerlanglijst = async (rijenWeg: MandRij[]) => {
    setMelding("");
    const bewaard = rijenWeg.filter((r) => r.p && wish.add(r.p.card.id, r.v?.id));
    const verdwenen = rijenWeg.filter((r) => !r.p);
    const weg = [...bewaard, ...verdwenen];
    if (weg.length > 0 && !(await haalWeg(weg))) return;
    setMelding(
      weg.length < rijenWeg.length
        ? `Uw verlanglijst is vol: er passen ${MAX_WISHLIST} producten op. Verwijder er eerst een.`
        : `${bewaard.length === 1 ? `${bewaard[0].p?.card.title} staat` : "De producten staan"} nu op uw verlanglijst.${verdwenen.length ? ` ${VERDWENEN_WEG}` : ""}`,
    );
  };

  const fout = kassa.fout || cart.fout;
  /** Wat niet meer in de catalogus staat, kan niet naar de verlanglijst: enkel verwijderen. */
  const verdwenen = geblokkeerd.every((r) => !r.p);
  /** Een deel kan naar de verlanglijst, een deel bestaat niet meer. */
  const gemengd = !verdwenen && geblokkeerd.some((r) => !r.p);
  const watDoen =
    geblokkeerd.length === 1
      ? `Eén product in uw winkelmand is ${verdwenen ? "niet meer beschikbaar. Verwijder het" : "niet online te koop. Verplaats het naar uw verlanglijst"}, dan kunt u de rest afrekenen.`
      : `${geblokkeerd.length} producten in uw winkelmand zijn ${verdwenen ? "niet meer beschikbaar. Verwijder ze" : "niet online te koop. Verplaats ze naar uw verlanglijst of verwijder ze"}, dan kunt u de rest afrekenen.`;
  const uitleg = `${geldig.length === 0 ? `Wat in uw winkelmand zit, is niet online te koop. Vraag ons wat er wel kan: ${SITE.phone.display}.` : watDoen}${gemengd ? " Wat niet meer beschikbaar is, gaat dan uit uw winkelmand." : ""}`;
  const kanAfrekenen = geblokkeerd.length === 0 && geldig.length > 0;
  // Shopify-mand: de knop wacht tot de laatste wijziging bevestigd is (useAfrekenen).
  const knop = (extra: string) => (
    <button type="button" onClick={kassa.afrekenen} disabled={!kanAfrekenen} aria-disabled={kassa.bezig || undefined} className={`btn btn-primary aria-disabled:cursor-progress ${extra}`}>
      {kassa.bezig ? (
        <>
          <Spinner /> Even geduld…
        </>
      ) : (
        "Veilig afrekenen"
      )}
    </button>
  );

  return (
    <div>
      {statusregel}
      {geblokkeerd.length > 0 && (
        <div role="note" className="mt-4 rounded-[var(--radius-tile)] bg-mist p-5 text-base">
          <p>{uitleg}</p>
          {verdwenen ? (
            <button type="button" onClick={() => void verwijder(geblokkeerd)} className="btn btn-outline btn-sm mt-3">
              Verwijderen
            </button>
          ) : (
            <button type="button" onClick={() => void naarVerlanglijst(geblokkeerd)} className="btn btn-outline btn-sm mt-3">
              Naar uw verlanglijst verplaatsen
            </button>
          )}
        </div>
      )}

      <div className={`${melding || geblokkeerd.length > 0 ? "mt-4" : "mt-2"} grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12`}>
        <div ref={lijst} tabIndex={-1} className="min-w-0 outline-none">
          <ul role="list" className="divide-y divide-line-strong/40 border-b border-line-strong/40">
            {rijen.map((rij) => (
              <Regel key={rij.line.variantId} rij={rij} cart={cart} onVerwijder={() => void verwijder([rij])} onVerlanglijst={() => void naarVerlanglijst([rij])} />
            ))}
          </ul>

          {geldig.length > 0 && <p className="mt-5 text-base">{LEVERTIJD}</p>}
          {rijen.some((r) => VLOER_TYPES.has(r.p?.card.type ?? "")) && (
            <p className="mt-2 text-base">
              Wilt u uw vasttapijt laten leggen, bestel het dan nog niet.{" "}
              <Link href={routes.measurement()} className="underline underline-offset-4 hover:no-underline">
                Vraag eerst een opmeting.
              </Link>
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Alle producten uit uw winkelmand verwijderen?")) void verwijder(rijen);
            }}
            className={`${LINK} mt-1`}
          >
            Winkelmand leegmaken
          </button>
        </div>

        <aside aria-labelledby="overzicht-titel" className="self-start rounded-[var(--radius-tile)] bg-sand p-6 lg:sticky lg:top-[calc(var(--header-h,106px)+16px)]">
          <h2 id="overzicht-titel" className="titel-klein mb-3">
            Overzicht
          </h2>
          {geldig.length > 0 ? <MandTotaal mand={mand} tarieven={tarieven} /> : <p>{zonderTotaal(rijen)}</p>}
          {/* Op gsm staat dezelfde knop vast onderaan het scherm, behalve in een heel laag venster (zie AfrekenBalk). */}
          {knop("mt-5 w-full max-lg:[@media(min-height:341px)]:hidden")}
          {fout && (
            <p role="alert" className="mt-3 text-klein font-medium text-brand-dark">
              {fout}
            </p>
          )}
          <p className="mt-4 text-klein">{BETALEN}</p>
          <p className="mt-2 text-klein"><MetTelefoon tekst={AFHALEN} /></p>
        </aside>
      </div>

      <RecentlyViewed zonder={rijen.flatMap((r) => (r.p ? [r.p.card.id] : []))} />

      <AfrekenBalk mand={mand} tarieven={tarieven} fout={fout}>
        {knop("shrink-0 px-4")}
      </AfrekenBalk>
    </div>
  );
}

/** Eén product: foto, naam, keuze en wat de klant krijgt. Het aantal staat er meteen, zoals in het paneel. "Wijzigen" is voor een andere kleur of maat. */
function Regel({ rij, cart, onVerwijder, onVerlanglijst }: { rij: MandRij; cart: Mand["cart"]; onVerwijder: () => void; onVerlanglijst: () => void }) {
  const { line, p, v, unit, aanvraag, bedrag } = rij;
  const [open, setOpen] = useState(false);
  /** Uitleg bij het aantal `bij`. Verandert het aantal daarna elders (paneel, ander tabblad), dan klopt ze niet meer en valt ze weg. */
  const [uitlegBij, setUitlegBij] = useState({ tekst: "", bij: 0 });
  const afgerond = uitlegBij.bij === line.quantity ? uitlegBij.tekst : "";
  const paneel = useId();

  if (!p || !v) return <RegelWeg rij={rij} onVerwijder={onVerwijder} className="py-5" />;

  const href = routes.product(p.card.slug, v.id);
  const keuze = keuzeRegel(p, v);
  /** Bij één stuk zegt de eenheidsprijs niets, maar ze houdt haar plaats: anders zakt de +-knop weg onder de vinger. */
  const toonEenheidsprijs = line.quantity !== 1 || unit !== "stuk" || bedrag?.vergelijk !== null;
  const andereUitvoering = p.variants.length > 1;
  const uitleg = (ingevuld: number, wordt: number) => {
    const eenheid = p.quantity.step === 1 ? `hele ${UNIT_NAME[unit].one}` : `${formatQuantity(p.quantity.step)} ${UNIT_NAME[unit].many}`;
    setUitlegBij({
      bij: wordt,
      tekst: wordt > ingevuld && ingevuld > 0
        ? `U vulde ${formatQuantity(ingevuld)} ${UNIT_NAME[unit].many} in. Wij verkopen dit per ${eenheid}, dus wordt het ${formatQuantity(wordt)} ${UNIT_NAME[unit].many}.`
        : wordt < ingevuld
          ? maximumZin(wordt, unit, wordt)
          : "",
    });
  };

  return (
    <li className="grid grid-cols-[80px_minmax(0,1fr)] gap-x-4 py-5 sm:grid-cols-[96px_minmax(0,1fr)_auto] sm:gap-x-5">
      <Link href={href} tabIndex={-1} aria-hidden="true">
        <ImageSlot src={fotoVan(p, v)} alt="" sizes="96px" className="aspect-square w-full rounded-lg bg-mist" />
      </Link>
      <div className="min-w-0">
        <Link href={href} className="text-base font-semibold hover:underline">
          {p.card.title}
        </Link>
        {keuze && <p className="text-klein text-ink-80">{keuze}</p>}
        {/* Bij rolgoed het stuk dat de klant krijgt; bij stuks zegt de teller hieronder genoeg. */}
        {p.rol && !aanvraag && <p className="mt-0.5 text-base">{hoeveelheidRegel(rij)}</p>}
        {bedrag && !aanvraag && (
          <p aria-hidden={!toonEenheidsprijs} className={`text-klein text-ink-80 ${toonEenheidsprijs ? "" : "invisible"}`}>
            {formatMoney(bedrag.perEenheid)} {eenheidInWoorden(unit, p.card.type) || "per stuk"}
            {bedrag.vergelijk !== null && bedrag.vergelijk > bedrag.perEenheid && (
              <s className="ml-2 text-ink-60">
                <span className="sr-only">in plaats van </span>
                {formatMoney(bedrag.vergelijk)}
              </s>
            )}
          </p>
        )}
        {aanvraag && (
          <p className="mt-0.5 text-klein text-ink-80">
            Niet online te koop.{" "}
            <Link href={offerteHref(p, v)} className="font-medium underline underline-offset-2">
              Vraag een offerte aan
            </Link>
          </p>
        )}
        {rij.uitverkocht && <p className="mt-0.5 text-klein text-brand-dark">{p.variants.length > 1 ? "Deze uitvoering is intussen uitverkocht. Kies een andere." : "Dit product is intussen uitverkocht."}</p>}

        {!aanvraag && (
          <div role="group" aria-label={`Hoeveelheid: ${p.card.title}`} className="mt-2 flex">
            <QuantityInput
              unit={unit}
              rule={p.quantity}
              value={line.quantity}
              onChange={(q, erbij) => {
                setUitlegBij({ tekst: "", bij: 0 });
                if (!erbij) return cart.setQuantity(line.variantId, q);
                cart.stap(line.variantId, erbij, p.quantity.max);
                void cart.bevestigd(line.variantId).then(() => {
                  const grens = cart.begrensd(line.variantId);
                  if (grens !== null) uitleg(grens + p.quantity.step, grens);
                });
              }}
              onAfgerond={uitleg}
            />
          </div>
        )}
        <p role="status" className={afgerond ? "mt-2 text-klein" : "sr-only"}>
          {afgerond}
        </p>
        <div className="mt-1 flex flex-wrap gap-x-5">
          {andereUitvoering ? (
            <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={paneel} className={LINK}>
              Wijzigen<span className="sr-only">: {p.card.title}</span>
            </button>
          ) : (
            <button type="button" onClick={onVerlanglijst} className={LINK}>
              Naar uw verlanglijst<span className="sr-only"> verplaatsen: {p.card.title}</span>
            </button>
          )}
          <button type="button" onClick={onVerwijder} className={LINK}>
            Verwijderen<span className="sr-only">: {p.card.title}</span>
          </button>
        </div>
        {andereUitvoering && (
          <div id={paneel} hidden={!open}>
            <div className="flex flex-wrap gap-x-5">
              <Link href={routes.wijzigRegel(p.card.slug, v.id)} className={LINK}>
                Andere uitvoering kiezen
              </Link>
              <button type="button" onClick={onVerlanglijst} className={LINK}>
                Naar uw verlanglijst verplaatsen
              </button>
            </div>
          </div>
        )}
      </div>
      <p className="col-start-2 mt-1 text-base font-semibold tabular-nums sm:col-start-3 sm:row-start-1 sm:mt-0 sm:text-right">
        {bedrag && !aanvraag ? (
          <>
            <span className="sr-only">Regeltotaal </span>
            {formatMoney(bedrag.totaal)}
          </>
        ) : (
          <span className="font-medium text-ink-80">{p ? zonderBedrag(p) : "Prijs op aanvraag"}</span>
        )}
      </p>
    </li>
  );
}

/**
 * Gsm en tablet: totaal en afrekenknop vast onderaan, meteen zichtbaar bij het openen. De pagina
 * krijgt onderaan evenveel ruimte bij, zodat de balk de voettekst niet bedekt. `has-sticky-buybar`
 * schuift de cookiemelding boven de balk. In een heel laag venster (400% ingezoomd) valt hij weg, zoals de koopbalk.
 */
function AfrekenBalk({ mand, tarieven, fout, children }: { mand: Mand; tarieven: Levertarieven; fout: string; children: ReactNode }) {
  const balk = useRef<HTMLDivElement>(null);
  const heeftBedrag = mand.geldig.length > 0;

  useEffect(() => {
    const el = balk.current;
    if (!el) return;
    const stijl = document.documentElement.style;
    // Zoals de koopbalk: --balk-h houdt de cookiemelding en de toetsenbordfocus erboven (globals.css).
    const ruimte = new ResizeObserver(() => {
      document.body.style.paddingBottom = el.offsetHeight ? `${el.offsetHeight}px` : "";
      stijl.setProperty("--balk-h", `${el.offsetHeight}px`);
    });
    ruimte.observe(el);
    document.body.classList.add("has-sticky-buybar");
    return () => {
      document.body.classList.remove("has-sticky-buybar");
      ruimte.disconnect();
      document.body.style.paddingBottom = "";
      stijl.removeProperty("--balk-h");
    };
  }, []);

  const t = mandTotaal(mand, tarieven);
  // Het aantal hoort bij het bedrag: wat niet afgerekend kan worden, telt in geen van beide mee.
  const n = mand.geldig.length || mand.cart.lines.length;
  const levering = !t.inBelgie ? "zonder levering" : t.levering === 0 ? "levering gratis" : `levering ${bedragInZin(t.levering)}`;
  return (
    <div ref={balk} className="fixed inset-x-0 bottom-0 z-40 border-t border-line-strong/40 bg-white px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 md:px-6 [@media(max-height:340px)]:hidden lg:hidden print:hidden">
      {/* Voorgelezen wordt de melding in het overzicht. */}
      {fout && (
        <p aria-hidden="true" className="mb-2 text-klein font-medium text-brand-dark">
          {fout}
        </p>
      )}
      {/* Heeft de klant grote letters ingesteld, dan komt de knop onder het bedrag. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="min-w-0 flex-[1_1_7.5em] text-klein leading-tight">
          <span className="block text-lg font-semibold leading-6 tabular-nums">{heeftBedrag ? formatMoney(t.totaal) : zonderTotaal(mand.rijen)}</span>
          {n} {n === 1 ? "product" : "producten"}
          {heeftBedrag && `, ${levering}`}
        </p>
        {children}
      </div>
    </div>
  );
}
