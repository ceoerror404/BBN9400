"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SHOPIFY_CART, useCart } from "@/lib/store/stores";
import { LEVERTARIEVEN, type Levertarieven } from "@/lib/site/verzending";
import { WinkelmandMetingen } from "@/components/analytics/winkelmand-metingen";
import { CartDrawer } from "./cart-drawer";
import { KassaOpvolging } from "./kassa-opvolging";
import { VerlanglijstAanvullen } from "./verlanglijst-aanvullen";

type Toevoeging = {
  productId: string;
  variantId: string;
  quantity: number;
  max?: number;
  /** De uitvoering in de mand waar deze keuze voor in de plaats komt. */
  vervangt?: string;
};

export type ToevoegUitkomst =
  /** Bevestigd; het winkelmandpaneel staat open met de bevestiging. */
  | { status: "toegevoegd" }
  /** De bovengrens van het product is bereikt; `quantity` = wat er nu in de mand zit. */
  | { status: "maximum"; quantity: number }
  /** Shopify weigerde of was onbereikbaar; `melding` is een zin voor de klant. De mand is ongewijzigd. */
  | { status: "fout"; melding: string }
  /** Er liep al een toevoeging: deze klik deed niets. */
  | { status: "bezig" };

/** Wat het paneel over de laatste toevoeging toont. */
export type Toegevoegd = {
  variantId: string;
  /** Zolang de bevestiging zichtbaar is. */
  vers: boolean;
  /** De keuze kwam in de plaats van een andere uitvoering. */
  gewijzigd: boolean;
  /** De vorige uitvoering, als die niet weg wilde: dan zitten ze er allebei in. */
  bleef?: string;
};

type CartUi = {
  /** Legt een product in de mand en opent het paneel zodra dat bevestigd is. Wie aanroept, toont zelf de fout of het maximum. */
  voegToe: (t: Toevoeging) => Promise<ToevoegUitkomst>;
  /** De variant die nu toegevoegd wordt (knoppen tonen "Even geduld…"), of null. */
  bezigMet: string | null;
  /** Opent het winkelmandpaneel (winkelmandicoon in de header). */
  openMand: () => void;
  /** De productgegevens van de mand alvast ophalen (de klant wijst het icoon aan). */
  voorlaad: () => void;
  /** Drempel en leverkosten in België, in euro (lib/inhoud/verzending.ts). */
  tarieven: Levertarieven;
};

const Ctx = createContext<CartUi>({
  voegToe: async () => ({ status: "bezig" }),
  bezigMet: null,
  openMand: () => {},
  voorlaad: () => {},
  tarieven: LEVERTARIEVEN,
});

export function useCartUi() {
  return useContext(Ctx);
}

/** Zo lang blijft "Toegevoegd aan uw winkelmand" zichtbaar. */
const BEVESTIGING_MS = 5000;

/**
 * Het winkelmandpaneel van de site (één voor alle pagina's) en de weg ernaartoe.
 *
 * "In winkelmand" loopt altijd via `voegToe`: eerst de wijziging in de mand, dan wachten tot ze
 * bevestigd is (bij de Shopify-mand: door Shopify), en pas dan het paneel met "Toegevoegd aan uw
 * winkelmand". Mislukt het, dan opent er niets en krijgt de aanroeper de melding terug. Zolang
 * een toevoeging loopt, doet een tweede klik niets: zo telt een dubbelklik nooit dubbel.
 */
export function CartUiProvider({ tarieven, children }: { tarieven: Levertarieven; children: ReactNode }) {
  const { add, setQuantity, remove, bevestigd, begrensd, wisFout } = useCart();
  const [open, setOpen] = useState(false);
  const [toegevoegd, setToegevoegd] = useState<Toegevoegd | null>(null);
  const [bezigMet, setBezigMet] = useState<string | null>(null);
  const [voorladen, setVoorladen] = useState(false);
  const loopt = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  const voegToe = useCallback(
    async (t: Toevoeging): Promise<ToevoegUitkomst> => {
      if (loopt.current) return { status: "bezig" };
      wisFout(); // een melding over een eerdere wijziging hoort niet bij deze toevoeging
      if (t.vervangt === t.variantId) setQuantity(t.variantId, t.quantity);
      else {
        const res = add(t.productId, t.variantId, t.quantity, t.max);
        if (res.capped) return { status: "maximum", quantity: res.quantity };
      }

      loopt.current = true;
      setBezigMet(t.variantId);
      setVoorladen(true);
      const fout = await bevestigd(t.variantId);
      // De oude uitvoering gaat pas weg als de nieuwe er volledig in zit. Mislukt dat ook een tweede keer, dan zegt het paneel dat ze er allebei in zitten.
      let bleef: string | undefined;
      if (!fout && t.vervangt && t.vervangt !== t.variantId && begrensd(t.variantId) === null) {
        for (let keer = 0; keer < 2; keer++) {
          remove(t.vervangt);
          bleef = (await bevestigd(t.vervangt)) ? t.vervangt : undefined;
          if (!bleef) break;
        }
        if (bleef) wisFout(); // onze eigen zin zegt wat er te doen staat
      }
      loopt.current = false;
      setBezigMet(null);
      if (fout) {
        wisFout(); // de melding staat bij de knop, niet nog eens in de mand
        return { status: "fout", melding: fout };
      }
      const grens = begrensd(t.variantId);
      if (grens !== null) return { status: "maximum", quantity: grens };

      window.clearTimeout(timer.current);
      setToegevoegd({ variantId: t.variantId, vers: true, gewijzigd: Boolean(t.vervangt), bleef });
      setOpen(true);
      timer.current = window.setTimeout(() => setToegevoegd((s) => (s ? { ...s, vers: false } : s)), BEVESTIGING_MS);
      return { status: "toegevoegd" };
    },
    [add, setQuantity, remove, bevestigd, begrensd, wisFout],
  );

  const voorlaad = useCallback(() => setVoorladen(true), []);

  const openMand = useCallback(() => {
    // Een melding van een eerdere, mislukte wijziging hoort niet bij deze opening.
    wisFout();
    window.clearTimeout(timer.current);
    setToegevoegd(null);
    setVoorladen(true);
    setOpen(true);
  }, [wisFout]);

  const close = useCallback(() => {
    window.clearTimeout(timer.current);
    setOpen(false);
    setToegevoegd(null);
    wisFout();
  }, [wisFout]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const value = useMemo(() => ({ voegToe, bezigMet, openMand, voorlaad, tarieven }), [voegToe, bezigMet, openMand, voorlaad, tarieven]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <KassaOpvolging />
      <VerlanglijstAanvullen />
      {SHOPIFY_CART && <WinkelmandMetingen />}
      <CartDrawer open={open} voorladen={voorladen} toegevoegd={toegevoegd} onClose={close} />
    </Ctx.Provider>
  );
}
