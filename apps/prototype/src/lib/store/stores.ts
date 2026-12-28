"use client";

import { useCallback } from "react";
import type { CartLine, WishlistItem } from "@/lib/catalog/types";
import { createLocalStore } from "./local-store";
import { GEEN_KOSTEN, LAND_VAN_DE_SITE, useShopifyCart, type MandKosten } from "./shopify-cart";

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null;

/* ---------------- Winkelmand ---------------- */

const cartStore = createLocalStore<CartLine[]>("brunic:winkelmand:v1", [], (raw) =>
  Array.isArray(raw)
    ? raw
        .filter(
          (l): l is CartLine =>
            isObj(l) && typeof l.productId === "string" && typeof l.variantId === "string" && typeof l.quantity === "number" && l.quantity > 0,
        )
        .slice(0, 100)
    : [],
);

/** Afronden op 2 decimalen — meterware (0,5 m) mag geen 2,4999999 worden. */
const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Waar leeft de winkelmand? Met NEXT_PUBLIC_SHOPIFY_WINKELMAND=1 in Shopify (lib/store/shopify-cart.ts),
 * anders lokaal in de browser zoals voorheen. De hook houdt in beide gevallen dezelfde vorm, dus
 * de schermen merken het verschil niet. Terugdraaien = de variabele weghalen en opnieuw bouwen.
 */
export const SHOPIFY_CART = process.env.NEXT_PUBLIC_SHOPIFY_WINKELMAND === "1";

const DOE_NIETS = () => {};
/** De lokale mand wijzigt meteen: er valt niets af te wachten en er kan niets mislukken. */
const METEEN_BEVESTIGD: (variantId?: string) => Promise<string> = () => Promise.resolve("");
/** Lokaal weet `add` meteen of het maximum bereikt is. */
const NOOIT_BEGRENSD: (variantId: string) => number | null = () => null;
/** Bedragen van Shopify zijn er enkel bij de Shopify-mand; lokaal rekent het scherm met de catalogusprijs. */
const LOKALE_KOSTEN: MandKosten = GEEN_KOSTEN;

function useLocalCart() {
  const [lines, hydrated] = cartStore.useStore();

  /**
   * Voegt toe en begrenst op `max` (de hoeveelheidsregel van het product).
   * @returns de nieuwe regelhoeveelheid en of de bovengrens bereikt werd.
   */
  const add = useCallback((productId: string, variantId: string, quantity: number, max = Number.POSITIVE_INFINITY) => {
    const existing = cartStore.get().find((l) => l.variantId === variantId);
    const wanted = round2((existing?.quantity ?? 0) + quantity);
    const next = Math.min(max, wanted);
    cartStore.set((prev) =>
      existing ? prev.map((l) => (l.variantId === variantId ? { ...l, quantity: next } : l)) : [...prev, { productId, variantId, quantity: next }],
    );
    return { quantity: next, capped: wanted > max };
  }, []);

  const setQuantity = useCallback((variantId: string, quantity: number) => {
    cartStore.set((prev) =>
      quantity <= 0 ? prev.filter((l) => l.variantId !== variantId) : prev.map((l) => (l.variantId === variantId ? { ...l, quantity: round2(quantity) } : l)),
    );
  }, []);

  const stap = useCallback((variantId: string, erbij: number, max = Number.POSITIVE_INFINITY) => {
    cartStore.set((prev) => prev.map((l) => (l.variantId === variantId ? { ...l, quantity: Math.min(max, round2(l.quantity + erbij)) } : l)));
  }, []);

  const remove = useCallback((variantId: string) => {
    cartStore.set((prev) => prev.filter((l) => l.variantId !== variantId));
  }, []);

  // `laadFout`, `bezig`, `fout`, `kosten`, `bestelkorting` en wachten op bevestiging bestaan enkel bij de Shopify-mand; lokaal kan een wijziging niet mislukken.
  return {
    lines,
    hydrated,
    add,
    setQuantity,
    stap,
    remove,
    count: lines.length,
    laadFout: false,
    opnieuwLaden: DOE_NIETS,
    bezig: false,
    fout: "",
    wisFout: DOE_NIETS,
    bevestigd: METEEN_BEVESTIGD,
    begrensd: NOOIT_BEGRENSD,
    kosten: LOKALE_KOSTEN,
    bestelkorting: 0,
    land: LAND_VAN_DE_SITE,
  };
}

