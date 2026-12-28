"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useWishlist, verlanglijstSleutel } from "@/lib/store/stores";
import { useProducts, useProductsBySlug, type LiteProduct } from "@/lib/store/use-products";
import { Icon } from "@/components/ui/icon";
import { ImageSlot } from "@/components/ui/image-slot";
import { fotoVan, keuzeTekst } from "@/components/commerce/mand-regel";
import { maatTekst } from "@/lib/catalog/rol";

/* ---------------- adres van de pagina ---------------- */

function Lezer({ onLees }: { onLees: (query: string) => void }) {
  const query = useSearchParams().toString();
  useEffect(() => onLees(query), [query, onLees]);
  return null;
}

/**
 * Leest ?product=, ?verlanglijst= … ná het laden. Zo staat het formulier zelf gewoon in de HTML van de
 * server en verspringt de pagina niet: enkel dit lege onderdeel wacht op het adres.
 */
export function AdresLezer({ onLees }: { onLees: (query: string) => void }) {
  return (
    <Suspense>
      <Lezer onLees={onLees} />
    </Suspense>
  );
}

/* ---------------- producten bij de aanvraag ---------------- */

export type GekozenProduct = {
  sleutel: string;
  /** Wat de server krijgt: "slug|variantId" of "id:productId|variantId", met "|kies" als de rolbreedte nog open is (lib/leads/actions.ts). */
  waarde: string;
  /** Ontbreekt zolang de productgegevens laden; het product gaat dan wel al mee. */
  product?: LiteProduct;
  variantId?: string;
  /** De variant bepaalt enkel de kleur: de rolbreedte koos de klant nog niet. */
  breedteOpen?: boolean;
};

/** Rolgoed met meer dan één breedte: de verlanglijst bewaart daarvan enkel de kleur. */
const kiestBreedte = (p: LiteProduct | undefined) => p?.rol?.soort === "vloer" && Boolean(p.rol.optie) && p.rol.breedtes.length > 1;

/** Producten uit de URL (?product=&variant=) of van de verlanglijst (?verlanglijst=1), min wat de klant weghaalde. */
export function useGekozenProducten(query: string) {
  const [weg, setWeg] = useState<ReadonlySet<string>>(new Set());
  const params = new URLSearchParams(query);
  const slug = params.get("product") ?? "";
  const variant = params.get("variant") ?? undefined;
  const breedteOpen = params.get("breedte") === "kies";
  const vanLijst = !slug && params.get("verlanglijst") === "1";
  const wish = useWishlist();
  const opSlug = useProductsBySlug(slug ? [slug] : []);
  const opId = useProducts(vanLijst ? wish.items.map((i) => i.productId) : []);

  const gevraagd: GekozenProduct[] = slug
    ? [{ sleutel: `${slug}|${variant ?? ""}`, waarde: `${slug}|${variant ?? ""}${breedteOpen ? "|kies" : ""}`, product: opSlug.map.get(slug), variantId: variant, breedteOpen }]
    : vanLijst
      ? wish.items.map((i) => {
          // Bewaard zonder een kleur of maat te kiezen: dat zeggen we zo, in plaats van er een te verzinnen.
          const variantId = i.open ? undefined : i.variantId;
          const product = opId.map.get(i.productId);
          const open = kiestBreedte(product);
          return { sleutel: verlanglijstSleutel(i), waarde: `id:${i.productId}|${variantId ?? ""}${open ? "|kies" : ""}`, product, variantId, breedteOpen: open };
        })
      : [];
  const laadt = slug ? opSlug.loading : vanLijst && opId.loading;
  // Geladen en toch onbekend: het product staat niet meer in de webshop.
  const verdwenen = laadt ? [] : gevraagd.filter((g) => !g.product);

  return {
    vanLijst,
    lijstLeeg: vanLijst && wish.hydrated && wish.items.length === 0,
    aantalVerdwenen: verdwenen.length,
    producten: gevraagd.filter((g) => !weg.has(g.sleutel) && !verdwenen.includes(g)),
    verwijder: (sleutel: string) => setWeg((v) => new Set(v).add(sleutel)),
  };
}

const SOORTNAAM: Record<string, string> = {
  Gordijnstof: "stof",
  Behang: "behang",
  Fotobehang: "fotobehang",
  "Fotobehang op maat": "fotobehang",
  Vinylvloer: "vinyl",
  Vasttapijt: "vasttapijt",
  Tapijttegel: "tapijttegel",
  Vloerkleed: "vloerkleed",
};

/** "Gekozen stof", "Gekozen vinyl", anders "Gekozen product". */
export function gekozenSoort(p: LiteProduct | undefined): string {
  const soort = (p?.card.type && SOORTNAAM[p.card.type]) || "product";
  // "Behang bloemmotief …" noemt de soort zelf al.
  return p?.card.title.toLowerCase().startsWith(soort) ? "Gekozen" : `Gekozen ${soort}`;
}

