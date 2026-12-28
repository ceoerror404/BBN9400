"use client";

import { SITE } from "@/lib/site/config";
import { createEmptyCartErrors, EMPTY_CART_DATA, type CartData, type CartState } from "@shopify/hydrogen";
import { useSyncExternalStore } from "react";
import type { CartLine } from "@/lib/catalog/types";

/**
 * De winkelmand in Shopify (Storefront Cart API) — de bron van waarheid, zoals bij elke
 * Shopify-winkel. De browser praat enkel met onze eigen route /api/cart
 * (lib/shopify/winkelmand-handlers.ts); die bewaakt de etalageproducten en zet de `cart`-cookie.
 *
 * Hoe het werkt:
 * - Elke wijziging is een doel per variant. Een ingetikt aantal is vast ("variant X moet op 3 staan");
 *   toevoegen en de knoppen − en + tellen erbij of eraf ("één meer dan wat Shopify nu heeft"), zodat een
 *   wijziging in een ander tabblad blijft tellen. Het scherm toont het doel meteen; op de achtergrond gaat
 *   één verzoek tegelijk naar Shopify. Meerdere klikken op dezelfde variant vallen samen: niets telt dubbel.
 * - Weigert Shopify of valt de verbinding weg, dan valt het scherm terug op wat Shopify
 *   bevestigde en verschijnt een melding. Er wordt niet vanzelf opnieuw geprobeerd.
 * - Metingen (toegevoegd/verwijderd) leidt Shopify's tracker af uit de bevestigde mand
 *   (`analyticsStore`), nooit uit wat het scherm al vooruit toont.
 *
 * - Ophalen en wijzigen lopen nooit door elkaar. Kent dit tabblad de mand al en wordt ze net ververst
 *   (de klant keert terug), dan wacht een wijziging op dat antwoord, hoogstens WACHT_OP_OPHALING_MS.
 *   In elk ander geval breekt de wijziging de ophaling af: haar antwoord is van vóór de wijziging en mag
 *   de nieuwe mand niet meer overschrijven.
 * - Na een bevestigde wijziging verversen de andere zichtbare tabbladen (storage-event).
 *
 * Deze store hangt niet af van Shopify's scripts: de mand werkt ook met een adblocker.
 */

const EINDPUNT = "/api/cart";
/** De site verkoopt enkel in België (lib/shopify/hydrogen.ts → shopifyI18n): elke nieuwe mand krijgt dit land. */
export const LAND_VAN_DE_SITE = "BE";
const kortId = (gid: string) => gid.split("/").pop() ?? gid;
const variantGid = (id: string) => (id.startsWith("gid://") ? id : `gid://shopify/ProductVariant/${id}`);

type Doel = {
  productId: string;
  /** Het vaste aantal; bij een optelling (`erbij`) niet gebruikt. */
  quantity: number;
  /** Erbij (of eraf, negatief) tegenover wat Shopify het laatst bevestigde. null = een vast aantal. */
  erbij: number | null;
  /** Bovengrens van het product, ook als de mand elders intussen groeide. */
  max: number;
};

/** Waar een doel op uitkomt als Shopify nu `bekend` stuks heeft. De knop − verwijdert nooit, en haalt ook niets terug. */
function uitkomst(doel: Doel, bekend: number): number {
  if (doel.erbij === null) return doel.quantity;
  if (doel.erbij < 0) return bekend === 0 ? 0 : Math.max(1, bekend + doel.erbij);
  return doel.erbij === 0 ? bekend : Math.min(doel.max, bekend + doel.erbij);
}

/** Per variant: het maximum waarop een optelling bleef steken toen ze bij Shopify aankwam. Het scherm dacht dat er nog plaats was: een ander tabblad was voor. */
const begrensd = new Map<string, number>();

type Toestand = {
  /** Wat Shopify het laatst bevestigde; null = (nog) geen mand. */
  cart: CartData | null;
  /** We weten wat er in de mand zit (opgehaald, of bevestigd na een wijziging). */
  geladen: boolean;
  /** Ophalen mislukte en er is niets bekend: de schermen zeggen dat, in plaats van "uw winkelmand is leeg". */
  laadFout: boolean;
  /** Doel per variant (kort ID) dat nog niet bevestigd is. Uitkomst 0 = verwijderen. */
  doelen: ReadonlyMap<string, Doel>;
  bezig: boolean;
  fout: string;
};

