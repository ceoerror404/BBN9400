/**
 * De link om een verlanglijst door te sturen: /verlanglijst?lijst=<product>-<variant>_<product>…
 * Alles zit in het adres, er wordt niets bewaard. Een product waarvan nog geen uitvoering gekozen
 * is, staat er zonder variant in. Enkel cijfers en tekens die een berichtendienst niet omzet.
 */
import { routes } from "@/lib/routes";
import { MAX_WISHLIST, type VerlanglijstItem } from "./stores";

export const LIJST_PARAM = "lijst";

export type GedeeldItem = { productId: string; variantId?: string };

const GELDIG = /^(\d{1,20})(?:-(\d{1,20}))?$/;

export function verlanglijstLink(items: VerlanglijstItem[], oorsprong: string): string {
  const delen = items.map((i) => (i.variantId && !i.open ? `${i.productId}-${i.variantId}` : i.productId)).filter((d) => GELDIG.test(d));
  return `${oorsprong}${routes.wishlist()}?${LIJST_PARAM}=${delen.join("_")}`;
}

/** Wat niet op een lijst lijkt, valt weg; dubbele plaatsen ook. */
export function leesVerlanglijstLink(waarde: string | null): GedeeldItem[] {
  const uit = new Map<string, GedeeldItem>();
  for (const deel of (waarde ?? "").split("_")) {
    const m = deel.match(GELDIG);
    if (m && !uit.has(m[2] ?? m[1])) uit.set(m[2] ?? m[1], { productId: m[1], ...(m[2] ? { variantId: m[2] } : {}) });
  }
  return [...uit.values()].slice(0, MAX_WISHLIST);
}
