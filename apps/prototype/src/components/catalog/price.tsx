import type { Price as PriceT, SalesUnit } from "@/lib/catalog/types";
import type { CardProduct } from "@/lib/catalog/view";
import { discountPercent, eenheidInWoorden, formatMoney } from "@/lib/catalog/product";

const BEDRAG = {
  sm: "text-[max(15px,var(--klein))]",
  md: "text-[1.0625rem] sm:text-lg",
  lg: "text-[1.75rem] leading-tight lg:text-[1.875rem]",
} as const;

/**
 * Prijs met de eenheid voluit: "€ 11,99 per m²", "€ 59,95 per meter stof" (`type` = het producttype).
 * Bij een actie de doorstreepte vergelijkingsprijs en de korting. Producten op aanvraag tonen geen
 * prijs, maar zeggen dat even groot.
 */
export function Price({
  card,
  price,
  pricing,
  fromPrice,
  type,
  size = "md",
  className = "",
}: {
  card?: Pick<CardProduct, "price" | "pricing" | "fromPrice"> & { type?: string };
  price?: PriceT | null;
  pricing?: "fixed" | "on-request";
  fromPrice?: boolean;
  /** Producttype, voor de eenheid ("per meter stof"). Zonder: dat van `card`. */
  type?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const p = card?.price ?? price ?? null;
  const mode = card?.pricing ?? pricing ?? "fixed";
  const from = card?.fromPrice ?? fromPrice ?? false;

  if (mode === "on-request" || !p) {
    return <p className={`${size === "lg" ? "text-xl" : size === "sm" ? BEDRAG.sm : "text-base"} font-semibold ${className}`}>Prijs op aanvraag</p>;
  }
  const pct = discountPercent(p);
  return (
    <p className={`flex flex-wrap items-baseline gap-x-2 gap-y-1 ${className}`}>
      <span>
        {from && <span className={size === "lg" ? "text-base" : "text-klein"}>vanaf </span>}
        <span className={`${BEDRAG[size]} font-semibold tracking-tight`}>{formatMoney(p.amount.amount)}</span>
        <UnitSuffix unit={p.unit} type={type ?? card?.type} className={size === "lg" ? "text-base" : "text-klein"} />
      </span>
      {p.compareAt && (
        <s className={`${size === "lg" ? "text-base" : "text-klein"} text-ink-60`}>
          <span className="sr-only">in plaats van </span>
          {formatMoney(p.compareAt.amount)}
        </s>
      )}
      {pct !== null && <span className="inline-flex min-h-6 items-center self-center rounded-full bg-attention-bg px-2 text-klein text-attention">-{pct}%</span>}
    </p>
  );
}

/** De eenheid na een bedrag: " per m²". Leeg bij verkoop per stuk. */
export function UnitSuffix({ unit, type, className = "text-klein" }: { unit: SalesUnit; type?: string; className?: string }) {
  const s = eenheidInWoorden(unit, type);
  if (!s) return null;
  return <span className={`${className} font-normal`}> {s}</span>;
}
