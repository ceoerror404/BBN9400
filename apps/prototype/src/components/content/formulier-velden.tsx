"use client";

import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, type ComponentProps, type ReactNode } from "react";
import { LOKVELD, MAX_FOTOS, MAX_FOTO_BYTES } from "@/lib/leads/regels";
import { SITE } from "@/lib/site/config";
import { Icon } from "@/components/ui/icon";

/** Rand van een veld met een fout: dik en rood, naast de tekst eronder (nooit enkel kleur). */
export const FOUTRAND = "aria-[invalid=true]:border-2 aria-[invalid=true]:border-brand-dark";

/** Pas na het laden van de scripts kan een formulier versturen; tot dan staat de knop uit. */
export const useGeladen = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

/**
 * Onzichtbaar voor mensen, bots vullen het in. De data-attributen houden wachtwoordbeheerders weg:
 * vullen die het toch in, dan wordt de aanvraag niet bewaard (lib/leads/actions.ts).
 */
export function Lokveld() {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
      <label>
        Laat dit leeg <input type="text" name={LOKVELD} tabIndex={-1} autoComplete="off" data-1p-ignore data-bwignore data-lpignore="true" data-form-type="other" />
      </label>
    </div>
  );
}

/** Bovenaan elk formulier, vóór het eerste sterretje. */
export const Verplicht = () => <p className="text-klein text-ink-60">* verplicht</p>;

/**
 * Naar een veld met een fout: focus, en het hele blok in beeld, dus ook het label erboven. De browser
 * zelf legt enkel het veld onder de kleverige header, en dan blijft het label erachter.
 */
export function naarVeld(veld: HTMLElement) {
  veld.focus({ preventScroll: true });
  (veld.closest<HTMLElement>("[data-veld]") ?? veld).scrollIntoView({ block: "nearest" });
}
/** Op het blok rond een veld, samen met data-veld. */
export const BLOK = "scroll-mb-4 scroll-mt-[calc(var(--header-h)+12px)]";

/** Foutmelding onder een veld. */
export function Veldfout({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1.5 flex items-start gap-1.5 text-base font-medium text-brand-dark">
      <Icon name="info" size={18} className="mt-px shrink-0" />
      {children}
    </p>
  );
}

type VeldProps = {
  id: string;
  naam: string;
  label: string;
  fout?: string;
  verplicht?: boolean;
  /** Blijvende uitleg onder het label. */
  hulp?: string;
  className?: string;
};

/** Label, uitleg, veld en fout. `regels` maakt er een tekstvak van. */
export function Veld({
  id,
  naam,
  label,
  fout,
  verplicht = false,
  hulp,
  className = "",
  regels,
  ...rest
}: VeldProps & { regels?: number } & Omit<ComponentProps<"input"> & ComponentProps<"textarea">, "id" | "name" | "required" | "className" | "ref">) {
  const veld = {
    ...rest,
    id,
    name: naam,
    required: verplicht,
    "aria-invalid": fout ? true : undefined,
    "aria-describedby": [hulp && `${id}-hulp`, fout && `${id}-fout`].filter(Boolean).join(" ") || undefined,
  };
  return (
    <div data-veld className={`${BLOK} ${className}`}>
      <label htmlFor={id} className="mb-1.5 block text-base font-medium">
        {label}
        {verplicht && <span aria-hidden="true"> *</span>}
      </label>
      {hulp && (
        <p id={`${id}-hulp`} className="-mt-1 mb-1.5 text-base text-ink-60">
          {hulp}
        </p>
      )}
      {regels ? <textarea {...veld} rows={regels} className={`field ${FOUTRAND}`} /> : <input {...veld} className={`field ${FOUTRAND}`} />}
      <Veldfout id={`${id}-fout`}>{fout}</Veldfout>
    </div>
  );
}

