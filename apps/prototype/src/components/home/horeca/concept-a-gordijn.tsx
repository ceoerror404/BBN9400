"use client";

import { useEffect, useRef } from "react";

/** ADO · Sunset Dimout FR (2048×1365): de stof in plooien. Kleur 667 van dezelfde stof is donkerblauw. */
const STOF = "https://cdn.shopify.com/s/files/1/1072/8662/6636/files/gordijnstof-sunset-dimout-fr-ado-a90867c757.jpg?v=1790779161&width=960";
const KLEUR_667 = "rgb(34 50 94)";
/** Hoe donker de stof hangt: witte tekst haalt ook op de lichtste draad 4,5:1. */
const DIM = "rgb(132 132 132)";

/** Plooien: telkens een ander stuk van de foto, om en om gespiegeld zodat de naden doorlopen. */
const BANEN = [
  [0, 1, 1],
  [1, 0.25, 0.62],
  [0.25, 1, 0.8],
  [1, 0, 0.9],
  [0, 0.7, 0.75],
  [0.7, 0, 0.58],
  [0, 1, 0.94],
] as const;

type Vorm = { top: number; onder: number; vanaf: number; macht: number; baan: number };

/** De vorm van het open gordijn. Op gsm hangt de stof tot onder de tekst recht en gaat ze pas dan opzij. */
function vormVoor(breedte: number, hoogte: number, tekstOnder: number): Vorm {
  if (breedte < 700) return { top: 1.06, onder: 0.15, vanaf: Math.max(0, (tekstOnder - 90) / hoogte), macht: 1.6, baan: 250 };
  if (breedte < 960) return { top: 0.64, onder: 0.41, vanaf: 0, macht: 2, baan: 300 };
  return { top: 0.6, onder: 0.36, vanaf: 0, macht: 2, baan: 380 };
}

/** De stof plat uitgelegd: foto in plooien, in kleur 667, met een ronde laatste plooi. */
function weef(foto: HTMLImageElement, b: number, h: number, baan: number, schaal: number, rijen: number): HTMLCanvasElement {
  const doek = document.createElement("canvas");
  doek.width = b;
  doek.height = h;
  const c = doek.getContext("2d")!;
  let x = b;
  // Van de open rand naar links: zo valt de mooiste plooi altijd aan de rand.
  for (let i = 0; x > 0; i++) {
    const [van, tot, maat] = BANEN[i % BANEN.length];
    const w = Math.round(baan * maat * Math.abs(tot - van) * 1.3);
    c.save();
    c.translate(x - (tot > van ? w : 0), 0);
    if (tot < van) c.scale(-1, 1);
    // Op gsm hangt de foto twee keer onder elkaar, de tweede gespiegeld: anders rekt het weefsel uit.
    for (let r = 0; r < rijen; r++) {
      c.save();
      c.translate(0, (h / rijen) * (r % 2 ? r + 1 : r));
      if (r % 2) c.scale(1, -1);
      c.drawImage(foto, Math.min(van, tot) * foto.width, 0, Math.abs(tot - van) * foto.width, foto.height, 0, 0, w + 1, h / rijen + 1);
      c.restore();
    }
    c.restore();
    x -= w;
  }
  c.globalCompositeOperation = "color";
  c.fillStyle = KLEUR_667;
  c.fillRect(0, 0, b, h);
  c.globalCompositeOperation = "multiply";
  c.fillStyle = DIM;
  c.fillRect(0, 0, b, h);
  // De rand rondt af. Het stiksel van de zoom komt er in teken() op, zodat het scherp blijft.
  c.globalCompositeOperation = "source-over";
  const rand = c.createLinearGradient(b - 14 * schaal, 0, b, 0);
  rand.addColorStop(0, "rgb(6 10 24 / 0)");
  rand.addColorStop(1, "rgb(6 10 24 / 0.6)");
  c.fillStyle = rand;
  c.fillRect(b - 14 * schaal, 0, 14 * schaal, h);
  return doek;
}

/**
 * Tekent het gordijn rij per rij: elke rij van de stof wordt even breed als het gordijn op die hoogte.
 * Zo lopen de plooien mee met de rand. Het schuift één keer open als de sectie in beeld komt, en een
 * handbreedte verder als de hoofdknop de aandacht krijgt. Minder beweging gevraagd: meteen open.
 */