/** De winkelmand van de bezoeker. Dezelfde hook voor beide opzetten (zie SHOPIFY_CART). */
export const useCart: () => ReturnType<typeof useLocalCart> = SHOPIFY_CART ? useShopifyCart : useLocalCart;

/* ---------------- Lopende kassa ---------------- */

/**
 * De Shopify-cart waarmee de klant naar de kassa ging, met de regels van dat moment. Is die
 * cart afgerekend, dan halen we precies die regels uit de lokale winkelmand
 * (components/commerce/kassa-opvolging.tsx) — zo staat een betaalde bestelling niet opnieuw
 * in de winkelmand. Regels die de klant daarna nog toevoegde, blijven staan.
 */
export type LopendeKassa = { cartId: string; at: number; lines: { variantId: string; quantity: number }[] };

/** Shopify laat een niet-afgerekende cart na ±10 dagen vervallen; daarna weten we niets meer. */
export const KASSA_GELDIG_MS = 9 * 24 * 3600 * 1000;

const kassaStore = createLocalStore<LopendeKassa | null>("brunic:kassa:v1", null, (raw) =>
  isObj(raw) && typeof raw.cartId === "string" && typeof raw.at === "number" && Array.isArray(raw.lines)
    ? {
        cartId: raw.cartId,
        at: raw.at,
        lines: raw.lines.filter((l): l is { variantId: string; quantity: number } => isObj(l) && typeof l.variantId === "string" && typeof l.quantity === "number"),
      }
    : null,
);

export const lopendeKassa = {
  get: () => kassaStore.get(),
  start: (cartId: string, lines: LopendeKassa["lines"]) => kassaStore.set({ cartId, at: Date.now(), lines }),
  stop: () => kassaStore.set(null),
  /** Cart afgerekend: de afgerekende hoeveelheden uit de winkelmand halen. */
  afgerond: (k: LopendeKassa) => {
    const betaald = new Map(k.lines.map((l) => [l.variantId, l.quantity]));
    cartStore.set((prev) =>
      prev.flatMap((l) => {
        const q = betaald.get(l.variantId);
        if (q === undefined) return [l];
        const rest = round2(l.quantity - q);
        return rest > 0 ? [{ ...l, quantity: rest }] : [];
      }),
    );
    kassaStore.set(null);
  },
};

/* ---------------- Verlanglijst ---------------- */

export const MAX_WISHLIST = 50;

/**
 * `open`: de klant bewaarde het product zonder een uitvoering te kiezen (het hartje op een kaart).
 * `variantId` is dan de uitvoering waarop de productpagina opent; de lijst toont ze als voorbeeld.
 */
export type VerlanglijstItem = WishlistItem & { open?: boolean };

/** Eén plaats op de lijst per uitvoering: twee kleuren van dezelfde stof staan naast elkaar. */
export const verlanglijstSleutel = (i: Pick<WishlistItem, "productId" | "variantId">) => i.variantId ?? `product:${i.productId}`;

// Zelfde sleutel in de browser als vroeger: een oude lijst (hoogstens één uitvoering per product, soms
// zonder variant) blijft geldig. Ontbrekende varianten vult components/commerce/verlanglijst-aanvullen.tsx aan.
const wishlistStore = createLocalStore<VerlanglijstItem[]>("brunic:verlanglijst:v1", [], (raw) => {
  if (!Array.isArray(raw)) return [];
  const gezien = new Set<string>();
  return raw
    .filter((i): i is VerlanglijstItem => isObj(i) && typeof i.productId === "string" && (i.variantId === undefined || typeof i.variantId === "string"))
    .filter((i) => !gezien.has(verlanglijstSleutel(i)) && gezien.add(verlanglijstSleutel(i)))
    .slice(0, MAX_WISHLIST);
});

