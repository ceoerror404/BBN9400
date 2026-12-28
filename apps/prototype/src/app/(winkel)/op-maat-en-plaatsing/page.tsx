import type { Metadata } from "next";
import Link from "next/link";
import { SERVICES, WERKWIJZE } from "@/data/content";
import { BEELD } from "@/data/beelden";
import { aanvraagLink } from "@/lib/leads/links";
import { routes } from "@/lib/routes";
import { SITE } from "@/lib/site/config";
import { STREEK } from "@/lib/site/teksten";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { ImageSlot } from "@/components/ui/image-slot";
import { SectieKop } from "@/components/ui/sectie-kop";
import { OpmaatHero } from "@/components/content/opmaat-hero";

export const metadata: Metadata = {
  title: "Op maat, van opmeting tot plaatsing",
  description: `Gratis opmeting ${STREEK}, ook voor behang. Vakmannen plaatsen uw gordijnen, raamdecoratie of vasttapijt.`,
  alternates: { canonical: "/op-maat-en-plaatsing" },
};

/** De vier ingangen met foto; de andere diensten staan er als link onder. */
const INGANGEN: { slug: string; titel: string }[] = [
  { slug: "gordijnen-op-maat", titel: "Gordijnen op maat" },
  { slug: "raamdecoratie-op-maat", titel: "Raamdecoratie op maat" },
  { slug: "vasttapijt-en-vloeren", titel: "Vasttapijt laten leggen" },
  { slug: "behang-en-fotobehang", titel: "Behang en fotobehang" },
];

const BEGIN: { titel: string; tekst: string; href: string }[] = [
  { titel: "Opmeting bij u thuis", tekst: "U hebt nog geen maten.", href: routes.measurement() },
  { titel: "Offerte met eigen maten", tekst: "U kent uw maten al.", href: aanvraagLink({ start: "offerte" }) },
  { titel: "Advies in de winkel", tekst: `U wilt eerst stalen bekijken, aan de ${SITE.address.street} in ${SITE.address.city}.`, href: routes.store() },
];

export default function ServicesPage() {
  const ingangen = INGANGEN.flatMap((i) => {
    const dienst = SERVICES.find((s) => s.slug === i.slug);
    return dienst ? [{ ...i, image: dienst.image }] : [];
  });
  const andere = SERVICES.filter((s) => s.slug !== "opmeting-aan-huis" && !INGANGEN.some((i) => i.slug === s.slug));

  return (
    <div className="shell-inset">
      <Breadcrumbs items={[{ label: "Op maat & plaatsing" }]} />
      <OpmaatHero
        titel="Laten opmeten en plaatsen"
        tekst={`Wij komen gratis opmeten ${STREEK}, ook voor behang. Vakmannen plaatsen uw gordijnen, raamdecoratie of vasttapijt.`}
        image={BEELD.ingangGordijnen}
        bijschrift="Stof: Karst van Artelux"
      >
        <Link href={routes.measurement()} className="btn btn-primary max-sm:w-full">
          Opmeting aanvragen
        </Link>
      </OpmaatHero>

      <section aria-labelledby="diensten" className="sectie">
        <SectieKop id="diensten" titel="Waarmee kunnen wij helpen?" />
        <ul role="list" className="grid grid-cols-2 gap-x-3 gap-y-5 lg:grid-cols-4 lg:gap-x-4">
          {ingangen.map((s, i) => (
            <li key={s.slug}>
              <Link href={routes.service(s.slug)} className="group block">
                <ImageSlot src={s.image.src} alt="" tone={i} sizes="(min-width: 1024px) 25vw, 50vw" className="aspect-square w-full rounded-[var(--radius-field)]" />
                <h3 className="tegel-titel group-hover:underline group-hover:underline-offset-2">{s.titel}</h3>
              </Link>
            </li>
          ))}
        </ul>
        <ul role="list" className="mt-5 flex flex-wrap gap-x-6">
          {andere.map((s) => (
            <li key={s.slug}>
              <Link href={routes.service(s.slug)} className="flex min-h-11 items-center text-klein font-medium underline underline-offset-2">
                {s.title}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="beginnen" className="sectie">
        <SectieKop id="beginnen" titel="Hoe wilt u beginnen?" />
        <ul role="list" className="grid gap-3 md:grid-cols-3 lg:gap-4">
          {BEGIN.map((b) => (
            <li key={b.titel}>
              <Link href={b.href} className="block h-full rounded-[var(--radius-tile)] border border-line-strong p-5 hover:border-ink">
                <h3 className="text-base font-medium">{b.titel}</h3>
                <p className="mt-1 text-klein text-ink-80">{b.tekst}</p>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-klein">
          Liever bellen?{" "}
          <a href={SITE.phone.href} className="inline-flex min-h-11 items-center font-medium underline underline-offset-2">
            {SITE.phone.display}
          </a>
          , {SITE.hoursZin}.
        </p>
      </section>

      <section aria-labelledby="werkwijze" className="sectie">
        <SectieKop id="werkwijze" titel="Zo verloopt het" />
        <ol className="grid gap-3 md:grid-cols-3 lg:gap-4">
          {WERKWIJZE.map((st, i) => (
            <li key={st.title} className="rounded-[var(--radius-tile)] bg-mist p-5">
              <h3 className="text-base font-medium">
                {i + 1}. {st.title}
              </h3>
              <p className="mt-1 text-klein text-ink-80">{st.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
