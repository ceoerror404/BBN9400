"use client";

import Link from "next/link";
import posthog from "posthog-js";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Product, ProductOption, Variant } from "@/lib/catalog/types";
import {
  eenheidInWoorden,
  findVariant,
  formatMoney,
  formatQuantity,
  imagesForVariant,
  isPurchasable,
  kleurOptie,
  lineTotal,
  m2PerDoos,
  standaardVariant,
  toonHeleFoto,
  variantById,
  viaOfferte,
} from "@/lib/catalog/product";
import { breedteInCm, breedtesTekst, maatTekst, rekenBehang, rekenVloer, rekenZonderMarge, rolZin, stukRaad, stukTekst } from "@/lib/catalog/rol";
import { REKENHULP } from "@/data/rekenhulp";
import { useCart, useRecentlyViewed } from "@/lib/store/stores";
import { useProducts } from "@/lib/store/use-products";
import { SITE } from "@/lib/site/config";
import { isOpMaat, type Maatwerk } from "@/lib/site/maatwerk";
import { AFHALEN, BEDENKTIJD, LEVERTIJD, ROLMAAT_BEHANG, ROLMAAT_VLOER, STREEK, TERUG_OP_MAAT, ZELFDE_DAG } from "@/lib/site/teksten";
import { leverregel } from "@/lib/site/verzending";
import { headerHoogteGemeten, naarCssPx } from "@/lib/site/zoom";
import { meldWeergave } from "@/lib/analytics/bus";
import { productPayload } from "@/lib/analytics/payloads";
import { routes } from "@/lib/routes";
import { useCartUi } from "@/components/commerce/cart-ui";
import { maximumZin } from "@/components/commerce/mand-regel";
import { WishlistButton } from "@/components/commerce/wishlist-button";
import { Price } from "@/components/catalog/price";
import { MetTelefoon } from "@/components/content/met-telefoon";
import { Icon } from "@/components/ui/icon";
import { Spinner } from "@/components/ui/spinner";
import { vasteMaat } from "./dit-moet-u-weten";
import { Gallery } from "./gallery";
import { afgerondZin, breedteOptie, eigenAantalVervalt, hoeveelheid, keuzeInWoorden, kleurNaam, maatUitVeld, zelfdeKeuze, zelfdeMaten } from "./keuze";
import { Koopbalk } from "./koopbalk";
import { AlleLade, KleurKeuze, KnopKeuze, type Aanbod } from "./optie-keuze";
import { clampQuantity, QuantityInput } from "./quantity-input";
import { BehangRekenhulp, VloerRekenhulp, type Maten } from "./rekenhulp";

/**
 * In het adres: de uitvoering uit ?variant=… bepaalt enkel de kleur, de rolbreedte moet nog gekozen
 * worden. Zonder dit zou een herladen pagina stil op de smalste rol staan.
 */
const BREEDTE_OPEN = ["breedte", "kies"] as const;

/** Wat de hoofdknop doet. De vaste balk onderaan volgt dezelfde toestand. */
type Toestand = "aanvraag" | "uitverkocht" | "naad" | "smal" | "hoeveelheid" | "breedte" | "stof" | "koop";

/** Vanaf 1024 px staat de rekenhulp boven de knop, op een telefoon eronder. De server rekent met een telefoon. */
const BREED = "(min-width: 64rem)";
const volgBreed = (meld: () => void) => {
  const m = window.matchMedia(BREED);
  m.addEventListener("change", meld);
  return () => m.removeEventListener("change", meld);
};

/**
 * PDP-kern: galerij (links) + bestelblok (rechts, kleeft bij scrollen) + infosecties
 * onder de galerij. De gekozen variant staat in de URL (?variant=…) zodat een link
 * naar een specifieke kleur/maat werkt.
 *
 * De server rendert de standaardvariant (geen useSearchParams: dat zou de hele PDP uit de
 * server-HTML halen, B02); ?variant= wordt na het laden in de browser toegepast. De
 * beschikbaarheid komt live uit Shopify (/api/producten?live=1), de rest uit de momentopname.
 *
 * Vloer van de rol in meer dan één breedte: er is niets voorgekozen. De getoonde variant bepaalt
 * dan enkel de kleur en de foto's (`breedteOpen`), en er is geen koopknop tot de klant kiest.
 */
/** De zuinigste rol waar de kamer in één stuk op past, uit de breedtes die er in deze kleur zijn. */
const besteRol = (lengteCm: number, breedteCm: number, varianten: Variant[]) => rekenVloer(lengteCm, breedteCm, varianten.map((v) => v.rolCm as number), REKENHULP.vloerMargeCm);

