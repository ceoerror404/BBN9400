import { formatMoney } from "@/lib/catalog/product";
import { bedragInZin, GRATIS_VERZENDING_LAND, leverkostMand, nogVoorGratisVerzending, type Levertarieven } from "@/lib/site/verzending";
import type { useMand } from "@/lib/store/use-mand";

type Mand = ReturnType<typeof useMand>;

export type MandTotaalGegevens = {
  /** Enkel voor België kent de site het tarief; voor een ander land rekent de kassa het uit. */
  inBelgie: boolean;
  levering: number;
  /** Zitten er producten van beide tarieven in: "omdat er vinyl bij zit". */
  reden?: string;
  /** Producten na korting, plus de levering in België. */
  totaal: number;
  /** Hoeveel er nog bij moet voor gratis levering; 0 = gratis, of een ander land. */
  nog: number;
};

/** Leverkost en totaal van de mand, zoals Shopify ze in de kassa aanrekent (lib/site/verzending.ts). */
export function mandTotaal({ cart, geldig, bestelwaarde }: Pick<Mand, "cart" | "geldig" | "bestelwaarde">, tarieven: Levertarieven): MandTotaalGegevens {
  const inBelgie = cart.land === GRATIS_VERZENDING_LAND;
  if (!inBelgie) return { inBelgie, levering: 0, totaal: bestelwaarde, nog: 0 };
  const { bedrag, reden } = leverkostMand(
    geldig.map((r) => ({ klasse: r.p!.leverklasse, type: r.p!.card.type })),
    bestelwaarde,
    tarieven,
  );
  return { inBelgie, levering: bedrag, reden, totaal: Math.round((bestelwaarde + bedrag) * 100) / 100, nog: nogVoorGratisVerzending(bestelwaarde, tarieven.vanaf) };
}

/**
 * De bedragen onder de mand: producten, levering in België, totaal. In het zijpaneel (`kort`)
 * valt de regel met de producten weg: daar staat de lijst er vlak boven.
 */
export function MandTotaal({ mand, tarieven, kort = false }: { mand: Mand; tarieven: Levertarieven; kort?: boolean }) {
  const t = mandTotaal(mand, tarieven);
  const { cart, subtotaal, besparing } = mand;
  const rij = "flex items-baseline justify-between gap-4";
  return (
    // Dimt even terwijl Shopify een wijziging bevestigt; de bedragen zelf staan er al.
    <div aria-live="polite" aria-busy={cart.bezig} className={`tabular-nums transition-opacity motion-reduce:transition-none ${cart.bezig ? "opacity-60" : ""}`}>
      <dl className={kort ? "space-y-1" : "space-y-2"}>
        {!kort && (
          <div className={rij}>
            <dt>Producten</dt>
            <dd>{formatMoney(subtotaal)}</dd>
          </div>
        )}
        {cart.bestelkorting > 0 && (
          <div className={`${rij} text-attention`}>
            <dt>Korting</dt>
            <dd>− {formatMoney(cart.bestelkorting)}</dd>
          </div>
        )}
        <div className={rij}>
          <dt>
            {t.inBelgie ? "Levering in België" : "Levering"}
            {t.reden && <span className="block text-klein text-ink-80">{t.reden}</span>}
          </dt>
          <dd className="text-right">{!t.inBelgie ? "Berekend in de kassa" : t.levering === 0 ? "Gratis" : formatMoney(t.levering)}</dd>
        </div>
        <div className={`${rij} font-semibold ${kort ? "text-lg" : "border-t border-line-strong/50 pt-3 text-xl"}`}>
          <dt>
            {t.inBelgie ? "Totaal" : "Totaal zonder levering"} <span className="text-klein font-normal text-ink-80">incl. btw</span>
          </dt>
          <dd>{formatMoney(t.totaal)}</dd>
        </div>
      </dl>
      {besparing > 0.001 && !kort && <p className="mt-2 text-klein text-attention">U bespaart {formatMoney(besparing)}. Dat is al afgetrokken.</p>}
      {t.nog > 0 && (
        <p className={`text-klein ${kort ? "mt-1 [@media(max-height:640px)]:hidden" : "mt-2"}`}>
          Nog {bedragInZin(t.nog)} voor gratis verzending in België.
        </p>
      )}
      {/* Letterlijk de afgesproken zin (20/12/2026), ook al staat de rest van de site in de u-vorm. */}
      {t.inBelgie && t.nog === 0 && <p className={`text-klein font-medium ${kort ? "mt-1 [@media(max-height:640px)]:hidden" : "mt-2"}`}>Je geniet van gratis verzending!</p>}
    </div>
  );
}
