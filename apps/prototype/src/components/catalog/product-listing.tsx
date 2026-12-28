"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useId, useLayoutEffect, useOptimistic, useRef, useState, useTransition, type FocusEvent as ReactFocusEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import type { ListingData } from "@/lib/catalog/listing";
import {
  aantalPaginas,
  activeFilterCount,
  labelFor,
  PAGE_SIZE,
  paginaNummers,
  serializeListState,
  SORTS,
  VARIANT_FACETS,
  type FacetGroup,
  type FacetLabelMap,
  type ListState,
  type SortOption,
} from "@/lib/catalog/filters";
import { normalize } from "@/lib/catalog/tekst";
import { routes } from "@/lib/routes";
import { productCount } from "@/lib/catalog/product";
import { SITE } from "@/lib/site/config";
import { useVroegGetypt } from "@/lib/site/vroeg";
import { headerHoogteGemeten, naarCssPx } from "@/lib/site/zoom";
import { Drawer } from "@/components/ui/drawer";
import { Icon } from "@/components/ui/icon";
import { KAART_VAK } from "./kaart-vak";
import { ProductCard } from "./product-card";

const NO_LABELS: FacetLabelMap = {};

/** Vanaf zoveel waarden krijgt een vrije lijst een zoekveld en "Toon alle". */
const LANGE_LIJST = 10;
const EERST_ZICHTBAAR = 8;
/** Zoveel filters staan open in de kolom (desktop) en in de lade; de rest klapt open bij een klik. */
const OPEN_IN_KOLOM = 4;
const OPEN_IN_LADE = 2;
/** De band over opmeting of de winkel komt na zoveel producten: een volle rij bij 2, 3 en 4 kolommen. */
const PROMO_NA = 12;

const headerHoogte = () => headerHoogteGemeten(106);

const VERTREK = "brunic-lijst-vertrek";
/** De naam van het vakje "Enkel aanbiedingen"; de andere vakjes heten naar hun filter. */
const AANBIEDINGEN = "enkel-aanbiedingen";

/**
 * Paginanummers onder een lijst waarvan elke pagina een eigen, indexeerbaar adres heeft.
 * `anker`: het element waar de lijst begint op pagina 1, als dat niet bovenaan de pagina is
 * (de landing van een afdeling). `lijstParams`: parameters die de lijstweergave vasthouden
 * wanneer de klant vanaf pagina 2 of verder filtert of sorteert; pagina 1 van een gefilterde
 * lijst krijgt ze ook.
 */
export type Paginering = { anker?: string; lijstParams?: Record<string, string> };

function schrijfVertrekpositie(y: number | null) {
  try {
    if (y === null) sessionStorage.removeItem(VERTREK);
    else sessionStorage.setItem(VERTREK, JSON.stringify({ url: window.location.href, y }));
  } catch {
    /* geen sessionStorage (privémodus): de browser herstelt zelf zo goed als hij kan */
  }
}

/** De positie van bij het vertrek, eenmalig: enkel als dit document net herladen of via "terug" geopend is, op dezelfde URL. */
function leesVertrekpositie(): number | null {
  try {
    const opgeslagen = sessionStorage.getItem(VERTREK);
    if (!opgeslagen) return null;
    sessionStorage.removeItem(VERTREK);
    const soort = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
    const { url, y } = JSON.parse(opgeslagen) as { url: string; y: number };
    return (soort === "reload" || soort === "back_forward") && performance.now() < 15000 && url === window.location.href ? y : null;
  } catch {
    return null;
  }
}

/**
 * Productlijst met filters, sortering en "meer laden" — dezelfde component voor elke lijst in
 * de winkel. De toestand leeft in de URL (deelbaar, terugknop werkt). Filteren, tellen en
 * pagineren gebeurt op de server (lib/catalog/listing.ts, B11): deze component krijgt enkel de
 * getoonde producten en de filtergroepen, en vraagt bij elke keuze een nieuwe serverrender.
 * Keuzes verschijnen meteen (optimistisch); het raster dimt tot de nieuwe lijst er is.
 * Op desktop staan de filters op élke lijst in een kolom links (afdeling, subcategorie, merk, zoeken,
 * aanbiedingen), op gsm in de lade. Overal dezelfde groepen en dezelfde logica. De kolom valt enkel weg
 * als geen enkele filter de lijst kan verkleinen. In de lade vervangt een keuze het adres: "terug" sluit de lade en de keuze blijft staan.
 *
 * Paginering: "meer tonen" verlengt de lijst (?tot=), voor wie verder wil lezen. Met `paginering`
 * staan eronder ook de paginanummers als gewone links (?pagina=): een zoekmachine klikt niet op
 * een knop en bereikt de producten voorbij de eerste 48 enkel langs die links.
 *
 * De zoekresultaten gebruiken dezelfde component en dezelfde filters op de resultaten van Shopify Search
 * (lib/zoeken/zoeken.ts): bij een heel brede zoekterm is het totaal niet gekend (`data.total === null`)
 * en tonen de filterwaarden geen aantal.
 */