/** De varianten waarvan de wijziging mislukte. De melding blijft tot de klant net die regel weer wijzigt, niet tot hij een andere aanraakt. */
const foutVan = new Set<string>();

let toestand: Toestand = { cart: null, geladen: false, laadFout: false, doelen: new Map(), bezig: false, fout: "" };
const luisteraars = new Set<() => void>();
/** Luisteraars van Shopify's cart-tracker: krijgen de toestand in Shopify's vorm. */
const analyticsLuisteraars = new Set<(state: CartState) => void>();

function zet(deel: Partial<Toestand>) {
  const bevestigdGewijzigd = "cart" in deel || "bezig" in deel;
  toestand = { ...toestand, ...deel };
  regelsCache = null;
  luisteraars.forEach((l) => l());
  if (bevestigdGewijzigd) {
    const state = analyticsState();
    analyticsLuisteraars.forEach((l) => l(state));
  }
}

/* ---------------- regels zoals de site ze kent ---------------- */

let regelsCache: CartLine[] | null = null;
const LEEG: CartLine[] = [];

function regels(): CartLine[] {
  if (regelsCache) return regelsCache;
  const uit: CartLine[] = [];
  const gezien = new Set<string>();
  for (const line of toestand.cart?.lines.nodes ?? []) {
    if (!line.merchandise) continue;
    const variantId = kortId(line.merchandise.id);
    gezien.add(variantId);
    const doel = toestand.doelen.get(variantId);
    const quantity = doel ? uitkomst(doel, line.quantity) : line.quantity;
    const productId = typeof line.merchandise.product.id === "string" ? kortId(line.merchandise.product.id) : (doel?.productId ?? "");
    if (quantity > 0) uit.push({ productId, variantId, quantity });
  }
  // Nieuwe regels die Shopify nog niet bevestigde.
  for (const [variantId, doel] of toestand.doelen) if (!gezien.has(variantId) && uitkomst(doel, 0) > 0) uit.push({ productId: doel.productId, variantId, quantity: uitkomst(doel, 0) });
  regelsCache = uit.length ? uit : LEEG;
  return regelsCache;
}

/* ---------------- bedragen zoals Shopify ze aanrekent ---------------- */

/**
 * Per variant (kort ID): de bevestigde hoeveelheid en wat Shopify daarvoor aanrekent, in euro
 * incl. btw. Dit is wat de kassa zal tonen; de schermen gebruiken het zodra een regel bevestigd is
 * (lib/store/use-mand.ts). `vergelijk` = doorstreepte prijs per eenheid, enkel als die hoger ligt.
 */
export type MandKosten = ReadonlyMap<string, { quantity: number; totaal: number; perEenheid: number; vergelijk: number | null }>;
export const GEEN_KOSTEN: MandKosten = new Map();

let kostenVan: CartData | null = null;
let kostenCache: MandKosten = GEEN_KOSTEN;

function kosten(): MandKosten {
  if (kostenVan === toestand.cart) return kostenCache;
  kostenVan = toestand.cart;
  const uit = new Map<string, { quantity: number; totaal: number; perEenheid: number; vergelijk: number | null }>();
  for (const line of toestand.cart?.lines.nodes ?? []) {
    // De site toont euro: een bedrag in een andere munt laten we liever weg dan het fout te tonen.
    if (!line.merchandise || line.cost.totalAmount.currencyCode !== "EUR") continue;
    const totaal = Number(line.cost.totalAmount.amount);
    const perEenheid = Number(line.cost.amountPerQuantity.amount);
    if (!Number.isFinite(totaal) || !Number.isFinite(perEenheid)) continue;
    const vergelijk = Number(line.cost.compareAtAmountPerQuantity?.amount);
    uit.set(kortId(line.merchandise.id), { quantity: line.quantity, totaal, perEenheid, vergelijk: vergelijk > perEenheid ? vergelijk : null });
  }
  kostenCache = uit.size ? uit : GEEN_KOSTEN;
  return kostenCache;
}

