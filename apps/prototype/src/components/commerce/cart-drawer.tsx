"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MetTelefoon } from "@/components/content/met-telefoon";
import { Drawer } from "@/components/ui/drawer";
import { Icon } from "@/components/ui/icon";
import { ImageSlot } from "@/components/ui/image-slot";
import { Spinner } from "@/components/ui/spinner";
import { QuantityStepper } from "@/components/product/quantity-input";
import { eenheidInWoorden, formatMoney, lineTotal } from "@/lib/catalog/product";
import { routes } from "@/lib/routes";
import { AFHALEN } from "@/lib/site/teksten";
import { useAfrekenen, useMand, type MandRij } from "@/lib/store/use-mand";
import { useCartUi, type Toegevoegd } from "./cart-ui";
import { LaadFout } from "./laad-fout";
import { MandLeeg } from "./mand-leeg";
import { fotoVan, hoeveelheidRegel, keuzeRegel, offerteHref, zonderBedrag, zonderTotaal, maximumZin } from "./mand-regel";
import { RegelWeg } from "./regel-weg";
import { MandTotaal } from "./mand-totaal";

/**
 * De winkelmand als zijpaneel: opent na "In winkelmand" (met een korte bevestiging) en via het
 * winkelmandicoon in de header. Kop en voet staan vast, enkel de productlijst scrolt.
 *
 * Geen eigen toestand voor de mand: regels, bedragen en afrekenen komen uit dezelfde bron als de
 * winkelmandpagina (lib/store/use-mand.ts). Een wijziging staat meteen op het scherm; mislukt ze
 * bij Shopify, dan valt de lijst terug op wat Shopify bevestigde en verschijnt de melding in de voet.
 */
