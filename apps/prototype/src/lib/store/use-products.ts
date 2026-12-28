"use client";

import { useEffect, useState } from "react";
import type { Availability, LeverKlasse, Price, QuantityRule, SalesUnit } from "@/lib/catalog/types";
import type { RolInfo } from "@/lib/catalog/rol";
import type { CardProduct } from "@/lib/catalog/view";

export type LiteVariant = {
  id: string;
  sku: string;
  label: string;
  /** `label` zonder de rolbreedte, enkel als de klant die breedte zelf kiest: "Beige · 162L". Kan leeg zijn. */
  keuze?: string;
  price: Price | null;
  availability: Availability;
  /** Foto van deze uitvoering, enkel als die verschilt van de kaartfoto (bv. een andere kleur). null = ze heeft er geen (zie fotoVan in commerce/mand-regel.ts). */
  image?: string | null;
  /** Rolbreedte in cm van deze uitvoering (vinyl, vasttapijt), als die vastligt. */
  rolCm?: number;
};
export type LiteProduct = {
  card: CardProduct;
  unit: SalesUnit;
  quantity: QuantityRule;
  pricing: "fixed" | "on-request";
  /** Heeft een prijs, maar de rolmaat ontbreekt: enkel met een offerte (lib/catalog/product.ts). */
  viaOfferte?: true;
  /** Leverkost: behang en tapijten zijn licht, al de rest zwaar (lib/site/verzending.ts). */
  leverklasse: LeverKlasse;
  rol?: RolInfo;
  /** De uitvoering waarop de productpagina opent. */
  standaardId?: string;
  variants: LiteVariant[];
  /** Shopify-producten die in dit ontwerp opgingen: oude ID's/slugs uit winkelmand of verlanglijst. */
  aliases?: { id: string; slug: string }[];
};

type Soort = "ids" | "slugs";
const nieuw = () => ({ ids: new Map<string, LiteProduct>(), slugs: new Map<string, LiteProduct>() });
/**
 * Cache per sleutelsoort (id of slug), gedeeld over alle componenten. Twee varianten:
 * `live` (beschikbaarheid live uit Shopify — winkelmand en productpagina) en de gewone
 * momentopname (verlanglijst, recent bekeken, offerteformulier).
 */
const caches = { live: nieuw(), snapshot: nieuw() };
/** Vanaf de zoveelste nieuwe poging (na ongeveer 5 seconden) weet de klant dat het niet lukt. */
const MELD_NA = 2;
/** Sleutels die de catalogus niet (meer) kent — bv. een product dat verdween. */
const gone = { ids: new Set<string>(), slugs: new Set<string>() };

function useLookup(kind: Soort, keys: string[], live = false) {
  const bron = live ? caches.live : caches.snapshot;
  const cache = bron[kind];
  const weg = gone[kind];
  const key = [...new Set(keys)].sort().join(",");
  const [, force] = useState(0);
  /** Haperde de verbinding, dan nog enkele keren opnieuw. Telt per lijst: een nieuwe lijst begint weer bij nul. */
  const [mislukt, setMislukt] = useState({ key, keer: 0 });
  const poging = mislukt.key === key ? mislukt.keer : 0;

  useEffect(() => {
    const missing = key.split(",").filter((k) => k && !cache.has(k) && !weg.has(k));
    if (missing.length === 0) return;
    let cancelled = false;
    let opnieuw: number | undefined;
    fetch(`/api/producten?${kind}=${encodeURIComponent(missing.join(","))}${live ? "&live=1" : ""}`)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((data: { products: LiteProduct[] }) => {
        for (const p of data.products) {
          for (const a of [p.card, ...(p.aliases ?? [])]) {
            bron.ids.set(a.id, p);
            bron.slugs.set(a.slug, p);
          }
        }
        for (const k of missing) if (!cache.has(k)) weg.add(k);
        if (!cancelled) force((n) => n + 1);
      })
      .catch(() => {
        if (!cancelled && poging < 4) opnieuw = window.setTimeout(() => setMislukt({ key, keer: poging + 1 }), 1500 * (poging + 1));
      });
    return () => {
      cancelled = true;
      window.clearTimeout(opnieuw);
    };
  }, [key, kind, live, bron, cache, weg, poging]);

  const map = new Map<string, LiteProduct>();
  for (const k of keys) {
    const p = cache.get(k);
    if (p) map.set(k, p);
  }
  const complete = keys.every((k) => cache.has(k) || weg.has(k));
  return {
    map,
    loading: !complete,
    /** Na enkele mislukte pogingen: het scherm zegt dat het niet lukt. Intussen proberen we stil nog even verder. */
    mislukt: !complete && poging >= MELD_NA,
    opnieuw: () => setMislukt({ key, keer: 0 }),
  };
}

/**
 * Haalt productgegevens op voor een lijst product-ID's (met eenvoudige cache).
 * `live`: beschikbaarheid per variant live uit Shopify i.p.v. uit de momentopname.
 */
export function useProducts(ids: string[], opts: { live?: boolean } = {}) {
  return useLookup("ids", ids, opts.live);
}

/** Idem, op slug (bv. ?product=… in de URL van het offerteformulier). */
export function useProductsBySlug(slugs: string[]) {
  return useLookup("slugs", slugs);
}