export function ProductView({
  product: basis,
  info,
  maatwerk,
}: {
  product: Product;
  info: ReactNode;
  /** Afdeling: wel of geen op-maatverhaal (lib/site/maatwerk.ts). */
  maatwerk: Maatwerk;
}) {
  const { voegToe, bezigMet, tarieven } = useCartUi();
  /** Er wordt iets toegevoegd: de knop wacht op de bevestiging (een tweede klik doet niets). */
  const toevoegen = bezigMet !== null;
  const { track } = useRecentlyViewed();

  // Live beschikbaarheid over de momentopname leggen (valt stil terug op de momentopname).
  const { map: live } = useProducts([basis.id], { live: true });
  const liveVarianten = live.get(basis.id)?.variants;
  const product = useMemo<Product>(() => {
    if (!liveVarianten) return basis;
    const status = new Map(liveVarianten.map((v) => [v.id, v.availability]));
    return { ...basis, variants: basis.variants.map((v) => ({ ...v, availability: status.get(v.id) ?? v.availability })) };
  }, [basis, liveVarianten]);

  const breedte = breedteOptie(basis);
  // Dezelfde variant als de kaart, zo opent de pagina op het beeld dat de klant net zag.
  const [variantId, setVariantId] = useState(() => standaardVariant(basis).id);
  /** De server kent ?variant=… niet. Tot het adres gelezen is, geven de links geen variant mee: beter geen maat dan een verkeerde. */
  const [adresGelezen, setAdresGelezen] = useState(false);
  const variant: Variant = variantById(product, variantId) ?? product.variants[0];
  const [breedteOpen, setBreedteOpen] = useState(breedte !== undefined);
  /** De klant tikte op "Kies uw rolbreedte". */
  const [breedteGevraagd, setBreedteGevraagd] = useState(false);
  const [qty, setQty] = useState(product.quantity.min);
  /** De klant tikte zelf een hoeveelheid in of klikte op − of +: dan volgt ze de rekenhulp niet meer. */
  const [qtyZelf, setQtyZelf] = useState(false);
  /** De klant koos zelf een rolbreedte (of kwam binnen op een link met een breedte): de rekenhulp verandert ze niet. */
  const [breedteZelf, setBreedteZelf] = useState(false);
  const [afgerond, setAfgerond] = useState<{ ingevuld: number; wordt: number } | null>(null);
  const [lade, setLade] = useState<ProductOption | null>(null);
  const [error, setError] = useState("");
  /** Melding wanneer een keuze een andere optie mee moest wijzigen (combinatie bestaat niet, B09). */
  const [wissel, setWissel] = useState("");
  /** Wat de klant in de rekenhulp invulde: kamer (lengte, breedte) of muur (breedte, hoogte). */
  const [maten, setMaten] = useState<Maten>({ a: "", b: "" });
  /** Past de kamer niet op de rol, dan koos de klant "Toch bestellen". */
  const [toch, setToch] = useState(false);
  /** Bij gordijnstof koos de klant "Enkel de stof bestellen". */
  const [losseStof, setLosseStof] = useState(false);
  /** Komt de klant uit zijn winkelmand om een andere uitvoering te kiezen, dan vervangt zijn keuze die regel. */
  const [vervangt, setVervangt] = useState<string>();
  const { lines, hydrated, laadFout } = useCart();
  // Enkel een uitvoering van dit product: een zelf aangepast adres mag niets anders uit de mand halen.
  const oudeVariant = vervangt ? variantById(basis, vervangt) : undefined;
  const oudeRegel = hydrated && oudeVariant ? lines.find((l) => l.variantId === vervangt) : undefined;
  /** De mand laadt nog: pas daarna weten we of deze keuze iets vervangt. */
  const wachtOpMand = oudeVariant !== undefined && !hydrated && !laadFout;
  const [overgenomen, setOvergenomen] = useState(false);
  if (oudeRegel && !overgenomen) {
    setOvergenomen(true);
    setLosseStof(true);
    if (!qtyZelf) {
      setQty(oudeRegel.quantity);
      setQtyZelf(true);
    }
  }
  const buyRef = useRef<HTMLDivElement>(null);
  const breedteRef = useRef<HTMLDivElement>(null);
  const kolomRef = useRef<HTMLDivElement>(null);
  const [stickyVisible, setStickyVisible] = useState(false);

  useEffect(() => track(basis.id), [basis.id, track]);

  // Meting "product bekeken": één keer per bezoek aan de pagina, met de uitvoering waarop de
  // pagina opent (?variant=… uit de link, anders de standaard) — niet bij elke kleurwissel.
  useEffect(() => {
    const gevraagd = new URLSearchParams(window.location.search).get("variant");
    const getoond = (gevraagd && variantById(basis, gevraagd)) || standaardVariant(basis);
    meldWeergave("product", basis.id, { products: [productPayload(basis, getoond)] });
  }, [basis]);

  // ?variant=… uit een gedeelde link toepassen (enkel in de browser, zie boven). Ze bepaalt ook de rolbreedte.
  // Vóór het tekenen: zo kan er nooit op een knop geklikt worden die nog op de standaardvariant staat.
  useLayoutEffect(() => {
    setAdresGelezen(true);
    const q = new URLSearchParams(window.location.search);
    const gevraagd = q.get("variant");
    setVervangt(q.get("wijzig") ?? undefined);
    if (!gevraagd || !variantById(basis, gevraagd)) return;
    setVariantId(gevraagd);
    if (q.get(BREEDTE_OPEN[0]) !== BREEDTE_OPEN[1]) {
      setBreedteOpen(false);
      setBreedteZelf(true);
    }
  }, [basis]);

  // Ruimte onderaan de pagina zodat de kleverige bestelbalk (mobiel) de footer niet bedekt.
  useEffect(() => {
    document.body.classList.add("has-sticky-buybar");
    return () => document.body.classList.remove("has-sticky-buybar");
  }, []);

  // Kleverige bestelbalk tonen zodra de hoofdknop uit beeld is.
  useEffect(() => {
    const el = buyRef.current;
    if (!el) return;
    // Bovenmarge = kleverige header: een knop die onder de header schuift telt als "uit beeld".
    // De ruime ondermarge telt een knop onder het scherm mee als "in beeld": zo ziet de browser ook een sprong van boven naar voorbij de knop.
    const headerH = headerHoogteGemeten(110);
    const io = new IntersectionObserver(([e]) => setStickyVisible(!e.isIntersecting), {
      threshold: 0,
      rootMargin: `-${headerH}px 0px 100000px 0px`,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Is het bestelblok hoger dan het scherm, dan kleeft het met zijn onderkant: anders bleef die buiten beeld.
  useEffect(() => {
    const el = kolomRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => el.style.setProperty("--kolom-h", `${Math.ceil(naarCssPx(el.getBoundingClientRect().height))}px`));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const images = useMemo(() => imagesForVariant(product, variant), [product, variant]);

  /* ---------------- wat er gekozen is ---------------- */

  const type = product.facets.type?.[0];
  const unit = variant.price?.unit ?? "stuk";
  const kleur = kleurOptie(product);
  const kleurWaarde = kleur ? variant.options[kleur.name] : undefined;
  const naamKleur = kleur && kleurWaarde ? kleurNaam(product, kleurWaarde) : undefined;
  const vloer = product.rol?.soort === "vloer" ? product.rol : undefined;
  const behang = product.rol?.soort === "behang" ? product.rol : undefined;
  const isStof = type === "Gordijnstof";
  const isVloerkleed = type === "Vloerkleed";
  const opAanvraag = product.pricing === "on-request";
  /** Er staat een prijs, maar zonder rolmaat gaat het via een offerte. */
  const metOfferte = viaOfferte(product);
  const nietOnline = opAanvraag || metOfferte;

  /** De uitvoeringen die passen bij alles wat gekozen is, de rolbreedte buiten beschouwing: hieruit kiest de rekenhulp. */
  const perBreedte = product.variants.filter((v) => v.rolCm && zelfdeKeuze(v, variant.options, vloer?.optie));
  // De verlanglijst bewaart bij vloer van de rol de kleur, niet de breedte: steeds de eerste uitvoering van die kleur.
  // Zo blijft het hartje vol als de klant daarna een breedte kiest, en staat er nooit een breedte bij die niet gekozen is.
  const bewaarId = vloer && perBreedte.length > 1 ? perBreedte[0].id : variant.id;
  const gekozenBreedte = breedteOpen ? undefined : variant.rolCm;
  // Zolang er een rolbreedte te kiezen is, is de prijs de laagste van deze kleur, met "vanaf" als ze verschillen.
  const bedragen = breedteOpen ? perBreedte.flatMap((v) => (v.price ? [v.price.amount.amount] : [])) : [];
  const vanaf = new Set(bedragen).size > 1;
  const prijs = vanaf ? (perBreedte.find((v) => v.price?.amount.amount === Math.min(...bedragen))?.price ?? variant.price) : variant.price;
  /** Wat een waarde van een optie geeft, samen met de andere keuzes. Een rolbreedte die nog openstaat, telt bij de andere opties niet mee. */
  const aanbod = (optie: ProductOption) => (waarde: string): Aanbod => {
    const keuze = { ...variant.options, [optie.name]: waarde };
    const exact = breedteOpen && breedte && optie.name !== breedte.name ? product.variants.find((v) => zelfdeKeuze(v, keuze, breedte.name)) : findVariant(product, keuze);
    return exact ? { variant: exact, past: true } : { variant: product.variants.find((v) => v.options[optie.name] === waarde), past: false };
  };

  /* ---------------- rekenhulp ---------------- */

  const a = maatUitVeld(maten.a, vloer ? "m" : "cm");
  const b = maatUitVeld(maten.b, vloer ? "m" : "cm");
  const rekentVloer = REKENHULP.aan && !opAanvraag && vloer !== undefined && perBreedte.length > 0;
  const rekentBehang = REKENHULP.aan && !opAanvraag && behang !== undefined && rekenBehang(behang, 100, 100, REKENHULP.behangMargeCm) !== null;
  // Past de kamer op de breedte die de klant zelf koos, dan rekenen we met die rol; anders met de zuinigste die wel past.
  const vloerVoor = (zelfGekozen: number | undefined, varianten: Variant[]) => {
    if (!rekentVloer || !a || !b) return null;
    const opGekozen = zelfGekozen ? rekenVloer(a, b, [zelfGekozen], REKENHULP.vloerMargeCm) : null;
    return opGekozen?.soort === "past" ? opGekozen : besteRol(a, b, varianten);
  };
  const vloerUitkomst = vloerVoor(breedteZelf ? gekozenBreedte : undefined, perBreedte);
  const behangUitkomst = rekentBehang && a && b ? rekenBehang(behang, a, b, REKENHULP.behangMargeCm) : null;
  const vloerKeuze = vloerUitkomst?.soort === "past" ? perBreedte.find((v) => v.rolCm === vloerUitkomst.breedteCm) : undefined;
  /** Geen enkele rol is breed genoeg. `netNiet`: de kamer past wel, maar niet met de snijmarge erbij. */
  const breedsteRol = vloerUitkomst?.soort === "naad" ? vloerUitkomst.breedste : undefined;
  const netNiet = breedsteRol !== undefined && a !== null && b !== null && Math.min(a, b) <= breedsteRol;
  /** De klant koos een rol waar zijn kamer niet op past, en er is een bredere. */
  const teSmal = vloerKeuze !== undefined && gekozenBreedte !== undefined && gekozenBreedte !== vloerKeuze.rolCm;

  // Wat de rekenhulp uitkomt, is meteen de hoeveelheid bij de knop: anders bestelt iemand 1 m² onder een berekening van 18 m².
  // Bestelt de klant toch de rol waar zijn kamer net op past, dan is dit de hoeveelheid voor die kamer.
  const zonderMarge = toch && netNiet && a && b && breedsteRol === gekozenBreedte ? rekenZonderMarge(a, b, breedsteRol, REKENHULP.vloerMargeCm) : null;
  const berekend = vloerUitkomst?.soort === "past" ? (teSmal ? undefined : vloerUitkomst.m2) : (zonderMarge ?? behangUitkomst?.rollen);
  // Bij stuks staat er geen teller op de pagina: het aantal uit de mand geldt enkel zolang het die regel vervangt.
  const eigenAantal = unit === "stuk" && !oudeRegel ? product.quantity.min : qty;
  const aantal = clampQuantity(!qtyZelf && berekend !== undefined ? berekend : eigenAantal, product.quantity);
  /** Meer dan er online te bestellen is (een heel lange muur): de knop stopt op het maximum, met uitleg. */
  const bovenMaximum = (uitkomst: number | undefined) => uitkomst !== undefined && product.quantity.max !== undefined && uitkomst > product.quantity.max;
  const totaal = variant.price && !breedteOpen ? lineTotal(variant.price.amount.amount, aantal) : null;

  /* ---------------- knop ---------------- */

  const toestand: Toestand = nietOnline
    ? "aanvraag"
    : !isPurchasable(product, variant) && !(breedteOpen && perBreedte.some((v) => isPurchasable(product, v)))
      ? "uitverkocht"
      : vloerUitkomst?.soort === "naad" && !toch
        ? "naad"
        : teSmal && !toch
          ? "smal"
          : // Op een te smalle rol klopt geen enkel berekend aantal: de klant vult het zelf in.
            teSmal && !qtyZelf
          ? "hoeveelheid"
          : breedteOpen
          ? "breedte"
          : isStof && !losseStof
            ? "stof"
            : "koop";

  const variantInLink = adresGelezen || product.variants.length === 1 ? variant.id : undefined;
  const opmetingHref = routes.quote({ product: product.slug, variant: variantInLink, breedteOpen });
  // Een prijs vragen: maatwerk via de opmeting, behang en losse producten (ook een vloerkleed in een vaste maat, of passement) via de winkel.
  // Het formulier staat dan op "offerte": wie een prijs vraagt, hoeft geen opmeting te willen.
  const prijsHref = routes.quote({ product: product.slug, variant: variantInLink, breedteOpen, offerte: true, naarWinkel: !isOpMaat(maatwerk) || isVloerkleed || type === "Passement" });

  /** Zet de variant in het adres. `naPaneel`: een open zijpaneel heeft een eigen stap in de geschiedenis, en die gaat eerst weg. */
  const schrijfAdres = (id: string, open: boolean, naPaneel: boolean) => {
    const schrijf = () => {
      const q = new URLSearchParams(window.location.search);
      q.set("variant", id);
      if (open) q.set(...BREEDTE_OPEN);
      else q.delete(BREEDTE_OPEN[0]);
      // De bestaande toestand gaat mee, zonder de merktekens van Next: dan houdt Next de router zelf in sync, zonder nieuwe serveraanvraag.
      const toestandNu = { ...window.history.state };
      delete toestandNu.__NA;
      delete toestandNu._N;
      window.history.replaceState(toestandNu, "", `${window.location.pathname}?${q.toString()}`);
    };
    if (!naPaneel) return schrijf();
    // Komt die stap er niet, dan schrijven we na even wachten toch; op een andere pagina nooit meer.
    const pad = window.location.pathname;
    const na = () => {
      window.removeEventListener("popstate", na);
      window.clearTimeout(wacht);
      window.setTimeout(() => window.location.pathname === pad && schrijf(), 0);
    };
    const wacht = window.setTimeout(na, 600);
    window.addEventListener("popstate", na);
  };

  /** `?wijzig=` weg na het wisselen: herladen of teruggaan geeft dan weer een gewone productpagina. */
  const schrijfWijzig = (id: string | null) => {
    const url = new URL(window.location.href);
    if (url.pathname !== routes.product(product.slug)) return; // de klant is intussen verder
    if (id) url.searchParams.set("wijzig", id);
    else url.searchParams.delete("wijzig");
    const toestandNu = { ...window.history.state };
    delete toestandNu.__NA;
    delete toestandNu._N;
    window.history.replaceState(toestandNu, "", url.pathname + url.search);
  };

  const choose = (optie: ProductOption, value: string, naPaneel = false) => {
    if (naPaneel) setLade(null);
    const { variant: next, past } = aanbod(optie)(value);
    if (!next) return;
    setVariantId(next.id);
    setError("");
    let open = optie.name === breedte?.name ? false : breedteOpen;
    let zin = "";
    if (!past) {
      const gewijzigd = Object.entries(next.options).filter(([k, v]) => k !== optie.name && variant.options[k] !== v);
      if (breedte && !breedteOpen && gewijzigd.some(([k]) => k === breedte.name)) {
        // De kleur bestaat niet op de gekozen rol: we kiezen geen andere breedte in de plaats van de klant.
        open = true;
        zin = `${kleurNaam(product, value).kort} bestaat niet op een rol van ${maatTekst(variant.rolCm ?? 0)}. Kies opnieuw uw rolbreedte.`;
      } else if (gewijzigd.length) {
        // Bestaat de combinatie niet, dan wisselt een andere optie mee: dat zeggen we (B09).
        zin = `${value} bestaat niet in ${gewijzigd.map(([k]) => `${k.toLowerCase()} ${variant.options[k]}`).join(" en ")}. Wij kozen ${gewijzigd.map(([k, v]) => `${k.toLowerCase()} ${v}`).join(" en ")}.`;
      }
      zin = zin.charAt(0).toUpperCase() + zin.slice(1);
    }
    setWissel(zin);
    const zelf = optie.name === breedte?.name || open ? !open : breedteZelf;
    setBreedteZelf(zelf);
    const nieuweBreedte = open ? undefined : next.rolCm;
    if (vloer && eigenAantalVervalt(gekozenBreedte, nieuweBreedte, a !== null && b !== null)) {
      setQty(product.quantity.min);
      setQtyZelf(false);
      setAfgerond(null);
    }
    // "Toch bestellen" gold voor de vorige uitkomst: bestaat deze kleur wel op een rol waar de kamer op past, dan stellen we die voor.
    const uitkomst = vloerVoor(zelf ? nieuweBreedte : undefined, product.variants.filter((v) => v.rolCm && zelfdeKeuze(v, next.options, vloer?.optie)));
    if (optie.name === breedte?.name || JSON.stringify(uitkomst) !== JSON.stringify(vloerUitkomst)) setToch(false);
    setBreedteOpen(open);
    setBreedteGevraagd(false);
    schrijfAdres(next.id, open, naPaneel);
  };

  const rustig = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** "Kies uw rolbreedte": naar de keuze, met de focus op de eerste breedte die kan. */
  const naarBreedte = () => {
    setBreedteGevraagd(true);
    breedteRef.current?.scrollIntoView({ block: "center", behavior: rustig() ? "auto" : "smooth" });
    breedteRef.current?.querySelector<HTMLElement>("button:not([aria-disabled])")?.focus({ preventScroll: true });
  };

  /** "Kies uw hoeveelheid": naar het veld, met het getal geselecteerd zodat de klant meteen kan typen. */
  const naarHoeveelheid = () => {
    const veld = buyRef.current?.querySelector("input");
    buyRef.current?.scrollIntoView({ block: "center", behavior: rustig() ? "auto" : "smooth" });
    veld?.focus({ preventScroll: true });
    veld?.select();
  };

  /** Na een keuze die de knoppen verandert: het bestelblok in beeld en de focus erop. */
  const naarBestellen = () =>
    requestAnimationFrame(() => {
      const el = buyRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.top < headerHoogteGemeten(110) || r.bottom > window.innerHeight) el.scrollIntoView({ block: "center", behavior: rustig() ? "auto" : "smooth" });
      el.focus({ preventScroll: true });
    });

  /** De maten in de rekenhulp veranderen: koos de klant zelf geen breedte, dan kiest de rekenhulp de rol waar de kamer op past. */
  const vulMaten = (m: Maten) => {
    setMaten(m);
    if (zelfdeMaten(m, maten, vloer ? "m" : "cm")) return;
    setToch(false);
    setQtyZelf(false);
    setAfgerond(null);
    if (!breedte || breedteZelf) return;
    const [l, br] = [maatUitVeld(m.a, "m"), maatUitVeld(m.b, "m")];
    const uitkomst = l && br ? besteRol(l, br, perBreedte) : null;
    const v = uitkomst?.soort === "past" ? perBreedte.find((x) => x.rolCm === uitkomst.breedteCm) : undefined;
    if (v ? !breedteOpen && v.id === variant.id : breedteOpen) return;
    setVariantId(v?.id ?? variant.id);
    setBreedteOpen(!v);
    setBreedteGevraagd(false);
    setWissel("");
    schrijfAdres(v?.id ?? variant.id, !v, false);
  };

  const neemOver = () => {
    if (vloerUitkomst?.soort === "past" && vloerKeuze) {
      setVariantId(vloerKeuze.id);
      setBreedteOpen(false);
      setBreedteGevraagd(false);
      setBreedteZelf(false);
      schrijfAdres(vloerKeuze.id, false, false);
    }
    setQtyZelf(false);
    setAfgerond(null);
    setWissel("");
    setError("");
    naarBestellen();
  };

  // Het winkelmandpaneel opent pas als de toevoeging bevestigd is (cart-ui.tsx); mislukt ze, dan staat de melding hier bij de knop.
  const add = async () => {
    if (toestand !== "koop" || !variant.price) return;
    if (toevoegen || wachtOpMand) return;
    setError("");
    const oude = oudeRegel?.variantId;
    // Vóór het paneel opent: dat krijgt een eigen stap in de geschiedenis.
    if (oude) schrijfWijzig(null);
    const res = await voegToe({ productId: product.id, variantId: variant.id, quantity: aantal, max: product.quantity.max, vervangt: oude });
    if (res.status === "toegevoegd") {
      setVervangt(undefined);
      posthog.capture("product_added_to_cart", {
        product_id: product.id,
        product_title: product.title,
        product_brand: product.brand ?? null,
        variant_id: variant.id,
        quantity: aantal,
        unit,
        line_total: totaal,
        replaced_existing_line: Boolean(oude),
      });
    } else if (oude) schrijfWijzig(oude);
    if (res.status === "maximum") {
      setError(
        maximumZin(product.quantity.max ?? res.quantity, unit, res.quantity),
      );
    } else if (res.status === "fout") {
      setError(res.melding);
    }
  };

  /** De hoofdknop. In de vaste balk staat het bedrag er al naast, dus daar kort. */
  const hoofdknop = (balk: boolean) => {
    const klasse = `btn btn-primary min-w-0 whitespace-normal leading-tight ${balk ? "shrink-0 px-[18px]" : "flex-auto px-3 max-[430px]:w-full"}`;
    if (toestand === "aanvraag")
      return (
        <Link href={prijsHref} className={klasse}>
          Offerte aanvragen
        </Link>
      );
    if (toestand === "naad" || toestand === "stof")
      return (
        <Link href={opmetingHref} className={klasse}>
          Opmeting aanvragen
        </Link>
      );
    if (toestand === "smal" && vloerUitkomst?.soort === "past")
      return (
        <button type="button" onClick={neemOver} className={klasse}>
          {balk ? `Kies ${maatTekst(vloerUitkomst.breedteCm)} breed` : `Kies ${maatTekst(vloerUitkomst.breedteCm)} breed en ${hoeveelheid(vloerUitkomst.m2, "m2")}`}
        </button>
      );
    if (toestand === "breedte")
      return (
        <button type="button" onClick={naarBreedte} className={klasse}>
          Kies uw rolbreedte
        </button>
      );
    if (toestand === "hoeveelheid")
      return (
        <button type="button" onClick={naarHoeveelheid} className={klasse}>
          Kies uw hoeveelheid
        </button>
      );
    return (
      // Tijdens het toevoegen aria-disabled, niet disabled: de knop houdt de focus, zodat die na het sluiten van het paneel hier terugkomt.
      <button type="button" onClick={add} disabled={toestand === "uitverkocht"} aria-disabled={toevoegen || wachtOpMand || undefined} className={`${klasse} aria-disabled:cursor-progress`}>
        {toestand === "uitverkocht" ? (
          "Uitverkocht"
        ) : toevoegen || wachtOpMand ? (
          <>
            <Spinner /> Even geduld…
          </>
        ) : balk || totaal === null ? (
          oudeRegel ? "Wijzigen" : "In winkelmand"
        ) : (
          <span>
            {oudeRegel ? "Winkelmand wijzigen" : "In winkelmand"} · <span className="whitespace-nowrap">{formatMoney(totaal)}</span>
          </span>
        )}
      </button>
    );
  };

  /* ---------------- teksten ---------------- */

  const onderTitel = [
    product.brand ?? "Brunic",
    product.line && !product.title.includes(product.line) ? `collectie ${product.line}` : undefined,
    // "Behang vintage auto's …": de soort staat dan al in de titel.
    type && !product.title.toLowerCase().startsWith(type.toLowerCase()) ? type.toLowerCase() : undefined,
    // "Structuur / dessin" is de restgroep van de filter: dat zegt een klant niets.
    vloer && type === "Vinylvloer" && product.facets.look?.[0] !== "Structuur / dessin" ? product.facets.look?.[0]?.toLowerCase() : undefined,
    isStof ? product.dimensions.find((s) => s.label === "Stofbreedte" && /^\d+\s*cm$/.test(s.value))?.value.replace(/(\d)\s*cm/, "$1\u00a0cm breed") : undefined,
  ]
    .filter(Boolean)
    .join(" · ");

  const maatOptie = product.options.find((o) => /maat|afmeting|formaat/i.test(o.name));
  const maat = maatOptie ? variant.options[maatOptie.name] : undefined;
  const meerMaten = (maatOptie?.values.filter((v) => !/staal/i.test(v.value)).length ?? 0) > 1;
  const doosM2 = unit === "doos" ? m2PerDoos(product) : null;
  const rest = product.options.filter((o) => o !== kleur);
  const afronding = afgerond ?? (!qtyZelf && berekend !== undefined && bovenMaximum(berekend) ? { ingevuld: berekend, wordt: aantal } : null);
  const uitleg = afronding && toestand === "koop" ? afgerondZin(afronding.ingevuld, afronding.wordt, unit, product.quantity) : null;
  const raad = gekozenBreedte && vloer ? stukRaad(gekozenBreedte, vloer.breedtes) : null;
  const zinRol = behang ? rolZin(behang) : undefined;
  const maatBeeld = behang && !zinRol ? vasteMaat(product) : undefined;
  // Zonder gekozen breedte of hoeveelheid is er nog geen bedrag: dan staat het tarief er met de drempel.
  const lever = leverregel(product.leverklasse, toestand === "naad" || toestand === "smal" || toestand === "hoeveelheid" ? null : totaal, tarieven);
  const bel = (
    <a href={SITE.phone.href} className="whitespace-nowrap font-medium underline underline-offset-2">
      {SITE.phone.display}
    </a>
  );
  const link = "font-medium underline underline-offset-2";

  const vanRol = vloer !== undefined;
  /** Wij snijden een stuk voor de klant: dan geldt de wettelijke bedenktijd niet. Vinyl in dozen en fotobehang in een vaste maat horen er niet bij. */
  const gesneden = vanRol || isStof;
  const gratisOpmeten = vanRol || type === "Tapijttegel" || type === "Fotobehang op maat" || (isStof && opAanvraag);

  /** Vasttapijt dat ook bij Tapijten op maat staat: hier koopt de klant een stuk van de rol, een tapijt op maat gaat via een offerte. */
  const ookOpMaat = type === "Vasttapijt" && product.categoryIds.includes("s-tapijten-op-maat");

  const breed = useSyncExternalStore(volgBreed, () => window.matchMedia(BREED).matches, () => false);
  /** Al wat op een groot scherm na de rekenhulp komt. Zo staat ze daar ook juist zolang de pagina nog laadt. */
  const naRekenhulp = rekentVloer ? "lg:order-1" : "";
  // De plaats in de code is die op het scherm: wie met de tabtoets werkt, volgt dezelfde weg.
  const vloerRekenhulp = rekentVloer && (
    <VloerRekenhulp
      maten={maten}
      onMaten={vulMaten}
      uitkomst={vloerUitkomst}
      bedrag={vloerUitkomst?.soort === "past" && vloerKeuze?.price ? lineTotal(vloerKeuze.price.amount.amount, vloerUitkomst.m2) : null}
      ingevuld={vloerUitkomst?.soort !== "past" ? false : bovenMaximum(vloerUitkomst.m2) && gekozenBreedte === vloerUitkomst.breedteCm ? null : gekozenBreedte === vloerUitkomst.breedteCm && aantal === vloerUitkomst.m2}
      kiestBreedte={breedte !== undefined && gekozenBreedte !== vloerKeuze?.rolCm}
      teSmalCm={teSmal ? gekozenBreedte : undefined}
      onNeemOver={neemOver}
      opmetingHref={opmetingHref}
    />
  );

  // Een sfeerfoto zonder kleur, of van een andere kleur, zegt niets over de gekozen kleur.
  const sfeerAnders = (kleur?.values.length ?? 0) > 1 && images.some((i) => i.soort === "sfeer" && i.optionValue !== kleurWaarde);

  const balkPrijs = opAanvraag ? (
    "Prijs op aanvraag"
  ) : toestand === "koop" && totaal !== null ? (
    formatMoney(totaal)
  ) : prijs ? (
    <>
      {vanaf && "vanaf "}
      {formatMoney(prijs.amount.amount)} <span className="inline-block font-normal">{eenheidInWoorden(prijs.unit, type)}</span>
    </>
  ) : (
    "Prijs op aanvraag"
  );
  const balkKeuze =
    toestand === "naad"
      ? netNiet
        ? `Past net niet op ${maatTekst(breedsteRol ?? 0)}`
        : "Uw kamer is breder dan de rol"
      : toestand === "smal"
        ? `Uw kamer past niet op ${maatTekst(gekozenBreedte ?? 0)}`
      : nietOnline
        ? `${product.title}${product.brand ? ` van ${product.brand}` : ""}`
        : toestand === "breedte"
          ? [type, (kleur?.values.length ?? 0) > 1 ? naamKleur?.kort : undefined].filter(Boolean).join(" · ")
          : [
              gekozenBreedte ? `${maatTekst(gekozenBreedte)} breed` : maat,
              toestand === "koop" && unit !== "stuk" ? hoeveelheid(aantal, unit) : undefined,
              gekozenBreedte || (kleur?.values.length ?? 0) < 2 ? undefined : naamKleur?.kort,
            ]
              .filter(Boolean)
              .join(" · ") || product.title;

  return (
    <>
      <div className="grid grid-cols-1 gap-x-11 gap-y-3.5 [grid-template-areas:'gallery'_'buy'_'info'] lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:grid-rows-[auto_1fr] lg:gap-y-8 lg:[grid-template-areas:'gallery_buy'_'info_buy']">
        <div className="min-w-0 [grid-area:gallery]">
          <Gallery
            images={images}
            title={product.title}
            heleFoto={toonHeleFoto(type)}
            noot={sfeerAnders ? "Op een sfeerfoto kan een andere kleur staan dan die u koos." : undefined}
          />
          {images.length === 0 && product.images.length > 0 && <p className="mt-3 text-[max(15px,var(--klein))] text-ink-80">Van deze kleur hebben wij geen foto.</p>}
        </div>

        <aside className="min-w-0 [grid-area:buy]" aria-label="Bestellen">
          <div
            ref={kolomRef}
            className="kleeft flex flex-col lg:sticky lg:top-[min(calc(var(--header-h,106px)+16px),calc(100vh/var(--site-zoom,1)-var(--kolom-h,0px)-16px))]"
          >
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h1 className="font-display text-[max(26px,min(1.625rem,9vw))] leading-tight [overflow-wrap:anywhere] lg:text-[2.125rem]">{product.title}</h1>
                <p className="mt-1 text-klein text-ink-60">
                  {onderTitel}
                  {/* Zonder artikelnummer valt de catalogus terug op het nummer van Shopify: dat zegt een klant niets. */}
                  {!breedteOpen && variant.sku !== variant.id && <> · <span className="whitespace-nowrap">art.nr. {variant.sku}</span></>}
                </p>
              </div>
              <WishlistButton productId={product.id} variantId={bewaarId} title={product.title} variant="inline" />
            </div>

            <div className="mt-2 flex flex-wrap items-baseline gap-x-1">
              <Price price={prijs} pricing={product.pricing} fromPrice={vanaf} type={type} size="lg" />
              {!opAanvraag && isVloerkleed && maat && <span className="text-base">voor {maat}</span>}
              {!opAanvraag && behang?.breedteCm && behang.lengteCm && (
                <span className="text-base">
                  van {maatTekst(behang.breedteCm)} × {maatTekst(behang.lengteCm)}
                </span>
              )}
            </div>
            {!opAanvraag && unit === "doos" && prijs && doosM2 && (
              <p className="mt-1 text-[max(15px,var(--klein))]">
                Een doos is {formatQuantity(doosM2)} m². Dat is {formatMoney(prijs.amount.amount / doosM2)} per m².
              </p>
            )}
            {!opAanvraag && isStof && (
              <p className="mt-2 text-[max(15px,var(--klein))]">
                Dit is de prijs van de stof per meter, niet van een afgewerkt gordijn.
              </p>
            )}
            {opAanvraag && (
              <p className="mt-2 text-[max(15px,var(--klein))]">
                {aanvraagZin(type, meerMaten)} {ZELFDE_DAG}
              </p>
            )}

            {(product.options.some((o) => o.values.length > 1) || vloer || isVloerkleed) && (
              <div className="mt-3.5 space-y-3.5 lg:mt-4 lg:space-y-4">
                {kleur && kleurWaarde && kleur.values.length > 1 && (
                  <KleurKeuze product={product} optie={kleur} gekozen={kleurWaarde} aanbod={aanbod(kleur)} onKies={(w) => choose(kleur, w)} onAlle={() => setLade(kleur)} />
                )}
                {rest.map((o) => {
                  if (o.name === breedte?.name)
                    return (
                      <div key={o.name} ref={breedteRef}>
                        <KnopKeuze
                          optie={o}
                          titel="Rolbreedte"
                          gekozen={breedteOpen ? undefined : variant.options[o.name]}
                          aanbod={aanbod(o)}
                          metPrijs={new Set(perBreedte.map((v) => v.price?.amount.amount)).size > 1}
                          andereKeuze="kleur"
                          schrijf={(w) => {
                            const cm = breedteInCm(w);
                            return cm ? maatTekst(cm) : w;
                          }}
                          nadruk={breedteGevraagd && breedteOpen}
                          onKies={(w) => choose(o, w)}
                        >
                          {breedteOpen && !opAanvraag && (
                            <p className={`text-[max(15px,var(--klein))] ${breedteGevraagd ? "font-semibold" : ""}`}>Kies eerst uw rolbreedte. Dan ziet u welk stuk u krijgt.</p>
                          )}
                        </KnopKeuze>
                      </div>
                    );
                  // Eén waarde: een feit, geen keuze. Een enkele rolbreedte staat hieronder.
                  if (o.values.length < 2) return vloer?.optie === o.name ? null : <Feit key={o.name} naam={o.name} waarde={o.values[0]?.value} />;
                  return (
                    <KnopKeuze
                      key={o.name}
                      optie={o}
                      titel={o.name}
                      gekozen={variant.options[o.name]}
                      aanbod={aanbod(o)}
                      metPrijs
                      andereKeuze="kleur"
                      onKies={(w) => choose(o, w)}
                      onAlle={() => setLade(o)}
                      alleTekst={/maat/i.test(o.name) ? `Alle ${o.values.length} maten` : `Alle ${o.values.length} keuzes`}
                    />
                  );
                })}
                {vloer && !breedte && vloer.breedtes.length > 0 && <Feit naam="Rolbreedte" waarde={breedtesTekst(vloer.breedtes)} />}
              </div>
            )}
            <div role="status">
              {/* Past de kamer op geen enkele rol, dan valt er ook geen breedte te kiezen. */}
              {wissel && !(breedteOpen && toestand === "naad") && (
                <p className="mt-3 flex items-start gap-2 text-[max(15px,var(--klein))]">
                  <Icon name="info" size={20} className="shrink-0" /> {wissel}
                </p>
              )}
            </div>

            {breed && vloerRekenhulp}
            {rekentBehang && (
              <BehangRekenhulp
                maten={maten}
                onMaten={vulMaten}
                uitkomst={behangUitkomst}
                bedrag={behangUitkomst && variant.price ? lineTotal(variant.price.amount.amount, behangUitkomst.rollen) : null}
                ingevuld={bovenMaximum(behangUitkomst?.rollen) ? null : behangUitkomst?.rollen === aantal}
                onNeemOver={neemOver}
              />
            )}
            {!opAanvraag && behang && !rekentBehang && (
              <Melding>
                {maatBeeld ? (
                  <>Dit behang is {maatBeeld}. Meet eerst de breedte en de hoogte van uw muur.</>
                ) : !zinRol ? (
                  <>
                    {ROLMAAT_BEHANG} {ZELFDE_DAG}
                  </>
                ) : (
                  <>
                    {behang.aansluiting === "verspringend" ? "Bij dit behang verspringt het patroon van baan tot baan." : "Bij dit behang kunnen wij het aantal rollen hier niet berekenen."} Bel ons met de
                    breedte en de hoogte van uw muur, dan rekenen wij het uit: {bel}.
                  </>
                )}
              </Melding>
            )}
            {metOfferte && vloer && (
              <Melding>
                {ROLMAAT_VLOER} {ZELFDE_DAG}
              </Melding>
            )}

            <div role="status" className={naRekenhulp}>
              {toestand === "hoeveelheid" && <p className="mt-4 text-[max(15px,var(--klein))] font-semibold">Vul zelf in hoeveel m² u nodig hebt.</p>}
              {uitleg && (
                <p className="mt-4 text-[max(15px,var(--klein))]">
                  {uitleg.tekst}
                  <b className="font-semibold">{uitleg.vet}</b>
                  <MetTelefoon tekst={uitleg.na} />
                </p>
              )}
              {toestand === "koop" && gekozenBreedte && raad && (qtyZelf || berekend === undefined || zonderMarge !== null) && (
                <Melding>
                  <b className="font-semibold">
                    {hoeveelheid(aantal, "m2")} is een stuk van {stukTekst(aantal, gekozenBreedte)}.
                  </b>{" "}
                  Is uw kamer langer, neem dan meer m².{" "}
                  {raad.breder === "kies" ? (
                    "Is ze breder, kies dan een bredere rol."
                  ) : (
                    <>
                      Is ze breder dan {maatTekst(gekozenBreedte)},{" "}
                      <a href={SITE.phone.href} className={link}>
                        bel ons
                      </a>{" "}
                      dan of{" "}
                      <Link href={opmetingHref} className={link}>
                        laat opmeten
                      </Link>
                      .
                    </>
                  )}
                </Melding>
              )}
            </div>

            {isStof && !opAanvraag && (
              <p className="mt-4 text-[max(15px,var(--klein))]">
                Voor gordijnen op maat komen wij gratis opmeten {STREEK}.
              </p>
            )}
            {type === "Fotobehang" && !opAanvraag && <p className="mt-4 text-[max(15px,var(--klein))]">Dit fotobehang heeft een vaste maat. Meet eerst de breedte en de hoogte van uw muur.</p>}

            {oudeRegel && oudeVariant && !nietOnline && (
              <p className={`mt-4 text-[max(15px,var(--klein))] ${naRekenhulp}`}>
                Nu in uw winkelmand: {[keuzeInWoorden(product, oudeVariant), oudeVariant.rolCm && vloer ? `rolbreedte ${maatTekst(oudeVariant.rolCm)}` : "", hoeveelheid(oudeRegel.quantity, unit)].filter(Boolean).join(", ")}. Wat u hier kiest, komt in de plaats.
              </p>
            )}

            <div ref={buyRef} tabIndex={-1} role="group" aria-label="Uw bestelling" className={`mt-4 grid scroll-mt-40 gap-2.5 ${naRekenhulp} ${rest.some((o) => o.name !== breedte?.name && o.values.length > 4) ? "max-md:mt-1" : ""}`}>
              {/* Onder 430 px de teller boven de knop; daarboven ernaast, tenzij het bedrag er niet op één regel bij kan. */}
              <div className="flex flex-wrap items-center gap-2.5 max-[430px]:flex-col max-[430px]:items-start">
                {(toestand === "koop" || toestand === "hoeveelheid") && unit !== "stuk" && (
                  <QuantityInput
                    unit={unit}
                    rule={product.quantity}
                    value={aantal}
                    onChange={(q) => {
                      // Het veld verlaten zonder iets te veranderen, is nog geen keuze.
                      if (q === aantal) return;
                      setQty(q);
                      setQtyZelf(true);
                      setError("");
                      setAfgerond(null);
                    }}
                    onAfgerond={(ingevuld, wordt) => setAfgerond(ingevuld === wordt ? null : { ingevuld, wordt })}
                  />
                )}
                {hoofdknop(false)}
              </div>
              {((toestand === "naad" && netNiet) || toestand === "smal") && (
                <button
                  type="button"
                  onClick={() => {
                    setToch(true);
                    setQty(product.quantity.min);
                    setQtyZelf(false);
                    setAfgerond(null);
                    // De kamer past enkel zonder snijmarge: dan is het de breedste rol, zoals op de knop staat.
                    const breedste = toestand === "naad" ? perBreedte.find((v) => v.rolCm === breedsteRol) : undefined;
                    if (breedste) {
                      setVariantId(breedste.id);
                      setBreedteOpen(false);
                      setBreedteZelf(true);
                      schrijfAdres(breedste.id, false, false);
                    }
                    naarBestellen();
                  }}
                  className="btn btn-outline"
                >
                  Toch de rol van {maatTekst((toestand === "smal" ? gekozenBreedte : breedsteRol) ?? 0)} bestellen
                </button>
              )}
              {toestand === "stof" && (
                <button
                  type="button"
                  onClick={() => {
                    setLosseStof(true);
                    naarBestellen();
                  }}
                  className="btn btn-outline"
                >
                  Enkel de stof bestellen
                </button>
              )}
              {toestand === "koop" && isStof && (
                <Link href={opmetingHref} className="btn btn-outline whitespace-normal">
                  Opmeting aanvragen
                </Link>
              )}
            </div>
            {toestand === "uitverkocht" && <p className={`mt-2 ${naRekenhulp} text-[max(15px,var(--klein))]`}>Vraag ons of dit nog te krijgen is: {bel}.</p>}
            {error && (
              <p role="alert" className={`mt-2 text-[max(15px,var(--klein))] font-medium text-brand-dark ${naRekenhulp}`}>
                <MetTelefoon tekst={error} />
              </p>
            )}

            {!breed && vloerRekenhulp}

            <div className={naRekenhulp}>
              {/* Hoogstens drie korte regels. Al de rest staat achter het uitklapje eronder. */}
              <ul role="list" className="mt-4 space-y-1.5 text-[max(15px,var(--klein))] empty:hidden">
                {!nietOnline && toestand !== "uitverkocht" && (
                  <li>
                    <b className="font-semibold">{lever.vet}</b>
                    {lever.rest}
                  </li>
                )}
                {!nietOnline && <li>{gesneden ? "Voor u gesneden, dus geen wettelijke bedenktijd. Onbeschadigd en nog verkoopbaar mag het binnen 14 dagen terug." : "14 dagen bedenktijd na ontvangst."}</li>}
                <li>
                  {ookOpMaat ? (
                    <>
                      <Link href={routes.service("tapijt-op-maat")} className={link}>
                        Tapijt op maat
                      </Link>
                      , laten leggen of een vraag?
                    </>
                  ) : type === "Vasttapijt" ? (
                    "Laten leggen of een vraag?"
                  ) : (
                    "Vraag?"
                  )}{" "}
                  Bel {bel}
                  {gratisOpmeten && (
                    <>
                      {" "}
                      of{" "}
                      <Link href={opmetingHref} className={link}>
                        laat gratis opmeten
                      </Link>
                    </>
                  )}
                  .
                </li>
              </ul>
              {!nietOnline && (
                <details className="group mt-1 text-[max(15px,var(--klein))]">
                  <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-medium underline underline-offset-2 [&::-webkit-details-marker]:hidden">
                    Levering, afhalen en terugsturen
                    <Icon name="chevronDown" size={18} className="shrink-0 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="space-y-2 pb-1 text-ink-80">
                    <p>{LEVERTIJD}</p>
                    <p>
                      <MetTelefoon tekst={AFHALEN} />{" "}
                      <Link href={routes.info("levering")} className={link}>
                        Alles over levering en afhalen
                      </Link>
                    </p>
                    {type === "Vinylvloer" && <p>Wilt u het laten leggen, vraag dan eerst of dat kan.</p>}
                    {type === "Vasttapijt" && <p>Wilt u het laten leggen door vakmannen, bestel het dan nog niet. Vraag eerst een opmeting.</p>}
                    {gesneden ? (
                      <p>
                        Wij snijden dit stuk voor u van de rol. Kijk uw maten dus nog eens na. {TERUG_OP_MAAT}
                      </p>
                    ) : (
                      <p>
                        {BEDENKTIJD} Brengt u {behang ? "de rollen" : isVloerkleed ? "het vloerkleed" : type === "Fotobehang" ? "het fotobehang" : "het product"} niet zelf terug naar de winkel, dan betaalt u de verzending.
                        {behang && " Snij een rol pas aan als u zeker bent."}
                      </p>
                    )}
                    <p>
                      <Link href={routes.info("retourneren")} className={link}>
                        Zo stuurt u iets terug
                      </Link>
                    </p>
                  </div>
                </details>
              )}
              {isVloerkleed && (
                <p className="mt-1 flex flex-wrap gap-x-5 text-[max(15px,var(--klein))]">
                  <Link href={routes.article("tapijtmaat-bepalen")} className={`inline-flex min-h-11 items-center ${link}`}>
                    Welke maat hebt u nodig?
                  </Link>
                  <Link href={routes.service("tapijt-op-maat")} className={`inline-flex min-h-11 items-center ${link}`}>
                    Tapijt op maat
                  </Link>
                </p>
              )}
            </div>
          </div>
        </aside>

        <div className="min-w-0 [grid-area:info]">{info}</div>
      </div>

      <Koopbalk zichtbaar={stickyVisible} prijs={balkPrijs} keuze={balkKeuze} isTotaal={toestand === "koop"} melding={error || undefined}>
        {hoofdknop(true)}
      </Koopbalk>

      <AlleLade
        product={product}
        optie={lade}
        gekozen={lade ? variant.options[lade.name] : undefined}
        aanbod={(w) => (lade ? aanbod(lade)(w) : { past: false })}
        onKies={(w) => lade && choose(lade, w, true)}
        onClose={() => setLade(null)}
      />
    </>
  );
}

/** Wat de klant bij zijn aanvraag het best meegeeft, per soort. */
function aanvraagZin(type: string | undefined, meerMaten: boolean): string {
  if (type === "Gordijnstof" || type === "Vasttapijt" || type === "Tapijttegel") return "Kent u de maten, vul ze dan in bij uw aanvraag.";
  if (type === "Fotobehang op maat") return "Zet in uw bericht hoe breed en hoe hoog uw muur is, als u dat weet.";
  if (type === "Vloerkleed" && meerMaten) return "Kies uw maat voor u een offerte aanvraagt.";
  if (type === "Passement") return "Zet in uw bericht hoeveel meter u nodig hebt, als u dat weet.";
  return "";
}

/** Een eigenschap die vastligt: geen keuze, dus geen knop. */
function Feit({ naam, waarde }: { naam: string; waarde?: string }) {
  return waarde ? (
    <p className="text-base">
      <b className="font-semibold">{naam}:</b> {waarde}
    </p>
  ) : null;
}

function Melding({ children }: { children: ReactNode }) {
  return <p className="mt-4 rounded-[var(--radius-tile)] bg-sand px-5 py-3.5 text-[max(15px,var(--klein))]">{children}</p>;
}