/** Keuzes als chips: echte keuzerondjes of vinkvakjes, dus ook met pijltjes, Tab en spatie te bedienen. */
export function ChipKeuze<T extends string>({
  id,
  naam,
  vraag,
  hulp,
  keuzes,
  gekozen,
  meer = false,
  verplicht = false,
  fout,
  onKies,
}: {
  id: string;
  naam: string;
  vraag: string;
  hulp?: string;
  keuzes: readonly { waarde: T; label: string }[];
  gekozen: readonly T[];
  /** Meer dan één antwoord mag. */
  meer?: boolean;
  verplicht?: boolean;
  fout?: string;
  onKies: (waarde: T, aan: boolean) => void;
}) {
  return (
    <fieldset data-veld className={BLOK} aria-describedby={[hulp && `${id}-hulp`, fout && `${id}-fout`].filter(Boolean).join(" ") || undefined}>
      <legend className="mb-2 text-base font-medium">
        {vraag}
        {verplicht && <span aria-hidden="true"> *</span>}
        {hulp && (
          <span id={`${id}-hulp`} className="ml-2 text-base font-normal text-ink-60">
            {hulp}
          </span>
        )}
      </legend>
      <div className="flex flex-wrap gap-2">
        {keuzes.map((k) => (
          <label
            key={k.waarde}
            className={`chip relative cursor-pointer has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink forced-colors:has-[:checked]:border-4 ${fout ? "border-brand-dark" : ""}`}
          >
            <input
              type={meer ? "checkbox" : "radio"}
              name={naam}
              value={k.waarde}
              checked={gekozen.includes(k.waarde)}
              onChange={(e) => onKies(k.waarde, e.target.checked)}
              aria-invalid={fout ? true : undefined}
              aria-describedby={fout ? `${id}-fout` : undefined}
              className="sr-only"
            />
            {k.label}
          </label>
        ))}
      </div>
      <Veldfout id={`${id}-fout`}>{fout}</Veldfout>
    </fieldset>
  );
}

/** Vinkje met tekst ernaast (akkoord, nieuwsbrief). */
export function Vinkje({ id, naam, verplicht = false, fout, children }: { id: string; naam: string; verplicht?: boolean; fout?: string; children: ReactNode }) {
  return (
    <div data-veld className={BLOK}>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-base">
        <input
          type="checkbox"
          name={naam}
          required={verplicht}
          aria-invalid={fout ? true : undefined}
          aria-describedby={fout ? `${id}-fout` : undefined}
          className={`mt-px size-5 shrink-0 accent-[var(--color-ink)] ${fout ? "outline-2 outline-offset-2 outline-brand-dark" : ""}`}
        />
        <span>
          {children}
          {verplicht && <span aria-hidden="true"> *</span>}
        </span>
      </label>
      <Veldfout id={`${id}-fout`}>{fout}</Veldfout>
    </div>
  );
}

/* ---------------- foto's ---------------- */

export type Foto = { bestand: File; url: string };

/** Verkleint in de browser (JPEG), zodat de verzending onder de limiet van de server blijft. */
async function verklein(file: File, zijde: number): Promise<File> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const schaal = Math.min(1, zijde / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * schaal);
    canvas.height = Math.round(bmp.height * schaal);
    canvas.getContext("2d")?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.82));
    return blob ? new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg" }) : file;
  } catch {
    return file; // formaat dat de browser niet kan lezen (bv. HEIC in Chrome): origineel meesturen
  }
}

/** De foto's klaar om te versturen, of een fout als ze samen te groot blijven. */
export async function fotosVoorVerzending(fotos: Foto[]): Promise<{ bestanden: File[] } | { fout: string }> {
  for (const zijde of [1600, 1000]) {
    const bestanden = await Promise.all(fotos.map((f) => verklein(f.bestand, zijde)));
    if (bestanden.reduce((som, b) => som + b.size, 0) <= MAX_FOTO_BYTES) return { bestanden };
  }
  return { fout: "Deze foto’s zijn samen te groot om te versturen. Verwijder er een of kies een kleinere foto." };
}