export function ProductListing({
  data,
  promo,
  emptyState,
  showOffersToggle = true,
  facetLabels = NO_LABELS,
  kop = true,
  paginering,
  noten,
}: {
  data: ListingData;
  /** Een zin onder de waarden van een filter, per filtersleutel. */
  noten?: Record<string, string>;
  /** Toont de paginanummers. Enkel waar de pagina's zelf indexeerbaar zijn (categorie, merk). */
  paginering?: Paginering;
  /** Labels voor filterwaarden die slugs zijn (bv. hoofdcategorie). */
  facetLabels?: FacetLabelMap;
  /** Brede band na de eerste producten, enkel op de eerste pagina en zolang er niets gefilterd is. */
  promo?: ReactNode;
  emptyState?: ReactNode;
  showOffersToggle?: boolean;
  /** De kop boven de kaarten (enkel voor schermlezers). Uit waar de pagina er zelf een zet. */
  kop?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setOptimisticState] = useOptimistic(data.state);
  // Blijft true tot de serverrender van de nieuwe URL binnen is (navigatie in een transition).
  const [pending, startTransition] = useTransition();
  const [drawerOpen, setDrawerOpen] = useState(false);
  // De filter waarmee de lade opent (de snelknop op gsm); zonder: de eerste filters.
  const [ladeGroep, setLadeGroep] = useState<string | null>(null);
  // Wijzigde de klant in de open lade iets? Dan houdt "terug" zijn keuze (lib/site/terug.ts).
  const gewijzigdInLade = useRef<string | null>(null);
  const openLade = (groep: string | null = null) => {
    gewijzigdInLade.current = null;
    setLadeGroep(groep);
    setDrawerOpen(true);
  };
  // Na "meer tonen": het eerste nieuwe product en de scrollpositie, tot de nieuwe producten er zijn.
  const focusVanaf = useRef<{ index: number; scrollY: number; gescrold?: boolean } | null>(null);
  // Na een filter of sortering: naar het begin van de lijst zodra de nieuwe producten er zijn.
  const naarBegin = useRef(false);

  const sorts: readonly SortOption[] = data.sorts ?? SORTS;
  const lijstParams = paginering?.lijstParams;
  const update = useCallback(
    (next: Partial<ListState>, resetPage = true) => {
      if (resetPage) focusVanaf.current = null;
      naarBegin.current = resetPage;
      // Een filter of sortering begint weer bij pagina 1; "meer tonen" schuift enkel de laatste pagina op.
      const merged: ListState = { ...state, ...next, ...(resetPage ? { page: 1, lastPage: 1 } : {}) };
      // Andere parameters (?q=, ?weergave=) blijven staan. Gelezen bij de klik en niet via
      // useSearchParams: zo blijft de lijst in de server-HTML (geen client-side bailout).
      const huidig = new URLSearchParams(window.location.search);
      // Vanaf pagina 2 staat de klant in de lijstweergave; die blijft staan als hij filtert of sorteert.
      if (resetPage && state.page > 1) for (const [k, v] of Object.entries(lijstParams ?? {})) huidig.set(k, v);
      // De filters van deze lijst: haar groepen en wat er gekozen is.
      const keys = [...new Set([...data.groups.map((g) => g.def.key), ...Object.keys(state.selection)])];
      const url = `${pathname}${serializeListState(merged, huidig, { keys, standaardSort: sorts[0].value })}`;
      startTransition(() => {
        setOptimisticState(merged);
        // Een filter of sortering is een stap in de geschiedenis (de terugknop maakt hem ongedaan);
        // "meer tonen" niet: dat is dezelfde lijst, verder gelezen. In de lade vervangt een keuze de
        // stap van de lade zelf, zodat al die keuzes samen één stap zijn.
        if (drawerOpen) gewijzigdInLade.current = url;
        if (resetPage && !drawerOpen) router.push(url, { scroll: false });
        else router.replace(url, { scroll: false });
      });
    },
    [drawerOpen, state, router, pathname, setOptimisticState, data.groups, sorts, lijstParams],
  );

  const toggleValue = (key: string, value: string) => {
    const cur = state.selection[key] ?? [];
    const nextVals = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
    update({ selection: { ...state.selection, [key]: nextVals } });
  };
  const clearAll = () => update({ selection: {}, offersOnly: false });

  // Op een trage verbinding vinkt of kiest de klant soms al iets aan vóór de scripts er zijn. Het vakje toont dat,
  // de lijst weet er niet van: bij het starten vragen we al die keuzes samen op, één keer (lib/site/vroeg.ts).
  const lijst = useRef<HTMLDivElement>(null);
  const gestart = useRef(false);
  const neemVroegeKeuzesOver = useEffectEvent(() => {
    if (gestart.current || !lijst.current) return;
    gestart.current = true;
    const next: Partial<ListState> = {};
    const selection = { ...state.selection };
    for (const vak of lijst.current.querySelectorAll<HTMLInputElement>("input[type=checkbox]")) {
      if (vak.name === AANBIEDINGEN) {
        if (vak.checked !== state.offersOnly) next.offersOnly = vak.checked;
        continue;
      }
      const nu = selection[vak.name] ?? [];
      if (vak.checked === nu.includes(vak.value)) continue;
      selection[vak.name] = vak.checked ? [...nu, vak.value] : nu.filter((v) => v !== vak.value);
      next.selection = selection;
    }
    const sortering = lijst.current.querySelector("select")?.value;
    if (sortering && sortering !== state.sort && sorts.some((s) => s.value === state.sort)) next.sort = sortering;
    if (Object.keys(next).length) update(next);
  });
  useEffect(() => neemVroegeKeuzesOver(), []);

  const { items: shown, total, hasMore, groups, hasOffers } = data;
  const producten = productCount;
  const activeCount = activeFilterCount(state);
  const groupOf = (key: string) => groups.find((g) => g.def.key === key);

  // Waar de getoonde producten staan in de hele lijst (van de server, niet de optimistische toestand).
  const { page: eerstePagina, lastPage: laatstePagina } = data.state;
  const vooraf = (eerstePagina - 1) * PAGE_SIZE;
  const totEnMet = vooraf + shown.length;
  const paginas = total === null ? 1 : aantalPaginas(total);
  // Een heel brede zoekterm heeft geen gekend totaal: zeg dan welke producten er staan, niet hoeveel er zijn.
  const zonderTotaal = vooraf > 0 ? `Producten ${vooraf + 1} tot ${totEnMet}` : `De eerste ${producten(shown.length)}`;
  const paginaTekst = eerstePagina > 1 ? ` · pagina ${eerstePagina}${laatstePagina > eerstePagina ? `–${laatstePagina}` : ""} van ${paginas}` : "";
  // Het adres van pagina n, met de filters en sortering van nu. Pagina 1 van de ongefilterde lijst
  // is het adres zonder parameters: daar wijst ook de canonical van die pagina naar.
  const gefilterd = activeFilterCount(data.state) > 0 || data.state.sort !== sorts[0].value;
  const paginaHref = (n: number) => {
    const keys = [...new Set([...groups.map((g) => g.def.key), ...Object.keys(data.state.selection)])];
    const lijst = n === 1 && gefilterd && lijstParams ? new URLSearchParams(lijstParams) : undefined;
    const anker = n === 1 && !gefilterd && paginering?.anker ? `#${paginering.anker}` : "";
    return `${pathname}${serializeListState({ ...data.state, page: n, lastPage: n }, lijst, { keys, standaardSort: sorts[0].value })}${anker}`;
  };
  const chipLabel = (key: string, value: string) => groupOf(key)?.options.find((o) => o.value === value)?.label ?? labelFor(key, value, facetLabels);

  // Kleeft de filterbalk (desktop)? Dan schuift hij mee omhoog wanneer de header inklapt
  // (transform, geen top-wijziging: dat zou als layoutverschuiving tellen — B10).
  const meetpunt = useRef<HTMLDivElement>(null);
  const [vast, setVast] = useState(false);
  useEffect(() => {
    const el = meetpunt.current;
    if (!el) return;
    let io: IntersectionObserver | undefined;
    const start = () => {
      io?.disconnect();
      const h = headerHoogte();
      io = new IntersectionObserver(([e]) => setVast(!e.isIntersecting && e.boundingClientRect.top < h + 1), { rootMargin: `-${h + 1}px 0px 0px 0px` });
      io.observe(el);
    };
    start();
    window.addEventListener("resize", start);
    return () => {
      io?.disconnect();
      window.removeEventListener("resize", start);
    };
  }, []);

  // De toetsenbordfocus in de lijst houdt rekening met de kleverige filterbalk (desktop): anders
  // valt de focus erachter (scroll-margin in globals.css). Verandert enkel als de balk zelf verandert.
  const balk = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = balk.current;
    const lijst = el?.parentElement;
    if (!el || !lijst) return;
    const desktop = window.matchMedia("(min-width: 64rem)");
    const meet = () => {
      if (desktop.matches) lijst.style.setProperty("--filterbalk-h", `${Math.round(naarCssPx(el.getBoundingClientRect().height))}px`);
      else lijst.style.removeProperty("--filterbalk-h");
    };
    const ro = new ResizeObserver(meet);
    ro.observe(el);
    meet();
    return () => ro.disconnect();
  }, []);

  // Na "meer tonen": focus naar het eerste nieuwe product (toetsenbordgebruikers), pas als het er is.
  // De pagina blijft staan waar de klant was: de browser houdt anders de knop in beeld (scroll
  // anchoring) en de klant slaat 48 producten over. Vóór het tekenen, dus zonder zichtbare sprong.
  // Scrolde de klant tijdens het laden verder, dan trekken we hem niet terug.
  const raster = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const vanaf = focusVanaf.current;
    if (vanaf === null || shown.length <= vanaf.index) return;
    focusVanaf.current = null;
    raster.current?.querySelector<HTMLAnchorElement>(`[data-kaart="${vanaf.index}"] h3 a`)?.focus({ preventScroll: true });
    if (!vanaf.gescrold) window.scrollTo({ top: vanaf.scrollY, behavior: "instant" });
  }, [shown.length]);
  useEffect(() => {
    const onScroll = () => {
      const vanaf = focusVanaf.current;
      if (vanaf && Math.abs(window.scrollY - vanaf.scrollY) > 1) vanaf.gescrold = true;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // De browser herstelt de scrollpositie soms te vroeg en dan niet meer: bij "terug" na het herladen
  // van de productpagina (die is korter), en bij het herladen van de lijst zelf (de lijst komt
  // gestreamd binnen). De positie wordt dan afgekapt; zodra de lijst er is, zetten we de klant goed.
  // Bij een klik naar een product: bewaard bij deze stap in de geschiedenis.
  const bewaarPositie = (e: ReactMouseEvent) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (e.target instanceof Element && e.target.closest("a[href]")) window.history.replaceState({ ...window.history.state, lijstY: window.scrollY }, "");
  };
  useLayoutEffect(() => {
    const { lijstY, ...rest } = (window.history.state ?? {}) as { lijstY?: number };
    const y = typeof lijstY === "number" ? lijstY : leesVertrekpositie();
    if (typeof lijstY === "number") window.history.replaceState(rest, "");
    if (y !== null && Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, behavior: "instant" });
  }, []);
  // Bij het verlaten van de pagina (herladen, de kassa): in sessionStorage, want Chrome negeert
  // history.replaceState tijdens pagehide. Terug uit de bfcache staat de pagina nog goed.
  useEffect(() => {
    const opVertrek = () => schrijfVertrekpositie(window.scrollY);
    const opTerugkeer = (e: PageTransitionEvent) => {
      if (e.persisted) schrijfVertrekpositie(null);
    };
    window.addEventListener("pagehide", opVertrek);
    window.addEventListener("pageshow", opTerugkeer);
    return () => {
      window.removeEventListener("pagehide", opVertrek);
      window.removeEventListener("pageshow", opTerugkeer);
    };
  }, []);

  // Na een filter of sortering staat de klant anders midden in de nieuwe lijst, of bij een korte
  // lijst onder de footer. Staat het begin al in beeld, dan blijft de pagina staan. Vóór het tekenen.
  useLayoutEffect(() => {
    if (!naarBegin.current) return;
    naarBegin.current = false;
    const boven = (meetpunt.current?.getBoundingClientRect().top ?? 0) - headerHoogte();
    if (boven < 0) window.scrollBy({ top: boven, behavior: "instant" });
  }, [data]);

  // Verdwijnt het element met de focus (een chip, een filter zonder waarden meer), dan gaat de focus
  // naar de filters in plaats van verloren.
  const laatsteFocus = useRef<HTMLElement | null>(null);
  const kolomRef = useRef<HTMLElement>(null);
  /** De eerste zichtbare ingang naar de filters: de knop in de balk, anders de kolom. */
  const focusFilters = useCallback(() => {
    const doelen = [...(balk.current?.querySelectorAll<HTMLElement>("[data-alle-filters]") ?? []), ...(kolomRef.current?.querySelectorAll<HTMLElement>("summary") ?? [])];
    doelen.find((el) => el.offsetParent !== null)?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const el = laatsteFocus.current;
    if (el && !el.isConnected && document.activeElement === document.body) focusFilters();
  }, [groups, state, focusFilters]);

  // Lade dicht en de opener is onzichtbaar geworden (de mobiele filterknop na een filter): focus naar de filters.
  const ladeWasOpen = useRef(false);
  useEffect(() => {
    if (ladeWasOpen.current && !drawerOpen && document.activeElement === document.body) focusFilters();
    ladeWasOpen.current = drawerOpen;
  }, [drawerOpen, focusFilters]);

  const kanAanbiedingen = showOffersToggle && hasOffers;
  const kolom = groups.length > 0 || kanAanbiedingen;
  // De snelknop op gsm: de filter waar een klant mee begint. De soort staat al in de strook erboven.
  const snel = groups.find((g) => g.def.key !== "type" && g.def.key !== "categorie");
  const promoNu = promo && activeCount === 0 && eerstePagina === 1 ? promo : null;
  const onFocus = (e: ReactFocusEvent<HTMLElement>) => {
    laatsteFocus.current = e.target as HTMLElement;
  };

  /** De gekozen filters. Naast de kolom staan ze boven de producten: boven de kolom duwden ze die bij de eerste keuze naar beneden. */
  const gekozen = (plaats: string) =>
    activeCount > 0 && (
      <ul onFocus={onFocus} className={`flex flex-wrap items-center gap-2 py-2.5 ${plaats}`} role="list" aria-label="Actieve filters">
        {Object.entries(state.selection).flatMap(([key, vals]) =>
          vals.map((v) => {
            const naam = groupOf(key)?.def.label;
            const label = chipLabel(key, v);
            return (
              <li key={`${key}-${v}`}>
                <button
                  type="button"
                  onClick={() => toggleValue(key, v)}
                  className="flex min-h-dicht items-center gap-1.5 rounded-full bg-mist px-3.5 text-klein hover:bg-sand"
                  aria-label={`Filter verwijderen: ${naam ? `${naam} ` : ""}${label}`}
                >
                  {label} <Icon name="close" size={14} />
                </button>
              </li>
            );
          }),
        )}
        {state.offersOnly && (
          <li>
            <button type="button" onClick={() => update({ offersOnly: false })} className="flex min-h-dicht items-center gap-1.5 rounded-full bg-mist px-3.5 text-klein hover:bg-sand" aria-label="Filter verwijderen: enkel aanbiedingen">
              Enkel aanbiedingen <Icon name="close" size={14} />
            </button>
          </li>
        )}
        <li>
          <button type="button" onClick={clearAll} className="min-h-dicht px-2 text-klein font-medium underline underline-offset-2">
            Alle filters wissen
          </button>
        </li>
      </ul>
    );

  return (
    <div ref={lijst} data-lijst="">
      {kop && <h2 className="sr-only">Producten</h2>}
      <div ref={meetpunt} aria-hidden="true" />
      {/* Filterbalk */}
      <div
        ref={balk}
        onFocus={onFocus}
        className={/* 1px onder de header (die erboven ligt): geen naad bij schermschaal 125%/150%. */
        "kleeft z-30 bg-white lg:sticky lg:top-[calc(var(--header-h,106px)-1px)]"}
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2 border-y border-line py-2.5">
          {kolom && (
            <button
              type="button"
              data-alle-filters=""
              onClick={() => openLade()}
              className={`${CHIP} lg:hidden ${activeCount > 0 ? "border-ink" : ""}`}
              aria-haspopup="dialog"
            >
              <Icon name="filter" size={18} />
              Filters
              {activeCount > 0 && <Teller n={activeCount} tekst="actief" />}
            </button>
          )}
          {snel && (
            <button
              type="button"
              onClick={() => openLade(snel.def.key)}
              className={`${CHIP} max-[339px]:hidden lg:hidden ${state.selection[snel.def.key]?.length ? "border-ink" : ""}`}
              aria-haspopup="dialog"
            >
              {snel.def.kort ?? snel.def.label}
              {(state.selection[snel.def.key]?.length ?? 0) > 0 && <Teller n={state.selection[snel.def.key].length} tekst="gekozen" />}
            </button>
          )}
          {/* Op gsm staat het aantal er pas als het iets zegt: na een filter of vanaf pagina 2. */}
          <p
            className={`text-klein text-ink-80 lg:order-none lg:w-auto ${activeCount > 0 || eerstePagina > 1 ? "order-last w-full" : "max-lg:sr-only"}`}
            role="status"
            aria-live="polite"
          >
            {pending ? "Bezig met filteren…" : total === null ? zonderTotaal : `${producten(total)}${paginaTekst}`}
          </p>
          <SortSelect value={state.sort} sorts={sorts} onChange={(sort) => update({ sort })} className="ml-auto" />
        </div>

        {gekozen(kolom ? "lg:hidden" : "")}
      </div>

      <div className={kolom ? "lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-8 xl:grid-cols-[250px_minmax(0,1fr)]" : ""}>
        {kolom && (
          <aside
            ref={kolomRef}
            onFocus={onFocus}
            aria-label="Filters"
            className="kleeft -ml-2 hidden overflow-y-auto pb-6 pl-2 pr-2 pt-2 lg:sticky lg:top-[calc(var(--header-h,106px)+var(--filterbalk-h,66px))] lg:block lg:max-h-[calc(100vh/var(--site-zoom,1)-var(--header-h,106px)-var(--filterbalk-h,66px))] lg:self-start"
          >
            {kanAanbiedingen && <EnkelAanbiedingen checked={state.offersOnly} onChange={(offersOnly) => update({ offersOnly })} />}
            {groups.map((g, i) => (
              <FilterGroep key={g.def.key} plaats="kolom" group={g} selected={state.selection[g.def.key] ?? []} defaultOpen={i < OPEN_IN_KOLOM || (state.selection[g.def.key] ?? []).length > 0} noot={noten?.[g.def.key]} onToggle={toggleValue} />
            ))}
          </aside>
        )}
        <div className="min-w-0">
          {kolom && gekozen("max-lg:hidden")}
          {/* Raster */}
          <div aria-busy={pending} className={`transition-opacity duration-150 ${pending ? "opacity-50" : ""}`}>
            {shown.length === 0 ? (
              activeCount === 0 && emptyState ? (
                emptyState
              ) : (
                <div className="my-6 rounded-[var(--radius-tile)] bg-sand px-5 py-8 sm:px-8">
                  <p className="text-lg font-semibold">{activeCount > 0 ? "Geen product past bij al uw keuzes samen" : "Hier staan nog geen producten"}</p>
                  <p className="mt-1 max-w-[60ch] text-ink-80">
                    {activeCount > 0 ? "Haal hierboven één keuze weg, of begin opnieuw." : "Kijk in onze andere afdelingen."} Zoekt u iets bepaalds? Bel ons op{" "}
                    <a href={SITE.phone.href} className="whitespace-nowrap font-medium text-ink underline underline-offset-2">
                      {SITE.phone.display}
                    </a>
                    .
                  </p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {activeCount > 0 ? (
                      <button type="button" onClick={clearAll} className="btn btn-primary">
                        Alle filters wissen
                      </button>
                    ) : (
                      <Link href={routes.catalog()} className="btn btn-outline">
                        Naar de catalogus
                      </Link>
                    )}
                  </div>
                </div>
              )
            ) : (
              // Op mobiel twee kolommen (B22): één kaart per rij gaf ±440 px per product. De ruimte tussen de rijen
              // zit onder elke kaart: een kaart loopt over vier rijen van het raster (KAART_VAK).
              <ul ref={raster} role="list" onClickCapture={bewaarPositie} className="-mb-5 mt-3.5 grid grid-cols-2 gap-x-3 md:grid-cols-3 lg:-mb-7 lg:mt-4 lg:gap-x-4 xl:grid-cols-4">
                {shown.map((p, i) => (
                  <FragmentWithPromo key={p.id} index={i} promo={i === PROMO_NA ? promoNu : null}>
                    <li data-kaart={i} className={`pb-5 lg:pb-7 ${KAART_VAK}`}>
                      {/* Een andere variantfilter (kleur, maat, rolbreedte, prijs …) = nieuwe kaart: een gekozen staal van de vorige filter blijft niet hangen. */}
                      <ProductCard key={VARIANT_FACETS.map((k) => data.state.selection[k]?.join(",") ?? "").join("|")} product={p} priority={i < 4} tone={i} />
                    </li>
                  </FragmentWithPromo>
                ))}
              </ul>
            )}
          </div>

          {/* Mobiel kleeft de filterbalk niet. Bij omhoog scrollen komt de filterknop onderaan in beeld;
              aan het einde van de lijst rust hij in de witruimte onder het raster. Hoogte 0: schuift niets op. */}
          {shown.length > 0 && (
            <div className={`sticky bottom-[64px] z-20 h-0 lg:hidden ${vast ? "" : "invisible"}`}>
              <div className="verberg-bij-inklap pointer-events-none absolute inset-x-0 top-0 flex justify-center transition-[opacity,visibility] duration-150 motion-reduce:transition-none">
                <button type="button" onClick={() => openLade()} className="btn btn-primary btn-sm pointer-events-auto gap-2 shadow-[var(--shadow-pop)]" aria-haspopup="dialog">
                  <Icon name="filter" size={18} />
                  Filters
                  {activeCount > 0 && (
                    <span className="flex size-5 items-center justify-center rounded-full bg-white text-klein text-ink">
                      {activeCount}
                      <span className="sr-only"> actief</span>
                    </span>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Meer laden (referentie: "Vous avez vu 49 produits sur 49") */}
          {shown.length > 0 && (
            <div className="mx-auto mt-10 flex max-w-sm flex-col items-center gap-3 text-center">
              <p className="text-klein text-ink-80">
                {total === null
                  ? `U hebt ${producten(shown.length)} bekeken`
                  : vooraf > 0
                    ? // Vanaf pagina 2 begint de lijst niet bij het eerste product: zeg welke er staan.
                      `U bekijkt ${vooraf + 1}–${totEnMet} van ${producten(total)}`
                    : `U hebt ${shown.length} van ${producten(total)} bekeken`}
              </p>
              {/* Zonder gekend totaal geen voortgangsbalk: die zou een einde tonen dat we niet kennen. */}
              {total !== null && (
                <div className="h-1 w-full overflow-hidden rounded-full bg-mist" aria-hidden="true">
                  <div className="h-full rounded-full bg-ink" style={{ width: `${(totEnMet / total) * 100}%` }} />
                </div>
              )}
              {data.afgekapt && !hasMore && <p className="text-klein text-ink-80">Er zijn meer resultaten dan wij hier kunnen tonen. Kies een filter, of typ er een woord bij.</p>}
              {hasMore && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    focusVanaf.current = { index: shown.length, scrollY: window.scrollY };
                    update({ lastPage: state.lastPage + 1 }, false);
                  }}
                  className="btn btn-outline mt-2"
                >
                  {pending ? "Bezig met laden…" : total === null ? "Meer tonen" : `${Math.min(PAGE_SIZE, total - totEnMet)} meer tonen`}
                </button>
              )}
            </div>
          )}

          {paginering && shown.length > 0 && paginas > 1 && <Paginanummers van={eerstePagina} tot={laatstePagina} totaal={paginas} href={paginaHref} />}

          {/* Een korte lijst: de band komt eronder in plaats van ertussen. */}
          {promoNu && shown.length <= PROMO_NA && <div className="mt-10">{promoNu}</div>}
        </div>
      </div>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        houdAdres={() => gewijzigdInLade.current}
        title="Filters"
        footer={
          <div className="flex gap-2">
            {/* aria-disabled en niet disabled: na het wissen blijft de toetsenbordfocus zo op de knop. */}
            <button
              type="button"
              onClick={() => activeCount > 0 && clearAll()}
              aria-disabled={activeCount === 0 || undefined}
              className="btn btn-outline flex-none px-3 aria-disabled:cursor-not-allowed aria-disabled:border-line aria-disabled:bg-transparent aria-disabled:text-ink-40"
            >
              Alles wissen
            </button>
            <button type="button" onClick={() => setDrawerOpen(false)} className="btn btn-primary min-w-0 flex-1 px-3">
              {pending ? (
                "Bezig…"
              ) : total === null ? (
                "Toon resultaten"
              ) : (
                // Op smalle gsm's is er naast "Alles wissen" enkel plaats voor het aantal.
                <span>
                  Toon {producten(total).split(" ")[0]}
                  <span className="max-[23.7rem]:sr-only"> {producten(total).split(" ").slice(1).join(" ")}</span>
                </span>
              )}
            </button>
          </div>
        }
      >
        <div className="px-5 pb-6">
          {/* De teller van de lijst zelf ligt achter het paneel: hier hoort de klant wat een keuze doet. */}
          <p role="status" className="sr-only">
            {pending ? "Bezig met filteren…" : total === null ? zonderTotaal : producten(total)}
          </p>
          {kanAanbiedingen && <EnkelAanbiedingen checked={state.offersOnly} onChange={(offersOnly) => update({ offersOnly })} />}
          {[...groups]
            // Opende de klant één filter, dan staat die bovenaan.
            .sort((a, b) => Number(b.def.key === ladeGroep) - Number(a.def.key === ladeGroep))
            .map((g, i) => (
              <FilterGroep
                key={g.def.key}
                plaats="lade"
                group={g}
                selected={state.selection[g.def.key] ?? []}
                defaultOpen={(state.selection[g.def.key] ?? []).length > 0 || i < (ladeGroep ? 1 : OPEN_IN_LADE)}
                noot={noten?.[g.def.key]}
                onToggle={toggleValue}
              />
            ))}
        </div>
      </Drawer>
    </div>
  );
}