/**
 * Korting op de hele bestelling (kortingscode, automatische korting), in euro: wat Shopify van het
 * totaal aftrekt bovenop de bedragen per regel. Tijdens een wijziging de laatst bevestigde waarde.
 */
function bestelkorting(): number {
  const cart = toestand.cart;
  if (!cart || cart.cost.totalAmount.currencyCode !== "EUR") return 0;
  const regelsInCenten = cart.lines.nodes.reduce((som, l) => som + Math.round(Number(l.cost.totalAmount.amount) * 100), 0);
  const korting = regelsInCenten - Math.round(Number(cart.cost.totalAmount.amount) * 100);
  return korting > 0 ? korting / 100 : 0;
}

/** Het land van levering op de mand. Nog geen mand, of geen land erop: de markt van de site. */
function land(): string {
  return (toestand.cart?.buyerIdentity as { countryCode?: string | null } | undefined)?.countryCode ?? LAND_VAN_DE_SITE;
}

/* ---------------- verkeer met /api/cart ---------------- */

type Antwoord = { cart?: CartData | null; userErrors?: { message: string }[]; error?: { code?: string; message?: string } };

/** De `cart`-cookie wijst naar een mand die niet meer bestaat (afgerekend of vervallen): weg ermee, de volgende toevoeging maakt een nieuwe. */
function wisCartCookie() {
  try {
    document.cookie = "cart=; Path=/; SameSite=Lax; Max-Age=0";
  } catch {
    /* cookies geblokkeerd: dan was er ook geen */
  }
}

/**
 * Eenmalig: wie nog een mand uit de vorige opzet heeft (lokaal bewaard, lib/store/stores.ts),
 * krijgt die regels in zijn Shopify-mand. Wat niet online te koop is, weigert de server.
 */
const OUDE_SLEUTEL = "brunic:winkelmand:v1";
function neemLokaleMandOver() {
  try {
    const ruw = window.localStorage.getItem(OUDE_SLEUTEL);
    if (!ruw) return;
    window.localStorage.removeItem(OUDE_SLEUTEL);
    const oud = JSON.parse(ruw) as unknown;
    if (!Array.isArray(oud)) return;
    for (const l of oud.slice(0, 100)) {
      // Wat de klant intussen zelf koos, gaat voor.
      if (l && huidig(l.variantId)) continue;
      if (l && typeof l.productId === "string" && typeof l.variantId === "string" && typeof l.quantity === "number" && l.quantity >= 1) {
        zetDoel(l.productId, l.variantId, Math.round(l.quantity));
      }
    }
  } catch {
    /* geen lokale opslag: niets over te nemen */
  }
}

/**
 * De ophaling die nu loopt. Een wijziging wacht ze af of breekt ze af (`verwerk`): kwam haar antwoord ná de
 * bevestiging, dan stond de mand weer zoals ervoor, en wiste een antwoord zonder mand de nieuwe `cart`-cookie.
 */
let ophaling: AbortController | null = null;
let ophalingKlaar: Promise<void> = Promise.resolve();

function laad(): Promise<void> {
  ophaling?.abort();
  ophaling = new AbortController();
  ophalingKlaar = haalOp(ophaling);
  return ophalingKlaar;
}

async function haalOp(deze: AbortController): Promise<void> {
  try {
    const res = await fetch(EINDPUNT, { cache: "no-store", headers: { Accept: "application/json" }, signal: deze.signal });
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as Antwoord;
    if (deze.signal.aborted) return;
    if (!data.cart) wisCartCookie();
    zet({ cart: data.cart ?? null, geladen: true, laadFout: false });
    if (!data.cart) neemLokaleMandOver();
  } catch {
    if (deze.signal.aborted) return;
    // Onbereikbaar: kennen we de mand al, dan blijft ze staan. Bij een terugkeer of een volgende wijziging proberen we opnieuw.
    if (!toestand.geladen) zet({ laadFout: true });
  } finally {
    if (ophaling === deze) ophaling = null;
  }
}

