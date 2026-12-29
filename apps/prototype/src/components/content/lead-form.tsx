"use client";

import Link from "next/link";
import posthog from "posthog-js";
import { usePathname } from "next/navigation";
import { useEffect, useEffectEvent, useId, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import { verstuurAanvraag } from "@/lib/leads/actions";
import { MARKETING_CONSENT_TEKST, NIEUWSBRIEF_AAN, SERVICE_CONSENT_TEKST } from "@/lib/leads/consent";
import {
  controleer,
  isWaarvoor,
  KENMERKVELD,
  MAATGROEPEN,
  maatgroepen,
  maatVeld,
  matenInWoorden,
  startLabel,
  STARTKEUZES,
  WAARVOOR,
  waarvoorVanType,
  type StartSoort,
  type Velden,
  type WaarvoorId,
} from "@/lib/leads/regels";
import type { FormState, LeadSoort } from "@/lib/leads/types";
import { verstuurFormulier } from "@/lib/leads/versturen";
import { routes } from "@/lib/routes";
import { SITE } from "@/lib/site/config";
import { ZELFDE_DAG } from "@/lib/site/teksten";
import { AdresLezer, gekozenSoort, ProductChips, productNaam, useGekozenProducten, type GekozenProduct } from "./aanvraag-producten";
import { ChipKeuze, FotoVeld, fotosVoorVerzending, Lokveld, naarVeld, useGeladen, Veld, Verplicht, Vinkje, type Foto } from "./formulier-velden";

/**
 * De twee formulieren van de site. Allebei valideren ze in de browser én op de server met dezelfde
 * regels (lib/leads/regels.ts) en komt de aanvraag als klantfiche in Brunics Shopify terecht
 * (lib/leads/actions.ts).
 *
 * - `AanvraagForm`: opmeting, offerte of advies. Eerst het project, dan wie u bent. Een opmeting
 *   blijft een opmeting, ook als er producten meekomen uit de URL.
 * - `VraagForm`: het korte formulier op de winkelpagina.
 *
 * Bij een fout blijft alles staan: de velden houden hun waarde en de foto's zitten in de state.
 */

type Samenvatting = [label: string, waarde: string][];
type FotoVerlies = FormState["fotos"];
type Verstuurd = { regels: Samenvatting; fotos: FotoVerlies };

const KIJK_NA = "Er klopt nog iets niet. Kijk de aangeduide velden na.";

const tekst = (data: FormData, veld: string) => String(data.get(veld) ?? "").trim();

/** Nakijken, versturen, fouten bijhouden: gelijk voor beide formulieren. */
function useVersturen() {
  const pathname = usePathname();
  const geladen = useGeladen();
  const [geopend] = useState(() => performance.now());
  const kenmerk = useRef(""); // vast vanaf de eerste poging
  const [bezig, setBezig] = useState(false);
  const [fouten, setFouten] = useState<Record<string, string>>({});
  const [melding, setMelding] = useState("");
  const [poging, setPoging] = useState(0);
  const [verstuurd, setVerstuurd] = useState<Verstuurd | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const meldingRef = useRef<HTMLParagraphElement>(null);

  // Na een mislukte poging naar het eerste veld met een fout, in de volgorde van het scherm. Klopt elk
  // veld, dan naar de melding: de verzendknop stond even uit en verloor zo de focus.
  useEffect(() => {
    if (poging === 0) return;
    const veld = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ?? meldingRef.current;
    if (veld) naarVeld(veld);
  }, [poging]);

  const weiger = (nieuw: Record<string, string>, tekstje = KIJK_NA) => {
    setFouten(nieuw);
    setMelding(tekstje);
    setPoging((n) => n + 1);
  };

  async function verstuur(e: FormEvent<HTMLFormElement>, o: { velden: (data: FormData) => Velden; producten: GekozenProduct[]; fotos: Foto[]; samenvatting: (data: FormData, verlies: FotoVerlies) => Samenvatting }) {
    e.preventDefault();
    if (bezig) return;
    const data = new FormData(e.currentTarget);
    const velden = o.velden(data);
    const fout = controleer(velden);
    if (Object.keys(fout).length > 0) return weiger(fout);

    setFouten({});
    setMelding("");
    setBezig(true);
    try {
      const fotos = await fotosVoorVerzending(o.fotos);
      if ("fout" in fotos) return weiger({ fotos: fotos.fout });
      data.set("soort", velden.soort);
      data.set("_bron", pathname);
      data.set(KENMERKVELD, (kenmerk.current ||= Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(36)).join("")));
      for (const g of o.producten) data.append("product", g.waarde);
      for (const f of fotos.bestanden) data.append("fotos", f, f.name);
      const antwoord = await verstuurFormulier(verstuurAanvraag, data, geopend);
      if (antwoord.status === "ok") {
        posthog.capture("lead_form_submitted", {
          lead_type: velden.soort,
          page_path: pathname,
          product_count: o.producten.length,
          photo_count: fotos.bestanden.length,
          photos_lost: Boolean(antwoord.fotos),
          marketing_opt_in: data.get("marketing") === "on",
        });
      }
      if (antwoord.status === "ok") setVerstuurd({ regels: o.samenvatting(data, antwoord.fotos), fotos: antwoord.fotos });
      else weiger(antwoord.velden ?? {}, antwoord.message);
    } finally {
      setBezig(false);
    }
  }

  /** Een fout verdwijnt zodra de klant dat veld aanpast. */
  const wisFout = (veld: string) => setFouten((f) => (veld in f ? Object.fromEntries(Object.entries(f).filter(([k]) => k !== veld)) : f));

  return { formRef, meldingRef, geladen, bezig, fouten, melding, verstuurd, verstuur, wisFout };
}