/**
 * De pagina's van de lijst als gewone links: de rij met de pagina's rond de huidige, en bij een
 * lange lijst daaronder alle pagina's in een uitklapblok. Zo ligt elke pagina op één klik van elke
 * andere, voor de klant en voor een zoekmachine. Wat getoond wordt, is geen link.
 *
 * Geen prefetch: een rij links naar pagina's die per bezoek gerenderd worden, zou bij elk bezoek
 * een reeks serverrenders starten voor pagina's die bijna niemand opent.
 */
function Paginanummers({ van, tot, totaal, href }: { van: number; tot: number; totaal: number; href: (n: number) => string }) {
  const cel = "flex h-11 min-w-11 items-center justify-center rounded-full px-1 text-klein max-[359px]:min-w-10";
  const nummer = (n: number) =>
    n >= van && n <= tot ? (
      <span aria-current={n === van ? "page" : undefined} className={`${cel} bg-ink font-medium text-white`}>
        <span className="sr-only">Pagina </span>
        {n}
      </span>
    ) : (
      <Link href={href(n)} prefetch={false} className={`${cel} hover:bg-mist`}>
        <span className="sr-only">Pagina </span>
        {n}
      </Link>
    );
  const rij = paginaNummers(van, tot, totaal);
  // Het uitklapblok enkel als de rij nummers overslaat.
  const ingekort = rij.includes(null);
  // Vakjes van 44 px: past de rij met de pijltjes niet naast elkaar op een telefoon, dan vallen de pijltjes
  // daar weg. De vorige en de volgende pagina staan er altijd ook met hun nummer.
  const pijl = rij.filter((n) => n !== null).length > 5 ? "max-[439px]:hidden" : "max-[359px]:hidden";

  return (
    <nav aria-label="Pagina’s" className="mt-8 flex flex-col items-center gap-2">
      <ul role="list" className="flex flex-wrap items-center justify-center gap-1 max-[439px]:gap-0">
        {van > 1 && (
          <li className={pijl}>
            <Link href={href(van - 1)} prefetch={false} className={`${cel} hover:bg-mist`} aria-label="Vorige pagina">
              <Icon name="chevronLeft" size={18} />
            </Link>
          </li>
        )}
        {rij.map((n, i) =>
          n === null ? (
            <li key={`sprong-${i}`} aria-hidden="true" className="flex h-11 min-w-4 items-center justify-center text-klein text-ink-60 max-[439px]:min-w-2.5">
              …
            </li>
          ) : (
            <li key={n}>{nummer(n)}</li>
          ),
        )}
        {tot < totaal && (
          <li className={pijl}>
            <Link href={href(tot + 1)} prefetch={false} className={`${cel} hover:bg-mist`} aria-label="Volgende pagina">
              <Icon name="chevronRight" size={18} />
            </Link>
          </li>
        )}
      </ul>
      {ingekort && (
        <details className="group w-full text-center">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 px-2 text-klein font-medium underline underline-offset-2 [&::-webkit-details-marker]:hidden">
            Alle {totaal} pagina’s
            <Icon name="chevronDown" size={18} className="transition-transform group-open:rotate-180" />
          </summary>
          <ul role="list" className="mx-auto mt-2 flex max-w-3xl flex-wrap justify-center gap-1">
            {Array.from({ length: totaal }, (_, i) => i + 1).map((n) => (
              <li key={n}>{nummer(n)}</li>
            ))}
          </ul>
        </details>
      )}
    </nav>
  );
}