/** Zo lang wacht een wijziging hoogstens op een ophaling die al liep: een trage Shopify mag de knop niet blokkeren. */
const WACHT_OP_OPHALING_MS = 1500;

/** Wordt de bekende mand net ververst, dan eerst dat antwoord: iets kan in een ander tabblad gewijzigd zijn. Een nieuwe bezoeker wacht niet. */
async function wachtOpOphaling() {
  let klok: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([ophalingKlaar, new Promise<void>((r) => (klok = setTimeout(r, WACHT_OP_OPHALING_MS)))]);
  clearTimeout(klok);
}

/** Andere tabbladen luisteren hiernaar (storage-event, dat nooit in het eigen tabblad aankomt). Geen BroadcastChannel: die kan "terug" uit de kassa vertragen. */
const GEWIJZIGD = "brunic:winkelmand:gewijzigd";
/** Er kwam een sein van een ander tabblad terwijl hier zelf een wijziging liep: daarna verversen. */
let verouderd = false;

function meldAndereTabbladen() {
  try {
    window.localStorage.setItem(GEWIJZIGD, String(Date.now()) + Math.random());
  } catch {
    /* geen lokale opslag: de andere tabbladen verversen zodra de klant er terugkeert */
  }
}

let gestart = false;
/** Eerste keer ophalen en verversen bij een terugkeer. Loopt vanzelf zodra een scherm de mand gebruikt. */
export function start() {
  if (gestart || typeof window === "undefined") return;
  gestart = true;
  void laad();
  // Terug op het tabblad of terug uit de kassa: de mand kan intussen afgerekend of elders gewijzigd zijn.
  const opnieuw = () => {
    if (document.visibilityState === "visible" && !toestand.bezig && toestand.doelen.size === 0) void laad();
  };
  document.addEventListener("visibilitychange", opnieuw);
  window.addEventListener("pageshow", (e) => e.persisted && opnieuw());
  window.addEventListener("storage", (e) => {
    if (e.key !== GEWIJZIGD) return;
    if (loopt) verouderd = true;
    else opnieuw();
  });
}

const ALGEMENE_FOUT = `Uw winkelmand kon niet worden bijgewerkt. Probeer het opnieuw, of bel ons: ${SITE.phone.display}.`;

let loopt = false;
/** Wie wacht tot Shopify de lopende ronde bevestigd of geweigerd heeft (shopifyCart.bevestigd). */
let wachters: { variantId?: string; klaar: (fout: string) => void }[] = [];

