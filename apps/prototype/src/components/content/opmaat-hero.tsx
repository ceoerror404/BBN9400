import type { ReactNode } from "react";
import type { ImageRef } from "@/lib/catalog/types";
import { ImageSlot } from "@/components/ui/image-slot";
import { PaginaTitel } from "@/components/ui/pagina-titel";

/** Opening van Op maat & plaatsing en van elke dienst: de paginatitel, en daaronder tekst op zand met de foto ernaast. Op gsm eerst de tekst en de knop. */
export function OpmaatHero({ titel, tekst, image, bijschrift, children }: { titel: string; tekst: string; image: ImageRef; bijschrift?: string; children: ReactNode }) {
  return (
    <div>
      <PaginaTitel>{titel}</PaginaTitel>
      <div className="mt-4 grid overflow-hidden rounded-[var(--radius-tile)] bg-sand lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex flex-col justify-center px-5 py-6 md:px-8 lg:px-12 lg:py-10">
          <p className="text-base leading-relaxed lg:text-lg lg:leading-relaxed">{tekst}</p>
          <div className="mt-6 flex flex-wrap gap-3">{children}</div>
        </div>
        <ImageSlot src={image.src} alt={image.alt} priority sizes="(min-width: 1024px) 58vw, 100vw" className="aspect-[16/9] w-full lg:aspect-auto lg:h-full lg:min-h-[360px]" />
      </div>
      {bijschrift && <p className="mt-2 text-klein text-ink-60 lg:text-right">{bijschrift}</p>}
    </div>
  );
}