function FragmentWithPromo({ children, promo }: { children: ReactNode; promo: ReactNode; index: number }) {
  return (
    <>
      {promo && <li className="col-span-full pb-5 lg:pb-7">{promo}</li>}
      {children}
    </>
  );
}

/** Ronde knop in de filterbalk. De aanroeper maakt de rand donker zodra er iets gekozen is. */
const CHIP = "chip gap-2 max-[359px]:px-3";

function Teller({ n, tekst }: { n: number; tekst: string }) {
  return (
    <span className="flex size-6 items-center justify-center rounded-full bg-ink text-klein text-white">
      {n}
      <span className="sr-only"> {tekst}</span>
    </span>
  );
}

function EnkelAanbiedingen({ checked, onChange }: { checked: boolean; onChange: (aan: boolean) => void }) {
  return (
    <label className="flex min-h-14 cursor-pointer items-center gap-3 border-b border-line text-[max(15px,var(--klein))] font-medium">
      <input type="checkbox" name={AANBIEDINGEN} autoComplete="off" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-5 shrink-0 accent-[var(--color-ink)]" />
      Enkel aanbiedingen
    </label>
  );
}

/** Inklapbare filtergroep in de kolom of de lade. Eigen open-toestand: de groep klapt niet dicht als de laatste keuze erin wegvalt. */
function FilterGroep({
  group,
  selected,
  defaultOpen,
  plaats,
  noot,
  onToggle,
}: {
  group: FacetGroup;
  selected: string[];
  defaultOpen: boolean;
  plaats: "kolom" | "lade";
  noot?: string;
  onToggle: (k: string, v: string) => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <details className="group border-b border-line" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className={`flex cursor-pointer list-none items-center justify-between text-[max(15px,var(--klein))] font-semibold [&::-webkit-details-marker]:hidden ${plaats === "lade" ? "min-h-14" : "min-h-12"}`}>
        <span>
          {group.def.label}
          {selected.length > 0 && <span className="ml-2 text-ink-60">({selected.length})</span>}
        </span>
        <Icon name="chevronDown" size={20} className="transition-transform group-open:rotate-180" />
      </summary>
      <FacetOptions group={group} selected={selected} plaats={plaats} noot={noot} onToggle={onToggle} />
    </details>
  );
}