/** Werkt de doelen één voor één af; nieuwe doelen die intussen binnenkomen, gaan mee in dezelfde ronde. */
async function verwerk() {
  if (loopt) return;
  loopt = true;
  // Wat in deze ronde misliep, per variant: het antwoord voor wie op de bevestiging wacht.
  const mislukt = new Map<string, string>();
  let bevestigdeWijziging = false;
  try {
    // Nog niet `bezig`: de metingen moeten de ververste mand eerst zien, anders tellen ze de wijziging van het andere tabblad mee.
    if (ophaling && toestand.geladen) await wachtOpOphaling();
    zet({ bezig: true });
    while (toestand.doelen.size > 0) {
      const [variantId, doel] = toestand.doelen.entries().next().value as [string, Doel];
      const regel = toestand.cart?.lines.nodes.find((l) => l.merchandise && kortId(l.merchandise.id) === variantId);
      const aantal = uitkomst(doel, regel?.quantity ?? 0);
      if (doel.erbij !== null && doel.erbij > 0 && (regel?.quantity ?? 0) + doel.erbij > doel.max) begrensd.set(variantId, doel.max);
      else begrensd.delete(variantId);
      /** De doelen zonder dit. Kwam er intussen een nieuwer voor dezelfde variant, dan blijft dat staan, min wat hier al meetelde. */
      const rest = () => {
        const over = new Map(toestand.doelen);
        const nu = over.get(variantId);
        if (nu === doel) over.delete(variantId);
        else if (nu && nu.erbij !== null && doel.erbij !== null) over.set(variantId, { ...nu, erbij: nu.erbij - doel.erbij });
        return over;
      };

      let lines: Record<string, unknown>[] | null = null;
      if (regel && regel.quantity !== aantal) lines = [{ id: regel.id, quantity: aantal }];
      else if (!regel && aantal > 0) lines = [{ merchandiseId: variantGid(variantId), quantity: aantal }];
      if (!lines) {
        zet({ doelen: rest() });
        continue;
      }

      ophaling?.abort();
      let data: Antwoord = {};
      let status = 0;
      try {
        const res = await fetch(EINDPUNT, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ lines }) });
        status = res.status;
        data = (await res.json().catch(() => ({}))) as Antwoord;
      } catch {
        /* netwerkfout: status blijft 0 */
      }

      if (status === 200 && data.cart) {
        // Shopify kan een deel weigeren (bv. meer dan de voorraad): de mand is dan wat Shopify ervan maakte.
        if (data.userErrors?.length) {
          mislukt.set(variantId, ALGEMENE_FOUT);
          foutVan.add(variantId);
        } else mislukt.delete(variantId);
        bevestigdeWijziging = true;
        zet({ cart: data.cart, doelen: rest(), geladen: true, laadFout: false, ...(data.userErrors?.length ? { fout: ALGEMENE_FOUT } : {}) });
        continue;
      }
      // Mislukt: alle openstaande doelen vervallen, het scherm toont weer wat Shopify bevestigde.
      // Onze eigen meldingen (etalage, maximum) zijn Nederlands en mogen getoond worden; de rest krijgt de algemene tekst.
      const eigen = status === 409 || data.error?.code === "te_veel" || data.error?.code === "te_veel_regels" || data.error?.code === "controle_mislukt";
      const melding = (eigen && data.error?.message) || ALGEMENE_FOUT;
      for (const id of toestand.doelen.keys()) {
        mislukt.set(id, melding);
        foutVan.add(id);
      }
      zet({ doelen: new Map(), fout: melding });
      // De mand kan intussen verdwenen zijn (afgerekend): opnieuw ophalen zet alles recht.
      await laad();
    }
  } finally {
    loopt = false;
    zet({ bezig: false });
    if (bevestigdeWijziging) meldAndereTabbladen();
    if (verouderd) {
      verouderd = false;
      void laad();
    }
    const klaar = wachters;
    wachters = [];
    const eerste = mislukt.values().next().value ?? "";
    for (const w of klaar) w.klaar(w.variantId ? (mislukt.get(w.variantId) ?? "") : eerste);
  }
}

function zetDoel(productId: string, variantId: string, quantity: number, erbij: number | null = null, max = Number.POSITIVE_INFINITY) {
  const doelen = new Map(toestand.doelen);
  doelen.set(variantId, { productId, quantity, erbij, max });
  foutVan.delete(variantId);
  const nogFout = [...foutVan].some((id) => huidig(id));
  zet({ doelen, ...(nogFout ? {} : { fout: "" }) });
  void verwerk();
}

const huidig = (variantId: string) => regels().find((l) => l.variantId === variantId);

/** Van wat het scherm nu toont naar `aantal`, als optelling tegenover wat Shopify bevestigde. Staat er al een vast aantal klaar, dan blijft het vast. */
function zetStap(productId: string, variantId: string, aantal: number, max: number) {
  const vast = toestand.doelen.get(variantId)?.erbij === null;
  const bekend = toestand.cart?.lines.nodes.find((l) => l.merchandise && kortId(l.merchandise.id) === variantId)?.quantity ?? 0;
  zetDoel(productId, variantId, aantal, vast ? null : aantal - bekend, max);
}

/* ---------------- wat de site gebruikt ---------------- */