export function Gordijn() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stof = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = canvas.current;
    const raam = el?.parentElement;
    const c = el?.getContext("2d");
    if (!el || !raam || !c) return;
    const stil = window.matchMedia("(prefers-reduced-motion: reduce)");
    const tekst = raam.querySelector<HTMLElement>("[data-gordijn-tekst]");
    const knop = raam.querySelector<HTMLElement>("[data-gordijn-knop]");
    const foto = new Image();
    let doek: HTMLCanvasElement | null = null;
    let vorm: Vorm | null = null;
    let schaal = 1;
    let open = 0;
    let frame = 0;

    const teken = (fijn = true) => {
      if (!doek || !vorm) return;
      const { width: B, height: H } = el;
      const v = vorm;
      const breed = (y: number) => {
        const t = Math.max(0, (y / H - v.vanaf) / (1 - v.vanaf));
        const rust = v.top - (v.top - v.onder) * Math.pow(t, v.macht);
        const dicht = Math.max(v.top, 0.97);
        return (dicht - (dicht - rust) * open) * B;
      };
      c.clearRect(0, 0, B, H);
      const langsRand = (inzet: number) => {
        c.moveTo(breed(0) - inzet, 0);
        for (let y = 4; y < H; y += 4) c.lineTo(breed(y) - inzet, y);
        c.lineTo(breed(H) - inzet, H);
      };
      const vlak = () => {
        c.beginPath();
        langsRand(0);
        c.lineTo(0, H);
        c.lineTo(0, 0);
      };
      // In beweging volstaat één rij per twee css-pixels; stilstaand krijgt elke schermpixel zijn rij.
      const stap = fijn ? 1 : Math.max(1, Math.round(schaal * 2));
      for (let y = 0; y < H; y += stap) c.drawImage(doek, 0, y, doek.width, stap, 0, y, breed(y) + 2, stap);
      // De rand glad afsnijden, dan pas de schaduw op de zaal eronder leggen.
      c.save();
      c.globalCompositeOperation = "destination-in";
      vlak();
      c.fill();
      c.globalCompositeOperation = "destination-over";
      c.shadowColor = "rgb(10 6 6 / 0.55)";
      c.shadowBlur = 34 * schaal;
      c.shadowOffsetX = 8 * schaal;
      vlak();
      c.fill();
      c.restore();
      // De zoom: een vouwlijn met het stiksel ernaast.
      c.lineWidth = 1.5 * schaal;
      c.strokeStyle = "rgb(6 10 24 / 0.55)";
      c.beginPath();
      langsRand(25 * schaal);
      c.stroke();
      c.strokeStyle = "rgb(128 146 192 / 0.6)";
      c.lineCap = "round";
      c.setLineDash([4 * schaal, 4 * schaal]);
      c.beginPath();
      langsRand(20 * schaal);
      c.stroke();
      c.setLineDash([]);
    };

    const naar = (doel: number, duur: number) => {
      cancelAnimationFrame(frame);
      if (stil.matches) {
        open = doel;
        teken();
        return;
      }
      const van = open;
      const start = performance.now();
      const stap = (nu: number) => {
        const t = Math.min(1, Math.max(0, (nu - start) / duur));
        open = van + (doel - van) * (1 - Math.pow(1 - t, 3));
        teken(t === 1);
        if (t < 1) frame = requestAnimationFrame(stap);
      };
      frame = requestAnimationFrame(stap);
    };

    const meet = () => {
      if (!foto.naturalWidth || !raam.clientWidth) return;
      schaal = Math.min(2, window.devicePixelRatio || 1);
      el.width = Math.round(raam.clientWidth * schaal);
      el.height = Math.round(raam.clientHeight * schaal);
      vorm = vormVoor(
        raam.clientWidth,
        raam.clientHeight,
        tekst ? tekst.offsetTop + tekst.offsetHeight - parseFloat(getComputedStyle(tekst).paddingBottom) : 0,
      );
      doek = weef(foto, Math.round(el.width * Math.max(vorm.top, 0.8)), el.height, vorm.baan * schaal, schaal, raam.clientWidth < 700 ? 2 : 1);
      teken();
      stof.current?.setAttribute("data-klaar", "");
    };

    let geopend = false;
    const maat = new ResizeObserver(meet);
    const zicht = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || geopend) return;
        geopend = true;
        zicht.disconnect();
        naar(1, 1600);
      },
      { rootMargin: "0px 0px -35% 0px" },
    );
    foto.onload = () => {
      // Staat de sectie al in beeld, dan gaat het gordijn niet eerst dicht.
      // Op gsm hangt het meteen open: elk beeld hertekenen vraagt daar te veel van het toestel.
      if (stil.matches || raam.clientWidth < 700 || raam.getBoundingClientRect().top < window.innerHeight * 0.65) {
        open = 1;
        geopend = true;
      }
      maat.observe(raam);
      zicht.observe(raam);
    };
    // Pas laden als de sectie in de buurt komt.
    const nabij = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        nabij.disconnect();
        foto.src = STOF;
      },
      { rootMargin: "800px" },
    );
    nabij.observe(raam);

    // Op gsm is er geen plaats om verder te gaan.
    const verder = () => geopend && raam.clientWidth >= 700 && naar(1.12, 500);
    const terug = () => geopend && naar(1, 500);
    knop?.addEventListener("pointerenter", verder);
    knop?.addEventListener("pointerleave", terug);
    knop?.addEventListener("focus", verder);
    knop?.addEventListener("blur", terug);
    return () => {
      cancelAnimationFrame(frame);
      maat.disconnect();
      zicht.disconnect();
      nabij.disconnect();
      knop?.removeEventListener("pointerenter", verder);
      knop?.removeEventListener("pointerleave", terug);
      knop?.removeEventListener("focus", verder);
      knop?.removeEventListener("blur", terug);
    };
  }, []);

  return (
    <>
      <div ref={stof} className="ga-stof" aria-hidden />
      <noscript>
        <div className="ga-stof ga-stof-foto" />
      </noscript>
      <canvas ref={canvas} className="ga-doek" aria-hidden />
    </>
  );
}