export function CartDrawer({
  open,
  voorladen,
  toegevoegd,
  onClose,
}: {
  open: boolean;
  /** Productgegevens al ophalen vóór het paneel opent (er wordt net iets toegevoegd). */
  voorladen: boolean;
  /** De variant die net toegevoegd werd. */
  toegevoegd: Toegevoegd | null;
  onClose: () => void;
}) {
  const mand = useMand(open || voorladen);
  const { cart, rijen, geldig, geblokkeerd, laden, laadFout } = mand;
  const { tarieven } = useCartUi();
  const kassa = useAfrekenen();
  const inhoud = useRef<HTMLDivElement>(null);
  const [verwijderd, setVerwijderd] = useState("");
  /** De variant waarvan de klant met + het maximum bereikte: daar staat de uitleg bij. */
  const [opMaximum, setOpMaximum] = useState("");

  // Het net toegevoegde product moet meteen in beeld staan, ook onderaan een lange lijst.
  const nieuw = toegevoegd?.variantId;
  useEffect(() => {
    if (!open || !nieuw || laden) return;
    inhoud.current?.querySelector(`[data-variant="${CSS.escape(nieuw)}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, nieuw, laden]);

  const verwijder = async (rij: MandRij) => {
    setVerwijderd("");
    cart.remove(rij.line.variantId);
    // De knop verdwijnt mee met de regel: de focus gaat naar de lijst, niet verloren.
    inhoud.current?.focus();
    // Mislukt het, dan komt de regel terug met een foutmelding: dan is er niets verwijderd.
    if (!(await cart.bevestigd(rij.line.variantId))) setVerwijderd(`${rij.p?.card.title ?? "Het product"} is verwijderd uit uw winkelmand.`);
  };

  // Een melding van de kassa hoort bij deze opening, niet bij de volgende.
  const sluit = () => {
    kassa.wisFout();
    setOpMaximum("");
    onClose();
  };
  const allesVerdwenen = geblokkeerd.every((r) => !r.p);

  const leeg = cart.hydrated && cart.lines.length === 0;
  const melding = kassa.fout || cart.fout || (cart.lines.some((l) => l.variantId === toegevoegd?.bleef) ? "Uw nieuwe keuze zit in de winkelmand, maar de vorige ook nog. Verwijder die hierboven." : "");
  // Loopt er daarna iets mis (een wijziging of de kassa), dan staat er geen "Toegevoegd" meer naast de foutmelding.
  const bevestiging = Boolean(toegevoegd?.vers) && !melding;

  return (
    <Drawer
      open={open}
      onClose={sluit}
      // 460 px zichtbaar op desktop: de site staat daar op zoom 0.9 (globals.css), dus delen door de zoom.
      width="w-[min(100vw,calc(460px/var(--site-zoom,1)))]"
      closeLabel="Winkelmand sluiten"
      title={cart.hydrated && cart.count > 0 ? `Winkelmand (${cart.count})` : "Winkelmand"}
      status={
        toegevoegd ? (
          // Verdwijnt na enkele seconden, maar houdt zijn plaats: de lijst eronder verspringt niet.
          <span
            aria-hidden={!bevestiging}
            className={`flex items-center gap-1.5 font-medium transition-opacity duration-300 motion-reduce:transition-none ${bevestiging ? "opacity-100" : "opacity-0"}`}
          >
            <Icon name="checkCircle" size={18} className="shrink-0 text-success" /> {toegevoegd.gewijzigd ? "Uw winkelmand is gewijzigd" : "Toegevoegd aan uw winkelmand"}
          </span>
        ) : undefined
      }
      footer={
        leeg || laadFout ? undefined : (
          <div>
            {/* Op een laag scherm (telefoon dwars) valt deze toelichting weg: elke regel zegt zelf al waarom ze niet te koop is. */}
            {geblokkeerd.length > 0 && (
              <p role="note" className="mb-3 rounded-[var(--radius-field)] bg-mist p-3 text-klein text-ink-80 [@media(min-height:341px)_and_(max-height:520px)]:hidden">
                {geblokkeerd.length === 1
                  ? `Eén product is ${allesVerdwenen ? "niet meer beschikbaar. Verwijder het om af te rekenen." : "niet online te koop. Verwijder het, of ga naar de winkelmand om het te bewaren."}`
                  : `${geblokkeerd.length} producten zijn ${allesVerdwenen ? "niet meer beschikbaar. Verwijder ze om af te rekenen." : "niet online te koop. Verwijder ze, of ga naar de winkelmand om ze te bewaren."}`}
              </p>
            )}
            {laden ? (
              <div className="h-14 rounded bg-mist motion-safe:animate-pulse" aria-hidden="true" />
            ) : geldig.length > 0 ? (
              <MandTotaal mand={mand} tarieven={tarieven} kort />
            ) : (
              <p className="text-lg font-semibold">{zonderTotaal(rijen)}</p>
            )}
            <p className="mt-1 text-klein text-ink-80 [@media(max-height:640px)]:hidden"><MetTelefoon tekst={AFHALEN} /></p>
            {melding && (
              <p role="alert" className="mt-3 text-klein text-brand-dark">
                {melding}
              </p>
            )}
            {/* Op een laag scherm (telefoon dwars) staan de knoppen naast elkaar, zodat de lijst ruimte houdt. */}
            <div className="mt-4 grid gap-2 [@media(max-height:520px)]:mt-3 [@media(max-height:520px)]:grid-cols-2">
              <button
                type="button"
                onClick={kassa.afrekenen}
                disabled={laden || geblokkeerd.length > 0 || geldig.length === 0}
                // Tijdens het doorsturen blijft de knop focusbaar; een tweede klik doet niets (useAfrekenen).
                aria-disabled={kassa.bezig || undefined}
                className="btn btn-primary w-full aria-disabled:cursor-progress [@media(max-height:520px)]:order-2 [@media(max-height:520px)]:px-3"
              >
                {kassa.bezig ? (
                  <>
                    <Spinner /> Even geduld…
                  </>
                ) : (
                  "Veilig afrekenen"
                )}
              </button>
              <button type="button" onClick={sluit} className="btn btn-outline w-full [@media(max-height:520px)]:px-3">
                Verder winkelen
              </button>
            </div>
            <Link
              href={routes.cart()}
              onClick={sluit}
              className="mx-auto mt-1 flex min-h-11 w-fit items-center text-klein text-ink-80 underline underline-offset-2 hover:text-ink [@media(min-height:341px)_and_(max-height:520px)]:hidden"
            >
              Naar de winkelmand
            </Link>
          </div>
        )
      }
    >
      <div ref={inhoud} tabIndex={-1} className="min-h-full outline-none">
        <p role="status" className="sr-only">
          {verwijderd}
        </p>

        {laadFout ? (
          <LaadFout
            wat="winkelmand"
            onOpnieuw={() => {
              inhoud.current?.focus();
              mand.opnieuwLaden();
            }}
            className="px-5 py-8"
          />
        ) : laden ? (
          <div aria-busy="true">
            <p className="sr-only">Uw winkelmand wordt geladen…</p>
            <ul role="list" aria-hidden="true" className="divide-y divide-line">
              {Array.from({ length: Math.min(Math.max(cart.lines.length, 1), 4) }, (_, i) => (
                <li key={i} className="flex gap-4 px-5 py-4 motion-safe:animate-pulse">
                  <div className="aspect-square w-20 shrink-0 rounded-lg bg-mist sm:w-24" />
                  <div className="flex-1 py-1">
                    <div className="h-4 w-3/4 rounded bg-mist" />
                    <div className="mt-2 h-3 w-1/2 rounded bg-mist" />
                    <div className="mt-5 h-11 w-32 rounded-[var(--radius-field)] bg-mist" />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : leeg ? (
          <MandLeeg kop="h3" onKlik={sluit} className="px-5 py-8" />
        ) : (
          <ul role="list" className="divide-y divide-line">
            {rijen.map((rij) => {
              const { line, p, v, unit, bedrag } = rij;
              if (!p || !v) return <RegelWeg key={line.variantId} rij={rij} onVerwijder={() => void verwijder(rij)} onKlik={sluit} className="px-5 py-4" />;
              const href = routes.product(p.card.slug, v.id);
              const keuze = keuzeRegel(p, v);
              const net = bevestiging && toegevoegd?.variantId === line.variantId;
              /** Niet als een ander tabblad het aantal intussen verlaagde. */
              const vol = opMaximum === line.variantId && line.quantity === p?.quantity.max;
              // De eenheidsprijs staat er enkel als ze iets zegt: bij meer dan één stuk, of bij meter, m², rol, doos.
              // Bij één stuk houdt ze onzichtbaar haar plaats: zo zakt de +-knop niet weg onder de vinger
              // wanneer de klant van 1 naar 2 gaat.
              const toonEenheidsprijs = line.quantity !== 1 || unit !== "stuk";
              return (
                <li
                  key={line.variantId}
                  data-variant={line.variantId}
                  className={`flex gap-4 px-5 py-4 transition-colors duration-500 motion-reduce:transition-none ${net ? "bg-cloud" : ""}`}
                >
                  <Link href={href} onClick={sluit} tabIndex={-1} aria-hidden="true" className="shrink-0">
                    <ImageSlot src={fotoVan(p, v)} alt="" sizes="96px" className="aspect-square w-20 rounded-lg bg-mist max-[359px]:w-16 sm:w-24" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    {/* Bij grote letters komt de prijs onder de naam, anders blijft er van de naam niets over. */}
                    <div className="flex flex-wrap items-start gap-x-3">
                      <div className="min-w-0 flex-[1_1_4.5rem]">
                        <Link href={href} onClick={sluit} className="line-clamp-2 font-medium leading-snug hover:underline">
                          {p.card.title}
                        </Link>
                      </div>
                      {rij.aanvraag || !bedrag ? (
                        <p className="ml-auto shrink-0 text-right text-klein font-medium text-ink-80">{zonderBedrag(p)}</p>
                      ) : (
                        // Vaste minimumbreedte: een breder bedrag laat de productnaam niet opnieuw afbreken.
                        <div className="ml-auto min-w-[6.5rem] shrink-0 text-right tabular-nums">
                          <p className="font-semibold">
                            <span className="sr-only">Regeltotaal </span>
                            {formatMoney(bedrag.totaal)}
                          </p>
                          {bedrag.vergelijk !== null && bedrag.vergelijk > bedrag.perEenheid && (
                            <s className="block text-klein text-ink-60">
                              <span className="sr-only">in plaats van </span>
                              {formatMoney(lineTotal(bedrag.vergelijk, line.quantity))}
                            </s>
                          )}
                          <p aria-hidden={!toonEenheidsprijs} className={`text-klein text-ink-60 ${toonEenheidsprijs ? "" : "invisible"}`}>
                            {formatMoney(bedrag.perEenheid)} {eenheidInWoorden(unit, p.card.type) || "per stuk"}
                          </p>
                        </div>
                      )}
                    </div>

                    {keuze && <p className="text-klein text-ink-80">{keuze}</p>}
                    {/* Bij rolgoed het stuk dat de klant krijgt; bij stuks zegt de teller hieronder genoeg. */}
                    {p.rol && !rij.aanvraag && <p className="text-klein">{hoeveelheidRegel(rij)}</p>}

                    {rij.aanvraag && (
                      <p className="mt-1 text-klein text-ink-80">
                        Niet online te koop.{" "}
                        <Link href={offerteHref(p, v)} onClick={sluit} className="font-medium underline underline-offset-2">
                          Vraag een offerte aan
                        </Link>
                      </p>
                    )}
                    {rij.uitverkocht && <p className="mt-1 text-klein text-brand-dark">{p.variants.length > 1 ? "Deze uitvoering is intussen uitverkocht. Kies een andere." : "Dit product is intussen uitverkocht."}</p>}

                    <div className="mt-2 flex items-center justify-between gap-3">
                      {rij.aanvraag ? <span /> : (
                        <QuantityStepper
                          unit={unit}
                          rule={p.quantity}
                          value={line.quantity}
                          onChange={(_, erbij = 0) => {
                            setOpMaximum("");
                            cart.stap(line.variantId, erbij, p.quantity.max);
                            void cart.bevestigd(line.variantId).then(() => cart.begrensd(line.variantId) !== null && setOpMaximum(line.variantId));
                          }}
                          onMaximum={() => setOpMaximum(line.variantId)}
                          naam={p.card.title}
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => void verwijder(rij)}
                        className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-ink-60 hover:bg-mist hover:text-ink"
                        aria-label={`${p.card.title} verwijderen`}
                      >
                        <Icon name="trash" size={20} />
                      </button>
                    </div>
                    <p role="status" className={vol ? "mt-2 text-klein" : "sr-only"}>
                      {vol && maximumZin(line.quantity, unit, line.quantity)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Drawer>
  );
}