/** "Karst, kleur nr. 03" of "Rampur 0600, kleur nr. 4747 · 160 × 230 cm", met de woorden van de winkelmand. Zonder gekozen uitvoering enkel de naam. */
export function productNaam({ product: p, variantId, breedteOpen }: GekozenProduct): string {
  if (!p) return "Product";
  const v = p.variants.find((x) => x.id === variantId);
  if (!v || p.variants.length === 1) return p.card.title;
  const keuze = keuzeTekst(p, v).replace(/^Kleur /, "kleur ");
  // Een breedte die nog niet gekozen is, noemen we niet.
  const breedte = !breedteOpen && p.rol?.soort === "vloer" && v.rolCm ? `rolbreedte ${maatTekst(v.rolCm)}` : "";
  const enkelKleur = p.card.swatchTotal > 1 && p.variants.length === p.card.swatchTotal;
  const uitvoering = [enkelKleur && keuze && !keuze.startsWith("kleur ") ? `kleur ${keuze}` : keuze, breedte].filter(Boolean).join(" · ");
  return uitvoering ? `${p.card.title}, ${uitvoering}` : p.card.title;
}

/** Zoveel producten staan meteen open; een lange verlanglijst klapt open op vraag. */
const KORT = 3;

/** De gekozen producten boven het formulier: foto, naam en kleur, elk met een knop om het weg te halen. */
export function ProductChips({ producten, vanLijst, lijstLeeg, aantalVerdwenen, onVerwijder }: Omit<ReturnType<typeof useGekozenProducten>, "verwijder"> & { onVerwijder: (g: GekozenProduct) => void }) {
  const [alles, setAlles] = useState(false);
  const [melding, setMelding] = useState("");
  const blok = useRef<HTMLDivElement>(null);
  const zichtbaar = alles ? producten : producten.slice(0, KORT);

  const verwijder = (g: GekozenProduct) => {
    onVerwijder(g);
    setMelding(`${productNaam(g)} gaat niet mee met uw aanvraag.`);
    blok.current?.focus(); // de knop verdwijnt: de focus mag niet naar het begin van de pagina
  };

  if (producten.length === 0 && !melding && !lijstLeeg && !aantalVerdwenen) return null;
  return (
    <div ref={blok} tabIndex={-1} role="group" aria-label="Gekozen producten" className="outline-none">
      {producten.length > 0 && vanLijst && (
        <p className="mb-2 text-base font-medium">
          Van uw verlanglijst {producten.length === 1 ? "gaat 1 product" : `gaan ${producten.length} producten`} mee
        </p>
      )}
      {producten.length > 0 && (
        <ul role="list" className="space-y-2">
          {zichtbaar.map((g) => {
            const p = g.product;
            const foto = p && fotoVan(p, p.variants.find((v) => v.id === g.variantId));
            const geenKeuze = p && p.variants.length > 1 && !p.variants.some((v) => v.id === g.variantId);
            return (
              <li key={g.sleutel} className="flex items-center gap-3 rounded-[var(--radius-field)] bg-sand p-2.5">
                <ImageSlot src={foto} alt="" sizes="52px" className="size-[52px] shrink-0 rounded-lg" />
                <span className="min-w-0 flex-1 text-base [overflow-wrap:anywhere]">
                  {p ? (
                    <>
                      {gekozenSoort(p)}: <b className="font-semibold">{productNaam(g)}</b>
                      <span className="block text-ink-80">{[p.card.brand, geenKeuze && "kleur of maat bespreken we samen"].filter(Boolean).join(" · ")}</span>
                    </>
                  ) : (
                    "Uw gekozen product"
                  )}
                </span>
                <button type="button" onClick={() => verwijder(g)} aria-label={`${p ? productNaam(g) : "Gekozen product"} verwijderen`} className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-white">
                  <Icon name="close" size={18} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {producten.length > KORT && (
        <button type="button" onClick={() => setAlles(!alles)} aria-expanded={alles} className="mt-1 min-h-11 text-base font-medium underline underline-offset-2">
          {alles ? "Toon minder" : `Toon alle ${producten.length} producten`}
        </button>
      )}
      {lijstLeeg && <p className="rounded-[var(--radius-field)] bg-mist p-3.5 text-base">Uw verlanglijst is leeg op dit toestel. Beschrijf hieronder wat u zoekt.</p>}
      {aantalVerdwenen > 0 && (
        <p className="mt-2 text-base text-ink-80">
          {aantalVerdwenen === 1 ? "Eén product staat niet meer in de webshop en gaat niet mee." : `${aantalVerdwenen} producten staan niet meer in de webshop en gaan niet mee.`}
        </p>
      )}
      <p role="status" className="text-base text-ink-80 [&:not(:empty)]:mt-2">
        {melding}
      </p>
    </div>
  );
}
