import { Fraunces } from "next/font/google";
import Link from "next/link";
import type { HomeInhoud } from "@/lib/inhoud/home";
import "./hero.css";

/** De cursieve letter van de tweede titelregel; enkel hier geladen. */
const cursief = Fraunces({ subsets: ["latin"], style: "italic", axes: ["SOFT", "WONK", "opsz"], display: "swap", variable: "--font-fraunces-cursief" });

const staal = (src: string) => `${src}&width=120&height=120&crop=center`;
const reeks = (naam: string, breedtes: number[]) => breedtes.map((b) => `/hero/${naam}-${b}.webp ${b}w`).join(", ");

/**
 * Opening van de homepage: één foto over de volle breedte met de tekst erop. De foto is links (op gsm
 * bovenaan) donkerder, zodat de witte tekst leesbaar blijft. Gsm en tablet hebben een eigen uitsnede.
 */
export function Hero({ label, title, titelRegels, subtitle, cta, secondary, image, producten = [] }: HomeInhoud["hero"]) {
  const eigenBeeld = image.src.startsWith("/hero/");
  return (
    <section aria-labelledby="hero-titel" className={`shell pt-3 md:pt-4 ${cursief.variable}`}>
      <div className="hero">
        <div className="hero-tekst">
          {label && <p className="hero-label">{label}</p>}
          <h1 id="hero-titel" className="font-display hero-titel">
            {titelRegels ? (
              <>
                {titelRegels[0]} <em>{titelRegels[1]}</em>
              </>
            ) : (
              title
            )}
          </h1>
          {subtitle && <p className="hero-uitleg">{subtitle}</p>}
          <div className="hero-knoppen">
            <Link href={cta.href} className="btn hero-knop">
              {cta.label}
              <Pijl />
            </Link>
            {secondary && (
              <Link href={secondary.href} className="hero-link">
                {secondary.label}
              </Link>
            )}
          </div>
        </div>
        <div className="hero-beeld">
          <picture>
            {eigenBeeld && <source media="(min-width: 1024px)" srcSet={reeks("thuis-foto", [1280, 1920, 2880, 3840])} sizes="100vw" />}
            {eigenBeeld && <source media="(min-width: 640px)" srcSet={reeks("thuis-foto-tablet", [1280, 2048])} sizes="100vw" />}
            {eigenBeeld && <source srcSet={reeks("thuis-foto-gsm", [750, 1290])} sizes="100vw" />}
            <img src={image.src} alt={image.alt} fetchPriority="high" />
          </picture>
          {producten.map((p) => (
            <Link key={p.soort} href={p.href} className="hero-product" data-soort={p.soort}>
              <span className="hero-punt" aria-hidden="true" />
              <span className="hero-kaart">
                {/* eslint-disable-next-line @next/next/no-img-element -- staal van het Shopify-CDN */}
                <img src={staal(p.staal)} alt="" width={40} height={40} />
                <span className="hero-lang">{p.label}</span>
                <span className="hero-kort">{p.kort}</span>
                <span className="sr-only">: {p.naam}</span>
                <Pijl schuin />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function Pijl({ schuin = false }: { schuin?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={schuin ? "M4.5 13.5 13.5 4.5M6.5 4.5h7v7" : "M2.5 9h13M10.5 4l5 5-5 5"} />
    </svg>
  );
}
