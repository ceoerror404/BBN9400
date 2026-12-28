"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { MAX_WISHLIST, useWishlist, verlanglijstSleutel, type VerlanglijstItem } from "@/lib/store/stores";
import { useProducts, type LiteProduct } from "@/lib/store/use-products";
import { leesVerlanglijstLink, LIJST_PARAM, verlanglijstLink, type GedeeldItem } from "@/lib/store/verlanglijst-link";
import { routes } from "@/lib/routes";
import { SITE } from "@/lib/site/config";
import { STAAL_BELLEN } from "@/lib/site/teksten";
import { formatQuantity, UNIT_NAME } from "@/lib/catalog/product";
import { maatTekst } from "@/lib/catalog/rol";
import { ImageSlot } from "@/components/ui/image-slot";
import { PaginaIntro, PaginaTitel } from "@/components/ui/pagina-titel";
import { Spinner } from "@/components/ui/spinner";
import { Price } from "@/components/catalog/price";
import { useCartUi } from "./cart-ui";
import { LaadFout } from "./laad-fout";
import { LegeLijst } from "./lege-lijst";
import { fotoVan, keuzeTekst, maximumZin } from "./mand-regel";
import { RecentlyViewed } from "./recently-viewed";

const ACTIE = "inline-flex min-h-11 items-center gap-2 text-left text-klein underline underline-offset-4 hover:no-underline";

/**
 * De verlanglijst: lokaal bewaard, door te sturen met een link en af te drukken voor de winkel.
 * Met ?lijst=… in het adres toont dezelfde pagina een doorgestuurde lijst (lib/store/verlanglijst-link.ts).
 * Die staat los van de eigen lijst: enkel met de knop komt ze erbij, en ze vervangt nooit iets.
 */
export function WishlistView() {
  const gedeeld = leesVerlanglijstLink(useSearchParams().get(LIJST_PARAM));
  const [melding, setMelding] = useState("");
  return gedeeld.length > 0 ? <GedeeldeLijst items={gedeeld} onToegevoegd={setMelding} /> : <EigenLijst melding={melding} setMelding={setMelding} />;
}

const LADEN = <p className="py-20 text-center text-ink-60">Uw verlanglijst wordt geladen…</p>;

/** Wat er staat zolang de browser de lijst nog niet gelezen heeft (ook de server-HTML). */
export function VerlanglijstLaden() {
  return (
    <>
      <PaginaTitel>Uw verlanglijst</PaginaTitel>
      {LADEN}
    </>
  );
}

