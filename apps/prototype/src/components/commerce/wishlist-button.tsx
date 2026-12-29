"use client";

import Link from "next/link";
import posthog from "posthog-js";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/icon";
import { routes } from "@/lib/routes";
import { MAX_WISHLIST, useWishlist } from "@/lib/store/stores";

/** Zo lang blijft een melding met een link in beeld. */
const MELDING_MS = 8000;

/**
 * Hartje: zet een product op de verlanglijst (lokaal bewaard). Met `variantId` telt enkel die
 * uitvoering: twee kleuren van dezelfde stof staan los van elkaar op de lijst. Zonder (een kaart
 * waarop nog niets gekozen is) is het hartje vol zodra om het even welke uitvoering bewaard is.
 */
export function WishlistButton({
  productId,
  variantId,
  title,
  variant = "card",
}: {
  productId: string;
  /** De getoonde of gekozen uitvoering. */
  variantId?: string;
  title: string;
  variant?: "card" | "inline";
}) {
  const wish = useWishlist();
  const [msg, setMsg] = useState("");
  /** Er veranderde niets, of niet wat de klant verwacht: dan staat de melding ook zichtbaar onderaan het scherm. */
  const [zichtbaar, setZichtbaar] = useState(false);
  const on = wish.hydrated && wish.has(productId, variantId);

  useEffect(() => {
    if (!zichtbaar) return;
    const t = window.setTimeout(() => setZichtbaar(false), MELDING_MS);
    return () => window.clearTimeout(t);
  }, [zichtbaar, msg]);

  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const res = wish.toggle(productId, variantId);
    if (res === "toegevoegd") posthog.capture("wishlist_product_added", { product_id: productId, variant_id: variantId ?? null, product_title: title, placement: variant });
    setMsg(
      {
        toegevoegd: `${title} staat op uw verlanglijst.`,
        verwijderd: `${title} is van uw verlanglijst gehaald.`,
        vol: `Uw verlanglijst is vol: er passen ${MAX_WISHLIST} producten op. Verwijder er eerst een.`,
        meer: `${title} staat nog op uw verlanglijst, in de kleur of maat die u koos. Verwijderen doet u op de lijst zelf.`,
      }[res],
    );
    setZichtbaar(res === "vol" || res === "meer");
  };

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={on}
        aria-label={on ? `Van verlanglijst halen: ${title}` : `Op verlanglijst zetten: ${title}`}
        className={
          variant === "card"
            ? "relative z-10 flex size-11 items-center justify-center rounded-full text-white drop-shadow-[0_1px_2px_rgb(0_0_0/0.45)] transition hover:scale-105"
            : "flex size-12 shrink-0 items-center justify-center rounded-full text-ink hover:bg-mist"
        }
      >
        <Icon
          name="heart"
          size={variant === "card" ? 26 : 28}
          strokeWidth={variant === "card" ? 1.8 : 1.7}
          className={on ? "fill-brand text-brand" : variant === "card" ? "fill-black/10" : ""}
        />
      </button>
      <span className="sr-only" role="status">
        {msg}
      </span>
      {zichtbaar &&
        // Boven een vaste koopbalk onderaan het scherm. Voorgelezen wordt de melding hierboven.
        createPortal(
          <div className="on-dark fixed inset-x-4 bottom-24 z-[85] mx-auto flex max-w-md items-center gap-3 rounded-[var(--radius-field)] bg-ink py-2 pl-4 pr-2 text-klein text-white shadow-[var(--shadow-pop)] print:hidden">
            <p className="flex-1 py-1">
              {msg}{" "}
              <Link href={routes.wishlist()} onClick={() => setZichtbaar(false)} className="font-medium underline underline-offset-2">
                Naar uw verlanglijst
              </Link>
            </p>
            <button type="button" onClick={() => setZichtbaar(false)} className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-white/10" aria-label="Melding sluiten">
              <Icon name="close" size={20} />
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}
