"use client";

import posthog from "posthog-js";
import { useEffect, useRef, useState } from "react";
import { SITE } from "@/lib/site/config";
import { lopendeKassa, SHOPIFY_CART, useCart } from "./stores";
import { isGeblokkeerd, mandBedragen, mandRij } from "./mand-rekenen";
import { useProducts } from "./use-products";

export type { MandBedrag, MandRij } from "./mand-rekenen";

/**
 * De winkelmand zoals de schermen ze tonen: de winkelmandpagina (cart-view.tsx) en het
 * zijpaneel (cart-drawer.tsx) rekenen met dezelfde regels en hetzelfde subtotaal.
 *
 * - Regels en hoeveelheden komen uit de mand (useCart: Shopify of lokaal).
 * - Naam, foto, eenheid en beschikbaarheid komen uit de catalogus, beschikbaarheid live uit Shopify.
 * - Bedragen: zodra Shopify een regel bevestigd heeft, tonen we wat Shopify aanrekent (dat is wat
 *   de kassa toont). Loopt het scherm nog vooruit op Shopify, of leeft de mand lokaal, dan rekenen
 *   we met de catalogusprijs.
 *
 * `actief = false`: nog geen productgegevens ophalen (het zijpaneel is nog nooit geopend).
 */
export function useMand(actief = true) {
  const cart = useCart();
  // Beschikbaarheid live uit Shopify: een intussen uitverkochte uitvoering ziet de klant hier al.
  const { map, loading, mislukt, opnieuw } = useProducts(actief ? cart.lines.map((l) => l.productId) : [], { live: true });
  /** De mand zelf of haar productgegevens konden niet opgehaald worden. */
  const laadFout = cart.laadFout || (mislukt && cart.lines.length > 0);
  const laden = !laadFout && (!cart.hydrated || (loading && cart.lines.length > 0));

  const rijen = cart.lines.map((line) => mandRij(line, map.get(line.productId), cart.kosten));
  const geblokkeerd = laden || laadFout ? [] : rijen.filter(isGeblokkeerd);
  const { geldig, subtotaal, bestelwaarde, besparing } = mandBedragen(rijen, cart.bestelkorting);

  return { cart, rijen, geldig, geblokkeerd, subtotaal, bestelwaarde, besparing, laden, laadFout, opnieuwLaden: cart.laadFout ? cart.opnieuwLaden : opnieuw };
}

/**
 * "Afrekenen": vraagt bij /api/kassa de kassa-URL van de mand op (daar wordt elke regel opnieuw
 * gecontroleerd op etalage, prijs en beschikbaarheid) en stuurt door naar de beveiligde
 * Shopify-kassa. Eén verzoek tegelijk: een tweede klik doet niets.
 */
export function useAfrekenen() {
  const cart = useCart();
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState("");
  const wisFout = () => setFout("");
  // De melding hoort bij de mand van dat moment: wijzigt de klant iets, dan is ze weg, ook als hij het terugzet.
  const inhoud = cart.lines.map((l) => `${l.variantId}x${l.quantity}`).sort().join(",");
  const [vorige, setVorige] = useState(inhoud);
  if (vorige !== inhoud) {
    setVorige(inhoud);
    setFout("");
  }
  const loopt = useRef(false);

  // Met "terug" uit de Shopify-kassa (bfcache) stond de knop nog op "Even geduld…".
  useEffect(() => {
    const terug = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      loopt.current = false;
      setBezig(false);
    };
    window.addEventListener("pageshow", terug);
    return () => window.removeEventListener("pageshow", terug);
  }, []);

  const afrekenen = async () => {
    if (loopt.current) return;
    loopt.current = true;
    setBezig(true);
    setFout("");
    try {
      // Shopify-mand: eerst wachten tot de laatste wijziging bevestigd is, anders rekent de klant een
      // oudere mand af. Mislukte die wijziging, dan staat de melding in cart.fout en gaat de klant niet door.
      const wijzigingMislukt = await cart.bevestigd();
      if (!wijzigingMislukt) {
        const lines = cart.lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity }));
        const res = await fetch("/api/kassa", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lines }),
        });
        const data = (await res.json()) as { checkoutUrl?: string; cartId?: string; error?: string };
        if (data.checkoutUrl) {
          // Lokale mand: onthouden welke cart naar de kassa ging; na betaling verdwijnen die regels
          // (kassa-opvolging.tsx). De Shopify-mand verdwijnt vanzelf zodra ze afgerekend is.
          if (data.cartId && !SHOPIFY_CART) lopendeKassa.start(data.cartId, lines);
          posthog.capture("checkout_started", { line_count: lines.length, variant_ids: lines.map((l) => l.variantId) });
          window.location.href = data.checkoutUrl;
          // De knop blijft op "Even geduld…" tot de kassa geladen is.
          return;
        }
        setFout(data.error ?? `Afrekenen lukte niet. Probeer het opnieuw, of bel ons: ${SITE.phone.display}.`);
      }
    } catch {
      setFout(`Afrekenen lukte niet. Probeer het opnieuw, of bel ons: ${SITE.phone.display}.`);
    }
    loopt.current = false;
    setBezig(false);
  };

  return { afrekenen, bezig, fout, wisFout };
}