export const shopifyCart = {
  /** @returns de nieuwe regelhoeveelheid en of de bovengrens bereikt werd (zoals de lokale mand). */
  add(productId: string, variantId: string, quantity: number, max = Number.POSITIVE_INFINITY) {
    const wanted = Math.round((huidig(variantId)?.quantity ?? 0) + quantity);
    const next = Math.min(max, wanted);
    zetStap(productId, variantId, next, max);
    return { quantity: next, capped: wanted > max };
  },
  setQuantity(variantId: string, quantity: number) {
    const regel = huidig(variantId);
    if (!regel) return;
    zetDoel(regel.productId, variantId, Math.max(0, Math.round(quantity)));
  },
  /** De knoppen − en +: `erbij` tegenover wat het scherm nu toont. */
  stap(variantId: string, erbij: number, max = Number.POSITIVE_INFINITY) {
    const regel = huidig(variantId);
    if (regel) zetStap(regel.productId, variantId, Math.min(max, Math.max(1, Math.round(regel.quantity + erbij))), max);
  },
  remove(variantId: string) {
    const regel = huidig(variantId);
    if (regel) zetDoel(regel.productId, variantId, 0);
  },
  wisFout: () => {
    foutVan.clear();
    if (toestand.fout) zet({ fout: "" });
  },
  /**
   * Wacht tot Shopify de openstaande wijzigingen bevestigd of geweigerd heeft. Het scherm loopt
   * vooruit op Shopify; wie pas na de bevestiging iets mag tonen of doen ("Toegevoegd", naar de
   * kassa), wacht hierop.
   * @returns de melding als het misliep — voor die variant, of zonder variant voor om het even
   * welke wijziging — en "" als alles bevestigd is of er niets openstond.
   */
  bevestigd(variantId?: string): Promise<string> {
    if (!loopt) return Promise.resolve("");
    return new Promise((klaar) => wachters.push({ variantId, klaar }));
  },
  /** Na `bevestigd`: het maximum als de laatste optelling er niet (helemaal) bij kon, anders null. */
  begrensd: (variantId: string): number | null => begrensd.get(variantId) ?? null,
  /** De klant probeert opnieuw nadat het ophalen mislukte. */
  opnieuwLaden: () => {
    zet({ laadFout: false });
    void laad();
  },
};

const subscribe = (l: () => void) => {
  start();
  luisteraars.add(l);
  return () => luisteraars.delete(l);
};

const SERVER = { lines: LEEG, hydrated: false, bezig: false, fout: "" };

export function useShopifyCart() {
  const lines = useSyncExternalStore(subscribe, regels, () => SERVER.lines);
  const hydrated = useSyncExternalStore(
    subscribe,
    () => toestand.geladen,
    () => SERVER.hydrated,
  );
  const laadFout = useSyncExternalStore(
    subscribe,
    () => toestand.laadFout,
    () => false,
  );
  const bezig = useSyncExternalStore(
    subscribe,
    () => toestand.bezig,
    () => SERVER.bezig,
  );
  const fout = useSyncExternalStore(
    subscribe,
    () => toestand.fout,
    () => SERVER.fout,
  );
  const bedragen = useSyncExternalStore(subscribe, kosten, () => GEEN_KOSTEN);
  const korting = useSyncExternalStore(subscribe, bestelkorting, () => 0);
  const leverland = useSyncExternalStore(subscribe, land, () => LAND_VAN_DE_SITE);
  return { lines, hydrated, laadFout, bezig, fout, kosten: bedragen, bestelkorting: korting, land: leverland, count: lines.length, ...shopifyCart };
}

/* ---------------- voor Shopify's cart-tracker ---------------- */

/** De bevestigde mand in de vorm van Shopify's cart store. Zolang er een wijziging loopt, wacht de tracker (pending.cost). */
function analyticsState(): CartState {
  return {
    data: toestand.cart ?? EMPTY_CART_DATA,
    loading: !toestand.geladen,
    pending: { lines: new Set(), discountCodes: new Set(), note: false, attributes: false, cost: toestand.bezig },
    revalidating: false,
    errors: createEmptyCartErrors(),
  };
}

/** Voor `trackCartAnalytics(analyticsStore)` (components/analytics/winkelmand-metingen.tsx). */
export const analyticsStore = {
  getState: analyticsState,
  subscribe(listener: (state: CartState) => void) {
    analyticsLuisteraars.add(listener);
    return () => analyticsLuisteraars.delete(listener);
  },
};
