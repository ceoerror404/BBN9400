"use client";

import { useEffect, useRef, useState, type TouchEvent as ReactTouchEvent } from "react";
import { createPortal } from "react-dom";
import type { ProductImage } from "@/lib/catalog/types";
import { useHoudInBeeld, vergrendelPagina } from "@/lib/site/scroll";
import { useTerugSluit } from "@/lib/site/terug";
import { ImageSlot } from "@/components/ui/image-slot";
import { Icon } from "@/components/ui/icon";

/**
 * Hoe breed de foto's getoond worden, in echte schermpixels: de browser kiest daarmee het juiste
 * bestand. De galerij is 7/12 van de paginabreedte min de marges (ProductView), op zoom 0,9; vanaf
 * 1642 px groeit de pagina niet meer.
 */
const GROOT = "(min-width: 1642px) 882px, (min-width: 1280px) calc((100vw - 126px) * 0.584), (min-width: 1024px) calc((100vw - 83px) * 0.584), 100vw";
const HALF = "(min-width: 1642px) 440px, (min-width: 1280px) calc((100vw - 126px) * 0.29), (min-width: 1024px) calc((100vw - 83px) * 0.29), 50vw";

/** Het raster begint met zoveel foto's: één grote, twee kleine naast elkaar, één grote. Zo is elke rij vol. */
const EERSTE = 4;

/** Bij meer foto's staat er een teller: een rij van dertig stippen is breder dan het scherm. */
const MAX_STIPPEN = 8;

/**
 * Productgalerij zoals de referentie: desktop = groot beeld + raster van 2 kolommen
 * (met "Meer foto's tonen"), mobiel = swipebare strook met stippen. Klik opent een
 * lightbox (vegen, pijltjestoetsen + Escape, en de terugknop sluit ze). `heleFoto`: elke foto past heel in
 * haar kader, ook de eerste. `noot`: een zin onder de foto's.
 */
export function Gallery({ images, title, heleFoto = false, noot }: { images: ProductImage[]; title: string; heleFoto?: boolean; noot?: string }) {
  const [showAll, setShowAll] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const { ref: fotoKnop, onthoud } = useHoudInBeeld<HTMLButtonElement>();

  useEffect(() => {
    setActive(0);
    strip.current?.scrollTo({ left: 0 });
  }, [images]);

  if (images.length === 0) {
    return <ImageSlot alt="" className="aspect-[4/3] w-full rounded-[var(--radius-field)] border border-line" />;
  }

  // Eén foto meer dan het eerste raster? Dan staat ze er gewoon bij: geen knop voor één foto.
  const meer = images.length > EERSTE + 1;
  const desktop = showAll || !meer ? images : images.slice(0, EERSTE);

  return (
    <div>
      {/* Mobiel: swipebaar, stippen in een doorschijnend pilletje over het beeld */}
      <div className="relative overflow-x-clip max-lg:-mx-4 max-lg:px-4 md:max-lg:-mx-6 md:max-lg:px-6 lg:hidden">
        <div
          ref={strip}
          className="no-scrollbar -mx-4 flex snap-x snap-mandatory overflow-x-auto md:-mx-6"
          onScroll={(e) => {
            const el = e.currentTarget;
            setActive(Math.round(el.scrollLeft / el.clientWidth));
          }}
          role="group"
          aria-label="Productfoto's"
        >
          {images.map((img, i) => (
            <button key={`${img.src}-${i}`} type="button" onClick={() => setLightbox(i)} className="w-full shrink-0 snap-center" aria-label={`Foto ${i + 1} van ${images.length} vergroten`}>
              <ImageSlot src={img.src} alt={img.alt || title} priority={i === 0} sizes={GROOT} fit={heleFoto ? "contain" : "cover"} className="h-[270px] w-full bg-white sm:aspect-[4/3] sm:h-auto sm:max-h-[60svh]" />
            </button>
          ))}
        </div>
        {images.length > MAX_STIPPEN && (
          <p className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-ink/70 px-3 py-1 text-klein tabular-nums text-white" aria-hidden="true">
            {active + 1} / {images.length}
          </p>
        )}
        {images.length > 1 && images.length <= MAX_STIPPEN && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5 rounded-full bg-ink/35 px-2.5 py-1.5 backdrop-blur-sm" aria-hidden="true">
            {images.map((_, i) => (
              <span key={i} className={`h-1.5 rounded-full transition-all ${i === active ? "w-4 bg-white" : "w-1.5 bg-white/60"}`} />
            ))}
          </div>
        )}
      </div>

      {/* Desktop: gestapeld */}
      <div className="hidden lg:block">
        <div className="grid grid-cols-2 gap-2">
          {desktop.map((img, i) => {
            // Groot, twee klein, groot … Blijft er op het einde één kleine alleen over, dan wordt ze ook groot.
            const big = i % 3 === 0 || (i % 3 === 1 && i === desktop.length - 1);
            return (
              <button
                key={`${img.src}-${i}`}
                type="button"
                onClick={() => setLightbox(i)}
                className={`overflow-hidden rounded-[var(--radius-field)] border border-line bg-white ${big ? "col-span-2" : ""}`}
                aria-label={`Foto ${i + 1} van ${images.length} vergroten`}
              >
                <ImageSlot
                  src={img.src}
                  alt={img.alt || title}
                  priority={i === 0}
                  sizes={big ? GROOT : HALF}
                  fit={i === 0 && !heleFoto ? "cover" : "contain"}
                  className={big ? "aspect-[4/3] w-full" : "aspect-square w-full"}
                />
              </button>
            );
          })}
        </div>
        {meer && (
          <div className="mt-4 flex justify-center">
            <button
              ref={fotoKnop}
              type="button"
              onClick={() => {
                if (showAll) onthoud();
                setShowAll(!showAll);
              }}
              className="btn btn-outline btn-sm"
            >
              {showAll ? "Minder foto's tonen" : `Meer foto's tonen (${images.length - EERSTE})`}
            </button>
          </div>
        )}
      </div>

      {noot && <p className="mt-2 text-klein">{noot}</p>}

      {lightbox !== null && <Lightbox images={images} start={lightbox} title={title} onClose={() => setLightbox(null)} />}
    </div>
  );
}

