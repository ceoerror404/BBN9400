"use client";

import Link from "next/link";
import { useState } from "react";
import type { CardProduct } from "@/lib/catalog/view";
import { routes } from "@/lib/routes";
import { cdnWidth } from "@/lib/catalog/cdn";
import { toonHeleFoto } from "@/lib/catalog/product";
import { ImageSlot } from "@/components/ui/image-slot";
import { WishlistButton } from "@/components/commerce/wishlist-button";
import { Price } from "./price";

const BADGE_LABEL = { nieuw: "Nieuw", aanbieding: "Aanbieding", "op-maat": "Op maat" } as const;

/**
 * Productkaart: vierkant beeld met het hartje rechtsboven, de titel, één regel met merk en kenmerk,
 * en de prijs met haar eenheid. De kaart opent op de variant die ze toont: zelfde kleur, maat en prijs.
 * De titel staat er altijd helemaal: de kleur staat vaak achteraan. De vier delen (beeld, tekst, prijs,
 * stalen) zijn rijen van een subgrid: geeft de lijst elk vakje KAART_VAK (kaart-vak.ts), dan staan de prijzen in één
 * rij kaarten even hoog, hoe lang de titels ook zijn. Zonder die klasse staan de delen gewoon onder elkaar.
 * Vloer op rol in meer breedtes opent op de kleur alleen, tenzij de lijst op rolbreedte gefilterd is.
 * Kleuren zijn op gsm een aantal in de kenmerkregel, op desktop stalen die beeld, prijs en link wisselen.
 * Geen voorraadbelofte: Shopify volgt geen voorraad.
 */
export function ProductCard({ product, priority = false, tone = 0 }: { product: CardProduct; priority?: boolean; tone?: number }) {
  const [hover, setHover] = useState(false);
  const [color, setColor] = useState<string | null>(null);
  const chosen = product.swatches.find((s) => s.value === color);
  // Voorbeeld: het label "Nieuw" vervalt tot de collectie "Nieuw binnen" gevuld is.
  const badge = product.badges.includes("aanbieding") ? "aanbieding" : product.badges.find((b) => b !== "nieuw");
  const toontHover = !chosen?.image && hover && Boolean(product.hoverImage);
  const img = chosen?.image ?? (toontHover ? product.hoverImage : product.image);
  // De hoverfoto is een sfeerbeeld: die mag het kader vullen.
  const heel = toonHeleFoto(product.type) && !toontHover;
  const extra = product.swatchTotal - product.swatches.length;
  const variantId = chosen?.variantId ?? product.variantId;
  const href = routes.product(product.slug, variantId, product.kiestBreedte);
  // Een staal met een eigen prijs brengt ook de maat mee waarvoor die geldt.
  const prijs = chosen?.price !== undefined ? { ...product, price: chosen.price, fromPrice: chosen.fromPrice ?? false, prijsMaat: chosen.prijsMaat } : product;
  const kleuren = product.swatchTotal > 1 ? `${product.swatchTotal} kleuren` : undefined;

  return (
    <article className="group relative row-span-4 grid h-full grid-cols-1 grid-rows-subgrid content-start pb-1" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <div className="relative">
        <ImageSlot
          src={img?.src}
          alt={img?.alt || product.title}
          priority={priority}
          tone={tone}
          fit={heel ? "contain" : "cover"}
          imgClassName={heel ? "p-2! mix-blend-multiply" : ""}
          sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw"
          // Een beeld dat het kader vult krijgt een fijne rand: wit behang valt anders weg op de witte pagina.
          className={`aspect-square w-full rounded-[var(--radius-field)] ${heel ? "bg-cloud" : "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:border after:border-line"}`}
        />
        {/* Op de smalste gsm's onderaan: bovenaan ligt het hartje erover. */}
        {badge && <span className={`label absolute left-2 top-2 max-[359px]:bottom-2 max-[359px]:top-auto ${badge === "aanbieding" ? "text-brand" : ""}`}>{BADGE_LABEL[badge]}</span>}
        {/* Donker hart op een wit rondje: ook op een lichte foto te zien. */}
        <div className="absolute right-2 top-2 size-11 rounded-full bg-white [&_button]:text-ink! [&_button]:drop-shadow-none! [&_button[aria-pressed=false]_svg]:fill-none! [&_svg]:size-[22px]">
          <WishlistButton productId={product.id} variantId={(chosen ? chosen.bewaarId : product.bewaarId) ?? variantId} title={product.title} variant="card" />
        </div>
      </div>

      <div className="pt-2.5">
        <h3 className="text-[max(15px,var(--klein))] font-semibold leading-snug sm:text-base sm:leading-snug">
          {/* De hele kaart is klikbaar via de stretched link op de titel. */}
          <Link
            href={href}
            className="after:absolute after:inset-0 after:rounded-[var(--radius-field)] group-hover:underline group-hover:underline-offset-2 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ink"
          >
            {product.title}
          </Link>
        </h3>
        <p className="mt-0.5 text-klein leading-snug text-ink-60">
          {[product.brand ?? "Brunic", product.kenmerk ?? product.type?.toLowerCase()].filter(Boolean).join(" · ")}
          {kleuren && <span className="lg:hidden"> · {kleuren}</span>}
        </p>
      </div>

      <div className="pt-1.5">
        <Price card={prijs} />
        {prijs.prijsMaat && prijs.pricing === "fixed" && <p className="text-klein text-ink-60">{prijs.prijsMaat}</p>}
        {product.pricing === "fixed" && product.availability === "uitverkocht" && <p className="text-klein text-brand-dark">Tijdelijk uitverkocht</p>}
      </div>

      {kleuren && (
        // Boven de kaartlink (z-10): een staal kiezen wisselt het beeld en de link naar die kleur.
        <ul className="relative z-10 -ml-2 mt-0.5 hidden items-center justify-self-start lg:flex pointer-coarse:-ml-[13px]" aria-label={`Kleuren van ${product.title}`} role="list">
          {product.swatches.slice(0, 4).map((s) => {
            const naam = s.naam ?? `Kleur: ${s.value}`;
            return (
              <li key={s.value}>
                <button
                  type="button"
                  onClick={() => setColor((c) => (c === s.value ? null : s.value))}
                  aria-pressed={color === s.value}
                  aria-label={naam}
                  title={naam}
                  className="flex h-10 w-8 items-center justify-center rounded-full pointer-coarse:size-11"
                >
                  <span
                    className={`size-[18px] rounded-full ring-1 forced-color-adjust-none ${color === s.value ? "ring-2 ring-ink ring-offset-1" : "ring-line-strong/60"}`}
                    style={{ background: s.swatch ?? (s.image ? `url("${cdnWidth(s.image.src, 96)}") center / cover` : "#ddd") }}
                  />
                </button>
              </li>
            );
          })}
          {extra > 0 && (
            <li>
              <Link href={href} className="flex h-10 min-w-8 pointer-coarse:size-11 items-center justify-center px-1 text-klein text-ink-80 hover:underline" aria-label={`+${extra}: nog ${extra} ${extra === 1 ? "kleur" : "kleuren"} bekijken`}>
                +{extra}
              </Link>
            </li>
          )}
        </ul>
      )}
    </article>
  );
}
