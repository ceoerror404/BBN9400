import Link from "next/link";
import type { ImageRef } from "@/lib/catalog/types";
import { ImageSlot } from "@/components/ui/image-slot";

export type Ingang = { href: string; name: string; image?: ImageRef; actief?: boolean };

/**
 * Lage strook met de ingangen van een afdeling boven de productlijst. Op gsm enkel de namen, op één rij
 * die zijwaarts schuift; op desktop lage tegels met een kleine foto. Zo blijven de producten in het eerste scherm.
 */
export function SubcategoryStrip({ items, label }: { items: Ingang[]; label: string }) {
  if (items.length === 0) return null;
  return (
    <nav aria-label={label} className="-mx-4 mb-3.5 md:mx-0">
      {/* De verticale ruimte binnenin houdt de focusrand zichtbaar: een rij die schuift, snijdt af wat erbuiten valt. */}
      <ul role="list" className="no-scrollbar -my-1.5 flex gap-2 overflow-x-auto px-4 py-1.5 md:flex-wrap md:gap-2.5 md:overflow-visible md:px-0">
        {items.map((it, i) => (
          <li key={it.href} className="shrink-0">
            <Link
              href={it.href}
              aria-current={it.actief ? "true" : undefined}
              className={`flex min-h-[46px] items-center gap-3 rounded-[var(--radius-field)] border px-3.5 text-[max(15px,var(--klein))] font-semibold hover:border-ink lg:p-1.5 lg:pr-5 ${it.actief ? "border-ink bg-sand" : "border-line-strong bg-white"}`}
            >
              <ImageSlot src={it.image?.src} alt="" tone={i} sizes="60px" className="hidden! size-14 shrink-0 rounded-lg lg:block!" />
              {it.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