/** Zoveel pixels opzij is een veeg, en geen tik met een onvaste vinger. */
const VEEG_PX = 40;

/** Met één vinger opzij vegen: naar links = volgende. Twee vingers, of vegen in een ingezoomde foto, blijft van de browser. */
function useVegen(stap: (d: 1 | -1) => void) {
  const begin = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (e: ReactTouchEvent) => {
      const ingezoomd = (window.visualViewport?.scale ?? 1) > 1.05;
      begin.current = e.touches.length === 1 && !ingezoomd ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    },
    onTouchEnd: (e: ReactTouchEvent) => {
      const van = begin.current;
      begin.current = null;
      if (!van) return;
      const dx = e.changedTouches[0].clientX - van.x;
      const dy = e.changedTouches[0].clientY - van.y;
      if (Math.abs(dx) >= VEEG_PX && Math.abs(dx) > Math.abs(dy) * 1.5) stap(dx < 0 ? 1 : -1);
    },
    onTouchCancel: () => {
      begin.current = null;
    },
  };
}

function Lightbox({ images, start, title, onClose }: { images: ProductImage[]; start: number; title: string; onClose: () => void }) {
  const [i, setI] = useState(start);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const terug = useTerugSluit(true, onClose);
  const stap = (d: 1 | -1) => setI((n) => (n + d + images.length) % images.length);
  const vegen = useVegen(stap);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const opener = document.activeElement;
    const ontgrendel = vergrendelPagina();
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key === "ArrowRight") setI((n) => (n + 1) % images.length);
      if (e.key === "ArrowLeft") setI((n) => (n - 1 + images.length) % images.length);
      // Tab blijft binnen de lightbox.
      if (e.key === "Tab" && dialog.current) {
        const f = dialog.current.querySelectorAll<HTMLElement>("button");
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      ontgrendel();
      document.removeEventListener("keydown", onKey);
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, [images.length]);

  return createPortal(
    <div ref={dialog} role="dialog" aria-modal="true" aria-label={`Foto's van ${title}`} onClickCapture={terug.onClickCapture} className="fixed inset-0 z-[90] flex flex-col bg-white">
      <div className="flex items-center justify-between px-4 py-3">
        <p role="status" className="text-sm text-ink-80">
          <span className="sr-only">
            Foto {i + 1} van {images.length}
          </span>
          <span aria-hidden="true">
            {i + 1} / {images.length}
          </span>
        </p>
        <button ref={closeBtn} type="button" onClick={onClose} className="flex size-11 items-center justify-center rounded-full hover:bg-mist" aria-label="Sluiten">
          <Icon name="close" />
        </button>
      </div>
      <div className="relative min-h-0 flex-1 touch-pan-y touch-pinch-zoom" {...(images.length > 1 ? vegen : {})}>
        {/* De hele schermbreedte: op een scherp of groot scherm laadt het bestand tot 2048 px. */}
        <ImageSlot src={images[i].src} alt={images[i].alt || title} sizes="100vw" fit="contain" className="absolute inset-0" />
        {images.length > 1 && (
          <>
            <button type="button" onClick={() => stap(-1)} className="absolute left-3 top-1/2 flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-[var(--shadow-pop)]" aria-label="Vorige foto">
              <Icon name="chevronLeft" />
            </button>
            <button type="button" onClick={() => stap(1)} className="absolute right-3 top-1/2 flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-[var(--shadow-pop)]" aria-label="Volgende foto">
              <Icon name="chevronRight" />
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