/** Foto's kiezen, bekijken en weer verwijderen. De keuze zit in de state van het formulier en overleeft dus elke fout. */
export function FotoVeld({ id, label, fotos, fout, onWijzig }: { id: string; label: string; fotos: Foto[]; fout?: string; onWijzig: (fotos: Foto[]) => void }) {
  const [melding, setMelding] = useState("");
  const invoer = useRef<HTMLInputElement>(null);
  const vol = fotos.length >= MAX_FOTOS;

  const voegToe = (lijst: FileList | null) => {
    const alle = Array.from(lijst ?? []);
    const beelden = alle.filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    const nieuw = beelden.slice(0, MAX_FOTOS - fotos.length);
    setMelding(
      beelden.length > nieuw.length
        ? `U kunt hoogstens ${MAX_FOTOS} foto’s meesturen. ${nieuw.length === 0 ? "Er kwam geen foto bij." : `Enkel de eerste ${nieuw.length === 1 ? "foto kwam" : `${nieuw.length} foto’s kwamen`} erbij.`}`
        : beelden.length < alle.length
          ? `Enkel foto’s kunnen mee. Een ander bestand mailt u naar ${SITE.email}.`
          : "",
    );
    if (nieuw.length) onWijzig([...fotos, ...nieuw.map((bestand) => ({ bestand, url: URL.createObjectURL(bestand) }))]);
  };

  // Foto's gekozen vóór de scripts er waren (trage verbinding) zitten al in het veld: die horen erbij.
  const neemOver = useEffectEvent(() => {
    if (!invoer.current?.files?.length) return;
    voegToe(invoer.current.files);
    invoer.current.value = "";
  });
  useEffect(() => neemOver(), []);

  const verwijder = (f: Foto) => {
    URL.revokeObjectURL(f.url);
    setMelding(`${f.bestand.name} is verwijderd.`);
    onWijzig(fotos.filter((x) => x !== f));
    invoer.current?.focus();
  };

  return (
    <div data-veld className={`relative ${BLOK}`}>
      <p id={`${id}-label`} className="mb-1.5 text-base font-medium">
        {label}
      </p>
      <input
        ref={invoer}
        id={id}
        type="file"
        multiple
        accept="image/*"
        aria-labelledby={`${id}-label ${id}-knop`}
        aria-invalid={fout ? true : undefined}
        aria-describedby={fout ? `${id}-fout` : undefined}
        className="peer sr-only"
        onChange={(e) => {
          voegToe(e.target.files);
          e.target.value = ""; // dezelfde foto opnieuw kiezen moet kunnen
        }}
      />
      <label
        htmlFor={id}
        id={`${id}-knop`}
        className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-[var(--radius-field)] border border-dashed px-3.5 py-2.5 text-base text-ink-80 hover:border-ink peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink ${fout ? "border-brand-dark" : "border-line-strong"} ${vol ? "hidden" : ""}`}
      >
        <Icon name="plus" size={18} className="shrink-0" /> {fotos.length ? "Nog een foto toevoegen" : "Foto toevoegen, niet verplicht"}
      </label>
      {fotos.length > 0 && (
        <ul role="list" className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {fotos.map((f) => (
            <li key={f.url} className="flex min-w-0 items-center gap-3 rounded-[var(--radius-field)] bg-mist p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element -- voorbeeld van een lokaal bestand */}
              <img src={f.url} alt="" className="size-11 shrink-0 rounded-lg bg-sand object-cover" />
              <span className="min-w-0 flex-1 truncate text-base">{f.bestand.name}</span>
              <button type="button" onClick={() => verwijder(f)} aria-label={`${f.bestand.name} verwijderen`} className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-white">
                <Icon name="close" size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="text-base text-ink-80 [&:not(:empty)]:mt-1.5">
        {melding}
      </p>
      <Veldfout id={`${id}-fout`}>{fout}</Veldfout>
    </div>
  );
}