/** Wat een tik op het hartje deed. `meer` = er staan meerdere uitvoeringen van dit product op de lijst; er is niets gewijzigd. */
export type VerlanglijstUitkomst = "toegevoegd" | "verwijderd" | "vol" | "meer";

/**
 * Staat dit al op de lijst? Met een variant telt enkel die uitvoering (variant-ID's zijn uniek over
 * de hele winkel). Een plaats zonder variant wacht nog op aanvulling en telt voor elke uitvoering.
 */
const staatErop = (items: VerlanglijstItem[], productId: string, variantId?: string) =>
  items.some((i) => (variantId && i.variantId ? i.variantId === variantId : i.productId === productId));

export function useWishlist() {
  const [items, hydrated] = wishlistStore.useStore();

  const has = useCallback((productId: string, variantId?: string) => staatErop(items, productId, variantId), [items]);

  /** Zet iets op de lijst; stond het er al, dan verandert er niets. @returns false als de lijst vol is. */
  const add = useCallback((productId: string, variantId?: string): boolean => {
    const prev = wishlistStore.get();
    if (staatErop(prev, productId, variantId)) return true;
    if (prev.length >= MAX_WISHLIST) return false;
    wishlistStore.set([...prev, { productId, variantId, addedAt: new Date().toISOString() }]);
    return true;
  }, []);

  /** Een doorgestuurde lijst bij de eigen lijst voegen: enkel aanvullen, nooit iets vervangen. */
  const addAll = useCallback(
    (nieuw: { productId: string; variantId?: string }[]) => {
      const voor = wishlistStore.get().length;
      const geenPlaats = nieuw.filter((n) => !add(n.productId, n.variantId)).length;
      return { toegevoegd: wishlistStore.get().length - voor, geenPlaats };
    },
    [add],
  );

  const toggle = useCallback(
    (productId: string, variantId?: string): VerlanglijstUitkomst => {
      const prev = wishlistStore.get();
      if (!staatErop(prev, productId, variantId)) return add(productId, variantId) ? "toegevoegd" : "vol";
      const treffers = prev.filter((i) => staatErop([i], productId, variantId));
      // Een kaart zonder gekozen kleur haalt enkel weg wat ze zelf bewaarde, nooit alle gekozen kleuren tegelijk.
      const weg = treffers.length === 1 ? treffers[0] : treffers.find((i) => !i.variantId || i.open);
      if (!weg) return "meer";
      wishlistStore.set(prev.filter((i) => i !== weg));
      return treffers.length > 1 ? "meer" : "verwijderd";
    },
    [add],
  );

  const remove = useCallback((item: VerlanglijstItem) => {
    const sleutel = verlanglijstSleutel(item);
    wishlistStore.set((p) => p.filter((i) => verlanglijstSleutel(i) !== sleutel));
  }, []);
  const clear = useCallback(() => wishlistStore.set([]), []);

  /** Plaatsen zonder variant invullen met de uitvoering waarop de productpagina opent. */
  const vulAan = useCallback((standaard: Map<string, { productId: string; variantId: string }>) => {
    wishlistStore.set((prev) => {
      const gekozen = new Set(prev.map((i) => i.variantId));
      return prev.flatMap((i) => {
        const s = i.variantId ? undefined : standaard.get(i.productId);
        if (!s) return [i];
        // Die uitvoering staat er al apart op: dan is deze plaats dubbel.
        if (gekozen.has(s.variantId)) return [];
        gekozen.add(s.variantId);
        return [{ ...i, ...s, open: true }];
      });
    });
  }, []);

  return { items, hydrated, has, add, addAll, toggle, remove, clear, vulAan, count: items.length };
}

/* ---------------- Recent bekeken ---------------- */

const recentStore = createLocalStore<string[]>("brunic:recent:v1", [], (raw) =>
  Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string").slice(0, 12) : [],
);

export function useRecentlyViewed() {
  const [ids, hydrated] = recentStore.useStore();
  const track = useCallback((productId: string) => {
    recentStore.set((prev) => [productId, ...prev.filter((id) => id !== productId)].slice(0, 12));
  }, []);
  return { ids, hydrated, track };
}
