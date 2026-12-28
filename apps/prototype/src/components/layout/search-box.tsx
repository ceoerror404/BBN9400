"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { ImageSlot } from "@/components/ui/image-slot";
import { Price } from "@/components/catalog/price";
import type { Zoeksuggesties } from "@/lib/zoeken/zoeken";
import { routes } from "@/lib/routes";
import { useVroegGetypt } from "@/lib/site/vroeg";

/** Vanaf zoveel tekens vraagt het veld suggesties op. */
const MIN_TEKENS = 2;
/** Wachttijd na de laatste toetsaanslag (ms): wie doortypt, stuurt geen verzoek per letter. */
const VERTRAGING = 220;

const PLACEHOLDER = "Zoek een product of categorie";

/**
 * Groot zoekveld met suggesties tijdens het typen. De suggesties komen van Shopify Predictive
 * Search, via /api/zoeken: producten, en waar Shopify ze geeft ook zoektermen, categorieën en
 * pagina's. Enter of "Bekijk alle resultaten" opent de zoekpagina. Het paneel toont geen aantal:
 * Shopify geeft hier hoogstens tien suggesties, geen totaal.
 */
export function SearchBox(props: Zoekveld) {
  // Enkel op de zoekpagina begint het veld met de zoekterm uit het adres. Die pagina wordt per bezoek gemaakt, dus daar
  // mag useSearchParams. Elders zou dat het veld uit de HTML van elke vooraf gebouwde pagina halen: op een trage gsm stond
  // er dan 5 s geen zoekveld (RT-45). Beslist bij het laden en niet bij elke navigatie: zo blijft het hetzelfde veld.
  const pathname = usePathname();
  const [opZoekpagina] = useState(pathname === routes.search());
  if (!opZoekpagina) return <Veld {...props} />;
  return (
    <Suspense fallback={<Veld {...props} />}>
      <VeldMetTerm {...props} />
    </Suspense>
  );
}

function VeldMetTerm(props: Zoekveld) {
  return <Veld {...props} begin={useSearchParams().get("q") ?? ""} />;
}

/** Meldt elk nieuw adres, met de zoekterm als het de zoekpagina is. Apart van het veld, om dezelfde reden als hierboven. */
function VolgAdres({ onWissel }: { onWissel: (zoekterm: string | null) => void }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const adres = `${pathname}?${params}`;
  const vorig = useRef(adres);
  const wissel = useEffectEvent(() => onWissel(pathname === routes.search() ? (params.get("q") ?? "") : null));
  useEffect(() => {
    if (vorig.current === adres) return;
    vorig.current = adres;
    wissel();
  }, [adres]);
  return null;
}

type Zoekveld = {
  className?: string;
  /** Computer: het paneel is breder dan het veld (enkel in de kop, waar links en rechts plaats is). */
  uitsprong?: boolean;
  /** Meldt of het paneel open staat: de kop klapt dan niet in. */
  onPaneel?: (open: boolean) => void;
};