function EigenLijst({ melding, setMelding }: { melding: string; setMelding: (m: string) => void }) {
  const wish = useWishlist();
  const { map, loading, mislukt, opnieuw } = useProducts(wish.items.map((i) => i.productId));
  const titel = useRef<HTMLHeadingElement>(null);
  const lijst = useRef<HTMLUListElement>(null);
  /** De link zelf, enkel als delen én kopiëren niet lukten: dan kan de klant hem met de hand kopiëren. */
  const [link, setLink] = useState("");

  // De titel en de statusregel staan er altijd, ook als de lijst leeg wordt: de focus kan naar de titel,
  // en een schermlezer leest de melding voor.
  const kop = (
    <PaginaTitel ref={titel} tabIndex={-1} className="outline-none">
      Uw verlanglijst
    </PaginaTitel>
  );
  const statusregel = (
    <p key="status" role="status" className={melding ? "mt-3 text-base print:hidden" : "sr-only"}>
      {melding}
    </p>
  );

  if (!wish.hydrated || (wish.items.length > 0 && (mislukt || loading))) {
    return (
      <div>
        {kop}
        {mislukt ? (
          <LaadFout
            wat="verlanglijst"
            onOpnieuw={() => {
              titel.current?.focus({ preventScroll: true });
              opnieuw();
            }}
            className="mt-4"
          />
        ) : (
          LADEN
        )}
      </div>
    );
  }

  if (wish.items.length === 0) {
    return (
      <div>
        {kop}
        {statusregel}
        <LegeLijst titel="Uw verlanglijst is nog leeg" tekst="Tik op het hartje bij een product om het hier te bewaren." className="mt-4">
          <Link href={routes.catalog()} className="btn btn-primary">
            Bekijk het aanbod
          </Link>
        </LegeLijst>
        <RecentlyViewed />
      </div>
    );
  }

  const dubbel = metBreedte(wish.items, map);

  const doorsturen = async () => {
    const url = verlanglijstLink(wish.items, window.location.origin);
    setLink("");
    setMelding("");
    if (navigator.share) {
      try {
        await navigator.share({ title: "Verlanglijst bij Brunic", url });
        return;
      } catch (e) {
        // De klant sloot het deelvenster: dat is geen fout.
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setMelding("De link is gekopieerd. Plak hem in een bericht of een e-mail.");
    } catch {
      setLink(url);
      setMelding("Kopieer de link hieronder en plak hem in een bericht of een e-mail.");
    }
  };

  const verwijder = (item: VerlanglijstItem, naam: string) => {
    // De knop verdwijnt mee met de regel. Was het de laatste, dan verdwijnt ook de lijst: naar de titel.
    (wish.items.length === 1 ? titel : lijst).current?.focus({ preventScroll: true });
    wish.remove(item);
    setMelding(`${naam} is van uw verlanglijst gehaald.`);
  };

  return (
    <div>
      {kop}
      <div className="mt-4 flex flex-wrap gap-3 print:hidden">
        <button type="button" onClick={() => void doorsturen()} className="btn btn-primary">
          Lijst doorsturen
        </button>
        <button type="button" onClick={() => void drukAf(lijst.current)} className="btn btn-outline">
          Afdrukken voor de winkel
        </button>
        <Link href={routes.quote({ wishlist: true })} className="btn btn-outline">
          Offerte aanvragen
        </Link>
      </div>
      <p className="mt-2 text-klein text-ink-80 print:hidden">U vraagt één offerte voor de hele lijst.</p>
      {statusregel}
      {link && <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Link naar uw verlanglijst" className="field mt-2 max-w-xl print:hidden" />}
      <p className="mt-3 text-klein text-ink-80 print:hidden">
        {wish.items.length} {wish.items.length === 1 ? "product" : "producten"}, bewaard in deze browser.{" "}
        {wish.items.length >= MAX_WISHLIST && "Uw lijst is vol."}
      </p>

      <Lijst ref={lijst}>
        {wish.items.map((item) => (
          <Regel key={verlanglijstSleutel(item)} item={item} open={item.open} p={map.get(item.productId)} toonBreedte={dubbel.has(verlanglijstSleutel(item))} onVerwijder={(naam) => verwijder(item, naam)} />
        ))}
      </Lijst>
      <button
        type="button"
        onClick={() => {
          if (!window.confirm("Alle producten van uw verlanglijst verwijderen?")) return;
          titel.current?.focus({ preventScroll: true });
          setMelding("");
          wish.clear();
        }}
        className={`${ACTIE} mt-2 print:hidden`}
      >
        Lijst leegmaken
      </button>
      <Winkelbezoek />
    </div>
  );
}

function GedeeldeLijst({ items, onToegevoegd }: { items: GedeeldItem[]; onToegevoegd: (melding: string) => void }) {
  const wish = useWishlist();
  const router = useRouter();
  const { map, loading, mislukt, opnieuw } = useProducts(items.map((i) => i.productId));
  const titel = useRef<HTMLHeadingElement>(null);
  const lijst = useRef<HTMLUListElement>(null);
  // Wat intussen uit het aanbod verdween, komt niet op de eigen lijst.
  // Een uitvoering die niet (meer) bij het product hoort, valt weg: het product blijft, met de keuze open.
  const bekend = items
    .filter((i) => map.has(i.productId))
    .map((i) => (i.variantId && !map.get(i.productId)?.variants.some((v) => v.id === i.variantId) ? { productId: i.productId } : i));
  const dubbel = metBreedte(items, map);
  const nieuw = bekend.filter((i) => !wish.has(i.productId, i.variantId));

  const voegToe = () => {
    const { toegevoegd, geenPlaats } = wish.addAll(bekend);
    onToegevoegd(
      `${toegevoegd === 1 ? "Eén product staat" : `${toegevoegd} producten staan`} nu ook op uw verlanglijst.${
        geenPlaats ? ` Voor ${geenPlaats} ${geenPlaats === 1 ? "product" : "producten"} was er geen plaats meer: er passen er ${MAX_WISHLIST} op.` : ""
      }`,
    );
    router.push(routes.wishlist());
  };

  return (
    <div>
      <PaginaTitel ref={titel} tabIndex={-1} className="outline-none">
        Een verlanglijst voor u
      </PaginaTitel>
      <PaginaIntro className="print:hidden">
        Iemand stuurde u deze lijst door. {wish.hydrated && wish.items.length > 0 ? "Uw eigen verlanglijst blijft zoals ze is." : "Voeg ze bij uw verlanglijst om ze te bewaren."}
      </PaginaIntro>
      {mislukt ? (
        <LaadFout
          wat="verlanglijst"
          onOpnieuw={() => {
            titel.current?.focus({ preventScroll: true });
            opnieuw();
          }}
          className="mt-4"
        />
      ) : loading || !wish.hydrated ? (
        <p className="py-20 text-center text-ink-60">De verlanglijst wordt geladen…</p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-3 print:hidden">
            {nieuw.length > 0 && (
              <button type="button" onClick={voegToe} className="btn btn-primary">
                Bij uw verlanglijst voegen
              </button>
            )}
            <button type="button" onClick={() => void drukAf(lijst.current)} className="btn btn-outline">
              Afdrukken voor de winkel
            </button>
            {wish.items.length > 0 && (
              <Link href={routes.wishlist()} className="btn btn-outline">
                Naar uw eigen lijst
              </Link>
            )}
          </div>
          {nieuw.length === 0 && bekend.length > 0 && <p className="mt-3 text-base print:hidden">Alles van deze lijst staat al op uw verlanglijst.</p>}
          <Lijst ref={lijst}>
            {(bekend.length ? [...bekend, ...items.filter((i) => !map.has(i.productId))] : items).map((item) => (
              <Regel key={verlanglijstSleutel(item)} item={item} open={!item.variantId} p={map.get(item.productId)} toonBreedte={dubbel.has(verlanglijstSleutel(item))} />
            ))}
          </Lijst>
          <Winkelbezoek />
        </>
      )}
    </div>
  );
}

/**
 * De rolbreedte kiest de klant op de productpagina, dus ze staat niet bij de keuze. Enkel als dezelfde
 * kleur twee keer op de lijst staat, in een andere breedte, moet het verschil te lezen zijn.
 */
function metBreedte(items: GedeeldItem[], map: Map<string, LiteProduct>): Set<string> {
  const perKeuze = new Map<string, string[]>();
  for (const i of items) {
    const p = map.get(i.productId);
    const v = p?.variants.find((x) => x.id === i.variantId);
    if (!p || !v?.rolCm) continue;
    const k = `${p.card.id}|${keuzeTekst(p, v)}`;
    perKeuze.set(k, [...(perKeuze.get(k) ?? []), verlanglijstSleutel(i)]);
  }
  return new Set([...perKeuze.values()].filter((s) => s.length > 1).flat());
}

function Lijst({ ref, children }: { ref: React.Ref<HTMLUListElement>; children: ReactNode }) {
  return (
    <ul ref={ref} role="list" tabIndex={-1} className="mt-3 divide-y divide-line-strong/40 border-b border-line-strong/40 outline-none">
      {children}
    </ul>
  );
}

/**
 * Eén product. In de mand kan het van hieruit enkel als er niets meer te kiezen of te meten valt:
 * bij rolgoed en stof hangt de hoeveelheid af van de kamer, dus daar opent de productpagina.
 */
function Regel({
  item,
  open,
  p,
  toonBreedte,
  onVerwijder,
}: {
  item: GedeeldItem;
  /** Nog geen uitvoering gekozen. */
  open?: boolean;
  p?: LiteProduct;
  toonBreedte?: boolean;
  onVerwijder?: (naam: string) => void;
}) {
  const { voegToe, bezigMet } = useCartUi();
  /** Toevoegen aan de winkelmand lukte niet: de melding staat bij dit product. */
  const [fout, setFout] = useState("");

  const verwijderknop = (naam: string) =>
    onVerwijder && (
      <button type="button" onClick={() => onVerwijder(naam)} className={ACTIE}>
        Verwijderen<span className="sr-only">: {naam}</span>
      </button>
    );

  if (!p) {
    return (
      <li className="flex flex-wrap items-center justify-between gap-x-4 py-4 text-ink-80">
        Dit product is niet meer beschikbaar.
        <span className="print:hidden">{verwijderknop("Dit product")}</span>
      </li>
    );
  }

  const v = p.variants.find((x) => x.id === item.variantId) ?? p.variants.find((x) => x.id === p.standaardId) ?? p.variants[0];
  const keuzeOpen = Boolean(open) && p.variants.length > 1;
  const kiestBreedte = p.rol?.soort === "vloer" && Boolean(p.rol.optie) && p.rol.breedtes.length > 1;
  const naam = p.card.title;
  const keuze = v && !keuzeOpen ? [keuzeTekst(p, v), toonBreedte && v.rolCm ? `rolbreedte ${maatTekst(v.rolCm)}` : ""].filter(Boolean).join(" · ") : "";
  const href = routes.product(p.card.slug, keuzeOpen ? undefined : v?.id, kiestBreedte);
  const uitverkocht = p.pricing === "fixed" && v?.availability === "uitverkocht";
  const inMand = p.pricing === "fixed" && !p.viaOfferte && v?.price && !uitverkocht && !keuzeOpen && p.rol?.soort !== "vloer" && p.unit !== "meter" && p.unit !== "m2";
  const kenmerk = [p.card.type, p.card.kenmerk].filter(Boolean).join(" · ");

  // De kleur is gekozen, de rolbreedte nog niet: de laagste prijs van die kleur, met "vanaf" als ze verschillen (zoals op de productpagina).
  const breedtes = kiestBreedte && !keuzeOpen && !toonBreedte ? p.variants.flatMap((x) => (x.rolCm && x.keuze === v?.keuze && x.price ? [x.price] : [])) : [];
  const prijs = breedtes.reduce((a, b) => (a && a.amount.amount <= b.amount.amount ? a : b), breedtes[0]) ?? v?.price ?? null;
  const vanaf = breedtes.some((x) => x.amount.amount !== prijs?.amount.amount);

  const inWinkelmand = async () => {
    if (bezigMet !== null || !v) return;
    setFout("");
    // Het winkelmandpaneel opent pas als de toevoeging bevestigd is (cart-ui.tsx).
    const res = await voegToe({ productId: p.card.id, variantId: v.id, quantity: p.quantity.min, max: p.quantity.max });
    if (res.status === "fout") setFout(res.melding);
    else if (res.status === "maximum") {
      setFout(maximumZin(p.quantity.max ?? res.quantity, p.unit, res.quantity));
    }
  };

  return (
    <li className="grid break-inside-avoid grid-cols-[80px_minmax(0,1fr)] gap-x-4 py-5 sm:grid-cols-[96px_minmax(0,1fr)] sm:gap-x-5 print:grid-cols-[64px_minmax(0,1fr)] print:py-2">
      <Link href={href} tabIndex={-1} aria-hidden="true">
        <ImageSlot src={fotoVan(p, keuzeOpen ? undefined : v)} alt="" sizes="96px" className="aspect-square w-full rounded-lg bg-mist" />
      </Link>
      <div className="min-w-0">
        <Link href={href} className="text-base font-semibold hover:underline">
          {[naam, keuze].filter(Boolean).join(" · ")}
        </Link>
        {kenmerk && <p className="text-base print:text-[12px]">{kenmerk}</p>}
        {/* Nog niets gekozen: dezelfde prijs als op de kaart, met "vanaf" of de maat erbij. */}
        {keuzeOpen ? (
          <>
            <Price card={p.card} size="sm" className="mt-0.5" />
            {p.card.prijsMaat && p.pricing === "fixed" && <p className="text-klein text-ink-60">{p.card.prijsMaat}</p>}
          </>
        ) : (
          <Price price={prijs} fromPrice={vanaf} pricing={p.pricing} type={p.card.type} size="sm" className="mt-0.5" />
        )}
        {/* Op papier: waarmee Brunic het staal terugvindt. */}
        <p className="hidden text-[12px] print:block">
          {[p.card.brand, !keuzeOpen && v?.sku ? `art.nr. ${v.sku}` : ""].filter(Boolean).join(" · ")}
        </p>
        {uitverkocht && !keuzeOpen && <p className="text-klein text-brand-dark">Dit is uitverkocht. Vraag ons of het nog te krijgen is: {SITE.phone.display}.</p>}
        <div className="flex flex-wrap gap-x-5 print:hidden">
          {inMand ? (
            <button type="button" onClick={() => void inWinkelmand()} aria-disabled={bezigMet !== null || undefined} className={`${ACTIE} aria-disabled:cursor-progress`}>
              {bezigMet === v.id ? (
                <>
                  <Spinner /> Even geduld…
                </>
              ) : (
                <>
                  {p.unit === "stuk" ? "In winkelmand" : `${formatQuantity(p.quantity.min)} ${UNIT_NAME[p.unit].one} in winkelmand`}
                  <span className="sr-only">: {naam}</span>
                </>
              )}
            </button>
          ) : (
            <Link href={href} className={ACTIE}>
              {kiestBreedte && p.pricing === "fixed" && !uitverkocht ? "Kies uw rolbreedte" : "Bekijken"}
              <span className="sr-only">: {naam}</span>
            </Link>
          )}
          {verwijderknop(naam)}
        </div>
        {fout && (
          <p role="alert" className="text-klein text-brand-dark print:hidden">
            {fout}
          </p>
        )}
      </div>
    </li>
  );
}

function Winkelbezoek() {
  return (
    <section aria-labelledby="bezoek-titel" className="mt-8 break-inside-avoid rounded-[var(--radius-tile)] bg-mist p-6 print:mt-4 print:p-0">
      <h2 id="bezoek-titel" className="titel-klein print:text-lg">
        Uw bezoek voorbereiden
      </h2>
      <p className="mt-2 text-base print:text-[12px]">Neem uw maten, een foto van de kamer en deze lijst mee. {STAAL_BELLEN}</p>
      <p className="mt-2 text-base print:text-[12px]">
        {SITE.name}, {SITE.address.street}, {SITE.address.postalCode} {SITE.address.city}
        <br />
        {SITE.hoursLang}
      </p>
    </section>
  );
}

/** Foto's onderaan de lijst laden pas bij het scrollen: eerst allemaal ophalen, anders staan er lege vakken op papier. */
async function drukAf(lijst: HTMLElement | null) {
  const beelden = [...(lijst?.querySelectorAll("img") ?? [])];
  for (const b of beelden) b.loading = "eager";
  const klaar = beelden.filter((b) => !b.complete).map((b) => new Promise((r) => ["load", "error"].forEach((e) => b.addEventListener(e, r, { once: true }))));
  await Promise.race([Promise.all(klaar), new Promise((r) => setTimeout(r, 4000))]);
  window.print();
}