/** "maar de foto’s niet", "maar de foto niet" of "maar 2 van de 3 foto’s niet". */
function fotosNietAangekomen({ verstuurd, aangekomen }: NonNullable<FotoVerlies>): string {
  if (aangekomen > 0) return `${verstuurd - aangekomen} van de ${verstuurd} foto’s niet`;
  return verstuurd === 1 ? "de foto niet" : "de foto’s niet";
}

/** `wat`: "aanvraag" of "vraag". */
function Bedankt({ wat, verstuurd: { regels, fotos } }: { wat: string; verstuurd: Verstuurd }) {
  const id = useId();
  const kop = useRef<HTMLHeadingElement>(null);
  useEffect(() => kop.current?.focus(), []);
  return (
    <section aria-labelledby={id} className="ph-no-capture rounded-[var(--radius-tile)] bg-mist p-5 md:p-7">
      <h2 ref={kop} id={id} tabIndex={-1} className="titel-klein outline-none">
        Uw {wat} is binnen
      </h2>
      <p role="status" className="mt-2 text-base">
        {ZELFDE_DAG}
      </p>
      {fotos && (
        <p role="alert" className="mt-4 rounded-[var(--radius-field)] bg-brand-tint p-4 text-base text-brand-dark">
          Uw {wat} is binnen, maar {fotosNietAangekomen(fotos)}. Mail ze naar{" "}
          <a href={`mailto:${SITE.email}`} className="font-medium underline underline-offset-2">
            {SITE.email}
          </a>
          .
        </p>
      )}
      <dl className="mt-5 grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-5 gap-y-2 text-base">
        {regels.map(([label, waarde], i) => (
          <div key={i} className="contents">
            <dt className="text-ink-60">{label}</dt>
            <dd className="whitespace-pre-line [overflow-wrap:anywhere]">{waarde}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-5 text-base">
        Iets vergeten? Bel{" "}
        <a href={SITE.phone.href} className="whitespace-nowrap font-medium underline underline-offset-2">
          {SITE.phone.display}
        </a>
        .
      </p>
    </section>
  );
}

/** Gelijk voor beide formulieren: valkuil voor bots, melding en verzendknop. */
function Onderkant({ knop, bezig, geladen, melding, meldingRef, children }: { knop: string; bezig: boolean; geladen: boolean; melding: string; meldingRef: RefObject<HTMLParagraphElement | null>; children?: ReactNode }) {
  return (
    <>
      <Lokveld />
      {children}
      <div role="alert">
        {melding && (
          <p ref={meldingRef} tabIndex={-1} className="scroll-mb-24 rounded-[var(--radius-tile)] bg-brand-tint px-5 py-4 text-base text-brand-dark">
            {melding}
          </p>
        )}
      </div>
      <button type="submit" className="btn btn-primary w-full" disabled={bezig || !geladen}>
        {bezig ? "Even geduld…" : knop}
      </button>
    </>
  );
}

function Akkoord({ id, fout }: { id: string; fout?: string }) {
  return (
    <Vinkje id={`${id}-consent`} naam="consent" verplicht fout={fout}>
      {SERVICE_CONSENT_TEKST}{" "}
      <Link href={routes.info("privacy")} className="underline underline-offset-2">
        Privacyverklaring
      </Link>
    </Vinkje>
  );
}

const productRegels = (producten: GekozenProduct[]): Samenvatting =>
  producten.length === 0
    ? []
    : producten.length === 1
      ? [[gekozenSoort(producten[0].product), [productNaam(producten[0]), producten[0].product?.card.brand].filter(Boolean).join(" · ")]]
      : [[`${producten.length} producten`, producten.map(productNaam).join("\n")]];

/** Wat aankwam, niet wat gekozen werd. */
const fotoRegel = (fotos: Foto[], verlies: FotoVerlies): Samenvatting => {
  const n = verlies ? verlies.aangekomen : fotos.length;
  return n > 0 ? [["Foto’s", `${n} meegestuurd`]] : [];
};

/* ---------------- opmeting, offerte, advies ---------------- */

const KNOP: Record<StartSoort, string> = { opmeting: "Opmeting aanvragen", offerte: "Offerte aanvragen", aanvraag: "Aanvraag versturen" };
const HULP_BERICHT: Record<StartSoort, string> = {
  opmeting: "Zeg om welke kamers het gaat en hoeveel ramen of muren het zijn. Niet verplicht.",
  offerte: "Gaat het om meer dan één raam, kamer of muur, zet dan hier het aantal en de maten. Niet verplicht.",
  aanvraag: "Niet verplicht.",
};
const isStart = (x: string | null): x is StartSoort => STARTKEUZES.some((s) => s.soort === x);

export function AanvraagForm({
  waarvoor: waarvoorVanPagina = [],
  start: startVanPagina = "opmeting",
}: {
  /** Wat al aangeduid staat, bv. op een dienstpagina. Een product of ?waarvoor= in de URL gaat voor. */
  waarvoor?: WaarvoorId[];
  start?: StartSoort;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const params = new URLSearchParams(query);
  const lijst = useGekozenProducten(query);
  const { producten } = lijst;
  const { formRef, meldingRef, ...f } = useVersturen();
  const [eigenWaarvoor, setEigenWaarvoor] = useState<WaarvoorId[] | null>(null);
  const [eigenStart, setEigenStart] = useState<StartSoort | null>(null);
  const [maten, setMaten] = useState<Record<string, string>>({});
  const [fotos, setFotos] = useState<Foto[]>([]);

  // Voorgevuld tot de klant zelf kiest: het product, dan de link, dan de pagina.
  const vanProduct = [...new Set(producten.flatMap((g) => (g.product ? [waarvoorVanType(g.product.card.type)] : [])))];
  const vanLink = (params.get("waarvoor") ?? "").split(",").filter(isWaarvoor);
  const waarvoor = eigenWaarvoor ?? (vanProduct.length ? vanProduct : vanLink.length ? vanLink : waarvoorVanPagina);
  const startLink = params.get("start");
  const start: StartSoort = eigenStart ?? (isStart(startLink) ? startLink : lijst.vanLijst ? "offerte" : startVanPagina);

  // Op een trage verbinding kan de klant al kiezen en invullen vóór de scripts er zijn. Deze velden volgen
  // de state, dus nemen we bij het starten over wat er in het formulier staat (foto's: zie FotoVeld).
  const neemOver = useEffectEvent(() => {
    if (!formRef.current) return;
    const data = new FormData(formRef.current);
    const gekozen = data.getAll("waarvoor").map(String).filter(isWaarvoor);
    if (gekozen.join() !== waarvoor.join()) setEigenWaarvoor(gekozen);
    const soort = tekst(data, "soort");
    if (isStart(soort) && soort !== start) setEigenStart(soort);
    const ingevuld = [...data].filter(([naam, waarde]) => naam.startsWith("maat-") && waarde);
    if (ingevuld.length) setMaten(Object.fromEntries(ingevuld.map(([naam, waarde]) => [naam, String(waarde)])));
  });
  useEffect(() => neemOver(), []);

  const opmeting = start === "opmeting";
  const groepen = opmeting ? [] : maatgroepen(waarvoor); // bij een opmeting meet Brunic zelf

  if (f.verstuurd) return <Bedankt wat="aanvraag" verstuurd={f.verstuurd} />;

  const velden = (data: FormData): Velden => ({
    soort: start,
    waarvoor,
    maten: Object.fromEntries(groepen.flatMap((g) => MAATGROEPEN[g].velden.map((_, i) => [maatVeld(g, i), (maten[maatVeld(g, i)] ?? "").trim()]))),
    postcode: tekst(data, "postcode"),
    voornaam: tekst(data, "voornaam"),
    naam: tekst(data, "naam"),
    telefoon: tekst(data, "telefoon"),
    email: tekst(data, "email"),
    bericht: tekst(data, "bericht"),
    akkoord: data.get("consent") === "on",
  });

  const samenvatting = (data: FormData, verlies: FotoVerlies): Samenvatting =>
    [
      ["Voor", WAARVOOR.filter((w) => waarvoor.includes(w.id)).map((w) => w.label).join(", ")],
      ["U koos", startLabel(start) ?? ""],
      ...productRegels(producten),
      ...matenInWoorden(opmeting ? [] : waarvoor, maten).map((m) => m.split(": ") as [string, string]),
      ...fotoRegel(fotos, verlies),
      ["Postcode", tekst(data, "postcode")],
      ["Naam", `${tekst(data, "voornaam")} ${tekst(data, "naam")}`],
      ["Telefoon", tekst(data, "telefoon")],
      ["E-mail", tekst(data, "email")],
      ["Bericht", tekst(data, "bericht")],
    ].filter(([, waarde]) => waarde) as Samenvatting;

  const veld = (naam: string) => ({ id: `${id}-${naam}`, naam, fout: f.fouten[naam], onInput: () => f.wisFout(naam) });

  return (
    <form ref={formRef as RefObject<HTMLFormElement>} aria-label={KNOP[start]} noValidate className="relative space-y-6" onSubmit={(e) => f.verstuur(e, { velden, producten, fotos, samenvatting })}>
      <AdresLezer onLees={setQuery} />
      <Verplicht />
      <ChipKeuze
        id={`${id}-waarvoor`}
        naam="waarvoor"
        vraag="Waarvoor?"
        hulp="Meer dan één mag."
        keuzes={WAARVOOR.map((w) => ({ waarde: w.id, label: w.label }))}
        gekozen={waarvoor}
        meer
        verplicht
        fout={f.fouten.waarvoor}
        onKies={(w, aan) => {
          setEigenWaarvoor(aan ? [...waarvoor, w] : waarvoor.filter((x) => x !== w));
          f.wisFout("waarvoor");
        }}
      />
      <div>
        <ChipKeuze
          id={`${id}-start`}
          naam="soort"
          vraag="Hoe wilt u beginnen?"
          keuzes={STARTKEUZES.map((s) => ({ waarde: s.soort, label: s.label }))}
          gekozen={[start]}
          onKies={(s) => {
            setEigenStart(s);
            // Telefoon en postcode zijn enkel bij een opmeting verplicht.
            f.wisFout("telefoon");
            f.wisFout("postcode");
          }}
        />
        {start === "aanvraag" && (
          <p className="mt-2.5 text-base text-ink-80">
            U kunt ook langskomen zonder dit formulier: {SITE.hoursZin}, {SITE.address.street} in {SITE.address.city}.
          </p>
        )}
      </div>

      <ProductChips
        {...lijst}
        onVerwijder={(g) => {
          setEigenWaarvoor(waarvoor); // wat aangeduid stond, blijft staan
          lijst.verwijder(g.sleutel);
        }}
      />

      {groepen.map((g) => (
        <div key={g} role="group" aria-label={`Maten ${MAATGROEPEN[g].naam.toLowerCase()}`} className="grid grid-cols-2 items-end gap-x-3 gap-y-5 md:gap-x-4">
          {MAATGROEPEN[g].velden.map(([naamMaat], i) => {
            const naam = maatVeld(g, i);
            return (
              <Veld
                key={naam}
                {...veld(naam)}
                label={naamMaat}
                className="self-start"
                inputMode="decimal"
                autoComplete="off"
                maxLength={12}
                placeholder="niet verplicht"
                value={maten[naam] ?? ""}
                onChange={(e) => setMaten((m) => ({ ...m, [naam]: e.target.value }))}
              />
            );
          })}
        </div>
      ))}

      <FotoVeld
        id={`${id}-fotos`}
        label="Foto’s van uw raam of kamer"
        fotos={fotos}
        fout={f.fouten.fotos}
        onWijzig={(nieuw) => {
          setFotos(nieuw);
          f.wisFout("fotos");
        }}
      />

      <Veld {...veld("postcode")} label="Postcode" verplicht={opmeting} autoComplete="postal-code" maxLength={8} />
      <div className="grid grid-cols-2 gap-x-3 md:gap-x-4">
        <Veld {...veld("voornaam")} label="Voornaam" verplicht autoComplete="given-name" maxLength={80} />
        <Veld {...veld("naam")} label="Naam" verplicht autoComplete="family-name" maxLength={80} />
      </div>
      <Veld {...veld("telefoon")} label="Telefoon of gsm" type="tel" verplicht={opmeting} autoComplete="tel" maxLength={40} />
      <Veld {...veld("email")} label="E-mail" type="email" verplicht autoComplete="email" maxLength={160} />
      <Veld {...veld("bericht")} label="Uw bericht" hulp={HULP_BERICHT[start]} regels={4} maxLength={3000} />

      <Onderkant knop={KNOP[start]} bezig={f.bezig} geladen={f.geladen} melding={f.melding} meldingRef={meldingRef}>
        <div onChange={(e) => (e.target as HTMLInputElement).name === "consent" && f.wisFout("consent")}>
          <Akkoord id={id} fout={f.fouten.consent} />
          {NIEUWSBRIEF_AAN && (
            <Vinkje id={`${id}-marketing`} naam="marketing">
              {MARKETING_CONSENT_TEKST}
            </Vinkje>
          )}
          <p className="mt-3 text-base">
            {opmeting && "De opmeting verplicht u tot niets. "}
            {ZELFDE_DAG}
          </p>
        </div>
      </Onderkant>
    </form>
  );
}

/* ---------------- winkelpagina ---------------- */

/** "Stel uw vraag". Komt de klant van een product zonder prijs, dan volstaat het om te versturen. */
export function VraagForm({ titelId }: { titelId: string }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const lijst = useGekozenProducten(query);
  const { producten } = lijst;
  const { formRef, meldingRef, ...f } = useVersturen();
  const [fotos, setFotos] = useState<Foto[]>([]);
  const prijsvraag = producten.some((g) => g.product?.pricing === "on-request" || g.product?.viaOfferte);
  const soort: LeadSoort = prijsvraag ? "offerte" : "contact";

  if (f.verstuurd) return <Bedankt wat={prijsvraag ? "aanvraag" : "vraag"} verstuurd={f.verstuurd} />;

  const velden = (data: FormData): Velden => ({
    soort,
    waarvoor: [],
    maten: {},
    postcode: "",
    voornaam: "",
    naam: "",
    telefoon: "",
    email: "",
    contact: tekst(data, "contact"),
    bericht: tekst(data, "bericht"),
    akkoord: data.get("consent") === "on",
  });
  const samenvatting = (data: FormData, verlies: FotoVerlies): Samenvatting =>
    [
      ...productRegels(producten),
      prijsvraag ? (tekst(data, "bericht") ? ["Uw bericht", tekst(data, "bericht")] : ["Uw aanvraag", "een offerte"]) : ["Uw vraag", tekst(data, "bericht")],
      ...fotoRegel(fotos, verlies),
      ["Wij antwoorden op", tekst(data, "contact")],
    ].filter(([, waarde]) => waarde) as Samenvatting;

  return (
    <section aria-labelledby={titelId}>
      <h2 id={titelId} className="titel-sectie">
        {prijsvraag ? "Vraag een offerte" : "Stel uw vraag"}
      </h2>
      <form ref={formRef as RefObject<HTMLFormElement>} aria-labelledby={titelId} noValidate className="relative mt-4 space-y-5" onSubmit={(e) => f.verstuur(e, { velden, producten, fotos, samenvatting })}>
        <AdresLezer onLees={setQuery} />
        <Verplicht />
        <ProductChips {...lijst} onVerwijder={(g) => lijst.verwijder(g.sleutel)} />
        <Veld
          id={`${id}-bericht`}
          naam="bericht"
          label={prijsvraag ? "Uw bericht (niet verplicht)" : "Uw vraag"}
          hulp={prijsvraag ? "Zet er de maten bij als u ze kent. Wilt u laten opmeten, schrijf dan ook in welke gemeente u woont." : undefined}
          verplicht={!prijsvraag}
          fout={f.fouten.bericht}
          onInput={() => f.wisFout("bericht")}
          regels={5}
          maxLength={3000}
        />
        <FotoVeld
          id={`${id}-fotos`}
          label="Foto’s"
          fotos={fotos}
          fout={f.fouten.fotos}
          onWijzig={(nieuw) => {
            setFotos(nieuw);
            f.wisFout("fotos");
          }}
        />
        <Veld id={`${id}-contact`} naam="contact" label="E-mail of telefoon" verplicht fout={f.fouten.contact} onInput={() => f.wisFout("contact")} autoComplete="email" autoCapitalize="none" maxLength={160} />
        <Onderkant knop={prijsvraag ? "Offerte aanvragen" : "Vraag versturen"} bezig={f.bezig} geladen={f.geladen} melding={f.melding} meldingRef={meldingRef}>
          <div onChange={() => f.wisFout("consent")}>
            <Akkoord id={id} fout={f.fouten.consent} />
            <p className="mt-2 text-base">{ZELFDE_DAG}</p>
          </div>
        </Onderkant>
      </form>
    </section>
  );
}