function Veld({ className = "", uitsprong = false, onPaneel, begin = "" }: Zoekveld & { begin?: string }) {
  const router = useRouter();
  const [q, setQ] = useState(begin);
  const [open, setOpen] = useState(false);
  // Suggesties en fouten onthouden bij welke zoekterm ze horen: wat niet bij de huidige term hoort, telt als "nog bezig".
  const [resultaat, setResultaat] = useState<{ term: string; data: Zoeksuggesties } | null>(null);
  const [foutBij, setFoutBij] = useState<string | null>(null);
  const [poging, setPoging] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();
  // Escape in het paneel zet de focus terug in het veld: dat mag het paneel niet opnieuw openen.
  const focusZonderOpenen = useRef(false);

  const term = q.trim();
  const zoekt = term.length >= MIN_TEKENS;
  const fout = zoekt && foutBij === term;
  const bezig = zoekt && !fout && resultaat?.term !== term;
  const data = zoekt && !fout ? resultaat?.data : undefined;
  const wegen = data
    ? [
        ...(data.opMaat ? [{ href: data.opMaat.href, naam: data.opMaat.title, uitleg: "Met opmeting" }] : []),
        ...data.categories.map((c) => ({ href: c.href, naam: c.name, uitleg: c.trail })),
        ...data.pages.map((p) => ({ href: p.href, naam: p.title, uitleg: "" })),
      ].slice(0, 5)
    : [];
  const metZijkolom = Boolean(data) && data!.queries.length + wegen.length > 0;
  const leeg = Boolean(data) && !bezig && !metZijkolom && data!.products.length === 0;

  /** Pijltoetsen: van het veld naar de suggesties en ertussen; vanaf de eerste terug naar het veld. */
  const moveFocus = (dir: 1 | -1) => {
    const items = Array.from(panel.current?.querySelectorAll<HTMLElement>("[data-suggestie]") ?? []);
    if (items.length === 0) return;
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (i === -1) items[dir === 1 ? 0 : items.length - 1].focus();
    else if (i + dir < 0) input.current?.focus();
    else items[Math.min(items.length - 1, i + dir)].focus();
  };

  // Suggesties ophalen, even na de laatste toetsaanslag. Bij elke nieuwe zoekterm wordt het vorige
  // verzoek afgebroken; een antwoord dat toch nog binnenkomt, wordt genegeerd. Zo overschrijft een
  // traag antwoord op een oudere term nooit de suggesties van een nieuwere.
  useEffect(() => {
    const voor = q.trim();
    if (voor.length < MIN_TEKENS) return;
    const ctrl = new AbortController();
    const t = window.setTimeout(() => {
      fetch(`/api/zoeken?q=${encodeURIComponent(voor)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? (r.json() as Promise<Zoeksuggesties>) : Promise.reject(new Error(`HTTP ${r.status}`))))
        .then((d) => {
          if (ctrl.signal.aborted) return;
          setResultaat({ term: voor, data: d });
          setFoutBij(null);
        })
        .catch(() => {
          if (!ctrl.signal.aborted) setFoutBij(voor);
        });
    }, VERTRAGING);
    return () => {
      ctrl.abort();
      window.clearTimeout(t);
    };
  }, [q, poging]);

  // Sluiten bij klik buiten het veld; bij navigatie: VolgAdres.
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);
  useVroegGetypt(input, q, (tekst, klaar) => {
    setQ(tekst);
    setOpen(!klaar);
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setOpen(false);
    input.current?.blur();
    router.push(routes.search(term || undefined));
  };

  const showPanel = open && zoekt;
  useEffect(() => {
    onPaneel?.(showPanel);
  }, [showPanel, onPaneel]);
  const melding = !showPanel ? "" : fout ? "De suggesties zijn tijdelijk niet beschikbaar." : bezig ? "Bezig met zoeken." : leeg ? `Geen suggesties voor ${term}.` : "Suggesties beschikbaar. Blader met de pijltjestoetsen.";
  const rij = "block rounded-[var(--radius-field)] px-3 py-2.5 text-[max(15px,var(--klein))] hover:bg-mist focus-visible:bg-mist";

  return (
    <div
      ref={wrap}
      className={`relative ${className}`}
      // Tab voorbij de laatste suggestie: dicht, anders ligt het paneel over de navigatie. Zonder relatedTarget
      // (klik naast een link, ander venster) blijft het open: een klik erbuiten sluit hierboven al.
      onBlur={(e) => {
        if (e.relatedTarget instanceof Node && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      {/* action en name: Enter werkt ook vóór de scripts er zijn. */}
      <form role="search" action={routes.search()} onSubmit={submit} className="relative">
        <label htmlFor={`${panelId}-input`} className="sr-only">
          Zoeken in de catalogus
        </label>
        <Icon name="search" size={22} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          ref={input}
          id={`${panelId}-input`}
          name="q"
          type="search"
          value={q}
          maxLength={120}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            if (focusZonderOpenen.current) focusZonderOpenen.current = false;
            else setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault(); // anders wist de browser het zoekveld
              setOpen(false);
            }
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const dir = e.key === "ArrowDown" ? 1 : -1;
              if (showPanel) moveFocus(dir);
              else {
                // Het paneel was dicht (na Escape): eerst openen, dan pas staat er iets om naartoe te gaan.
                setOpen(true);
                requestAnimationFrame(() => moveFocus(dir));
              }
            }
          }}
          placeholder={PLACEHOLDER}
          autoComplete="off"
          // Tekstgrootte op aanraakschermen: 16px via globals.css, anders zoomt iOS in bij focus.
          // De voorbeeldtekst krimpt mee op een smal scherm of bij grote letters: zo blijft ze volledig leesbaar.
          className="h-[46px] w-full text-ellipsis rounded-[var(--radius-field)] border border-line-strong bg-white pl-12 pr-11 placeholder-shown:pr-3 text-base placeholder:text-[min(1rem,4.6vw)] placeholder:text-ink-60 [&::-webkit-search-cancel-button]:hidden"
        />
        {q && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              input.current?.focus();
            }}
            className="absolute right-0.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full hover:bg-sand"
            aria-label="Zoekterm wissen"
          >
            <Icon name="close" size={18} />
          </button>
        )}
      </form>

      <Suspense>
        <VolgAdres
          onWissel={(zoekterm) => {
            setOpen(false);
            // Op de zoekpagina volgt het veld de actuele zoekterm (bv. na een klik op een suggestie).
            if (zoekterm !== null) setQ(zoekterm);
          }}
        />
      </Suspense>

      {/* Schermlezers horen wat er in het paneel gebeurt, ook terwijl de focus in het veld blijft. */}
      <p role="status" className="sr-only">
        {melding}
      </p>

      {showPanel && (
        <div
          ref={panel}
          role="region"
          aria-label="Zoeksuggesties"
          aria-busy={bezig}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              moveFocus(e.key === "ArrowDown" ? 1 : -1);
            }
            if (e.key === "Escape") {
              focusZonderOpenen.current = true;
              setOpen(false);
              input.current?.focus();
            }
          }}
          // Hoogstens tot de onderrand van het scherm, met de servicebalk en wat marge meegerekend (liggende gsm).
          className={`absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-[min(70vh,max(160px,calc(100dvh/var(--site-zoom,1)-var(--header-h)-48px)))] overflow-y-auto overscroll-contain rounded-[var(--radius-tile)] bg-white p-4 shadow-[var(--shadow-pop)] ring-1 ring-line lg:p-5 ${uitsprong ? "lg:-left-[110px] lg:-right-[260px]" : ""}`}
        >
          {fout ? (
            <div className="py-6 text-center">
              <p className="font-medium">De suggesties zijn tijdelijk niet beschikbaar</p>
              <p className="mt-1 text-ink-60">Probeer het opnieuw, of druk op Enter om te zoeken.</p>
              <button
                type="button"
                data-suggestie
                onClick={() => {
                  // De knop verdwijnt: de focus gaat naar het veld, zodat Escape en de pijltjes blijven werken.
                  input.current?.focus();
                  setFoutBij(null);
                  setPoging((p) => p + 1);
                }}
                className="btn btn-outline btn-sm mt-4"
              >
                Opnieuw proberen
              </button>
            </div>
          ) : !data ? (
            <p className="py-6 text-center text-ink-60">Bezig met zoeken…</p>
          ) : leeg ? (
            <div className="py-6 text-center">
              <p className="font-medium">Geen suggesties voor “{term}”</p>
              <p className="mt-1 text-ink-60">Probeer een ander woord, bijvoorbeeld rolgordijn, behang of tapijt.</p>
            </div>
          ) : (
            // Tijdens het ophalen blijven de vorige suggesties gedimd staan: het paneel verspringt niet bij elke letter.
            <div className={`grid grid-cols-1 gap-6 transition-opacity duration-150 motion-reduce:transition-none ${metZijkolom && uitsprong ? "lg:grid-cols-[1fr_1.4fr]" : ""} ${bezig ? "opacity-50" : ""}`}>
              {metZijkolom && (
                <div className="min-w-0 space-y-5">
                  {wegen.length > 0 && (
                    <div>
                      <p className="mb-2 text-lg font-medium">Afdelingen en diensten</p>
                      <ul role="list">
                        {wegen.map((w) => (
                          <li key={w.href}>
                            <Link href={w.href} onClick={() => setOpen(false)} data-suggestie className={rij}>
                              <span className="font-medium">{w.naam}</span>
                              {w.uitleg && <span className="block text-klein text-ink-60">{w.uitleg}</span>}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {data.queries.length > 0 && (
                    <div>
                      <p className="mb-2 text-lg font-medium">Suggesties</p>
                      <ul role="list">
                        {data.queries.map((s) => (
                          <li key={s}>
                            <Link href={routes.search(s)} onClick={() => setOpen(false)} data-suggestie className={`${rij} flex items-center gap-2`}>
                              <Icon name="search" size={16} className="shrink-0 text-ink-60" />
                              {s}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
              <div className="min-w-0">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <p className="text-lg font-medium">Producten</p>
                  <Link href={routes.search(term)} onClick={() => setOpen(false)} data-suggestie className="btn btn-outline btn-sm">
                    Bekijk alle resultaten <Icon name="chevronRight" size={16} />
                  </Link>
                </div>
                {data.products.length === 0 && <p className="text-ink-60">Geen producten gevonden.</p>}
                <ul role="list" className="space-y-1">
                  {data.products.map((p) => (
                    <li key={p.id}>
                      <Link href={routes.product(p.slug)} onClick={() => setOpen(false)} data-suggestie className="flex items-center gap-4 rounded-[var(--radius-field)] p-2 hover:bg-mist focus-visible:bg-mist">
                        <ImageSlot src={p.image?.src} alt="" sizes="96px" className="aspect-[4/3] w-24 shrink-0 rounded-lg" />
                        <span className="min-w-0">
                          <span className="block truncate text-klein text-ink-60">{[p.brand ?? "Brunic", p.type].filter(Boolean).join(" · ")}</span>
                          <span className="line-clamp-2 text-sm">{p.title}</span>
                          <Price card={p} size="sm" className="mt-1" />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