/** De waarden van één filter: dezelfde weergave in de kolom en de lade. */
function FacetOptions({
  group,
  selected,
  plaats = "lade",
  noot,
  onToggle,
}: {
  group: FacetGroup;
  selected: string[];
  plaats?: "kolom" | "lade";
  noot?: string;
  onToggle: (k: string, v: string) => void;
}) {
  const [zoek, setZoek] = useState("");
  const [alles, setAlles] = useState(false);
  const zoekId = useId();
  const zoekveld = useRef<HTMLInputElement>(null);
  useVroegGetypt(zoekveld, zoek, setZoek);
  // Een zoekveld enkel bij vrije lijsten (merk, motief…): een vaste reeks (kleur, klassen) is zo overzien.
  const vrij = !group.def.volgorde && !group.def.buckets && group.def.kind !== "swatch";
  // In de kolom staan filters onder elkaar: daar toont ook een lange kleurenlijst eerst haar grootste groepen.
  const lang = group.options.length > LANGE_LIJST && (vrij || plaats === "kolom");
  const eerste = new Set(vrij ? group.options.slice(0, EERST_ZICHTBAAR) : [...group.options].sort((a, b) => (b.count ?? 0) - (a.count ?? 0)).slice(0, EERST_ZICHTBAAR));
  const q = normalize(zoek.trim());
  const gevonden = q ? group.options.filter((o) => normalize(o.label).includes(q)) : group.options;
  // Ingeklapt: de eerste waarden en alles wat gekozen is (een keuze verdwijnt nooit uit beeld).
  const zichtbaar = lang && !alles && !q ? gevonden.filter((o) => eerste.has(o) || selected.includes(o.value)) : gevonden;

  if (group.def.knoppen && plaats === "lade") {
    return (
      <ul role="list" className="flex flex-wrap gap-2 pb-5">
        {group.options.map((o) => {
          const checked = selected.includes(o.value);
          return (
            <li key={o.value}>
              <label className="chip cursor-pointer gap-2 has-disabled:border-line has-disabled:text-ink-40 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink">
                <input type="checkbox" name={group.def.key} value={o.value} autoComplete="off" className="sr-only" checked={checked} disabled={o.count === 0 && !checked} onChange={() => onToggle(group.def.key, o.value)} />
                {o.label}
                {o.count !== undefined && (
                  <span className="text-klein opacity-70">
                    {o.count}
                    <span className="sr-only"> {o.count === 1 ? "product" : "producten"}</span>
                  </span>
                )}
              </label>
            </li>
          );
        })}
      </ul>
    );
  }

  // In de kolom staan de vakjes tegen de linkerrand, in de lade 8 px naar binnen: de tekst eronder volgt.
  const inzet = plaats === "kolom" ? "" : "px-2";
  return (
    <div className="pb-4">
      {lang && vrij && (
        <div className="relative mb-2">
          <label htmlFor={zoekId} className="sr-only">
            Zoeken in {group.def.label.toLowerCase()}
          </label>
          <Icon name="search" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-60" />
          <input
            ref={zoekveld}
            id={zoekId}
            type="search"
            value={zoek}
            onChange={(e) => setZoek(e.target.value)}
            placeholder={`Zoek in ${group.def.label.toLowerCase()}`}
            autoComplete="off"
            className="h-11 w-full rounded-[var(--radius-field)] border border-line-strong bg-white pl-10 pr-3 text-klein hover:border-ink"
          />
        </div>
      )}
      <ul role="list" className={plaats === "kolom" ? "-mx-2" : "space-y-1"}>
        {zichtbaar.map((o) => {
          const checked = selected.includes(o.value);
          return (
            <li key={o.value}>
              <label className={`flex min-h-dicht cursor-pointer items-center gap-3 rounded-lg px-2 text-klein hover:bg-mist ${o.count === 0 && !checked ? "text-ink-40" : ""}`}>
                <input
                  type="checkbox"
                  name={group.def.key}
                  value={o.value}
                  // Anders zet de browser bij het herladen de vakjes op volgorde terug, en die verandert met "Toon alle".
                  autoComplete="off"
                  checked={checked}
                  disabled={o.count === 0 && !checked}
                  onChange={() => onToggle(group.def.key, o.value)}
                  className="size-5 shrink-0 accent-[var(--color-ink)]"
                />
                {o.swatch && <span className="size-5 shrink-0 rounded-full ring-1 ring-line-strong/40" style={{ background: o.swatch }} aria-hidden="true" />}
                <span className="flex-1">{o.label}</span>
                {o.count !== undefined && (
                  <span className="text-ink-60">
                    {o.count}
                    <span className="sr-only"> {o.count === 1 ? "product" : "producten"}</span>
                  </span>
                )}
              </label>
            </li>
          );
        })}
      </ul>
      {q && gevonden.length === 0 && <p className={`py-2 text-klein text-ink-60 ${inzet}`}>Niets gevonden voor “{zoek.trim()}”.</p>}
      {lang && !q && gevonden.length > EERST_ZICHTBAAR && (
        <button type="button" onClick={() => setAlles((a) => !a)} aria-expanded={alles} className={`mt-1 min-h-11 text-klein font-medium underline underline-offset-2 ${inzet}`}>
          {alles ? "Toon minder" : `Toon alle ${group.options.length}`}
        </button>
      )}
      {noot && <p className={`mt-2 text-klein text-ink-60 ${inzet}`}>{noot}</p>}
    </div>
  );
}

function SortSelect({ value, sorts, onChange, className = "" }: { value: string; sorts: readonly SortOption[]; onChange: (s: string) => void; className?: string }) {
  const id = useId();
  const gekozen = sorts.find((s) => s.value === value)?.label ?? sorts[0].label;
  return (
    <div className={`relative flex h-11 items-center rounded-[var(--radius-field)] text-[max(15px,var(--klein))] hover:underline hover:underline-offset-2 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${className}`}>
      <label htmlFor={id} className="sr-only">
        Sorteren op
      </label>
      {/* De keuze zelf is de tekst; de keuzelijst ligt er onzichtbaar over, zodat ze niet breder is dan nodig. */}
      <span aria-hidden="true" className="flex items-center gap-1.5 pl-1">
        {gekozen}
        <Icon name="chevronDown" size={18} />
      </span>
      <select id={id} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 size-full cursor-pointer appearance-none text-base opacity-0">
        {sorts.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
    </div>
  );
}
