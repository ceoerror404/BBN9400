import Link from "next/link";

/** Titel van een sectie, met rechts een optionele tekstlink. Is er naast de titel geen plaats, dan komt de link eronder. */
export function SectieKop({ id, titel, uitleg, link }: { id: string; titel: string; uitleg?: string; link?: { label: string; href: string } }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 lg:mb-5">
      <h2 id={id} className="titel-sectie">
        {titel}
      </h2>
      {link && (
        <Link href={link.href} className="inline-flex min-h-dicht items-center text-base font-semibold underline underline-offset-4 hover:no-underline">
          {link.label}
        </Link>
      )}
      {uitleg && <p className="mt-1 w-full text-base text-ink-80">{uitleg}</p>}
    </div>
  );
}
