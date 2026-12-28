import Link from "next/link";
import { routes } from "@/lib/routes";
import { SITE } from "@/lib/site/config";
import type { Maatwerk } from "@/lib/site/maatwerk";
import { STREEK } from "@/lib/site/teksten";
import type { ImageRef } from "@/lib/catalog/types";
import { BEELD } from "@/data/beelden";
import { ImageSlot } from "@/components/ui/image-slot";

type Band = { title: string; text: string; cta: { label: string; href: string }; image?: ImageRef };

const OPMETING = { label: "Opmeting aanvragen", href: routes.measurement() };

/**
 * Inhoud per afdeling (lib/site/maatwerk.ts): één vraag, één zin en één knop. Enkel waar Brunic die
 * dienst echt levert, spreekt de band van opmeten, leggen of maatwerk: bij behang geen plaatsing, bij
 * gemengde lijsten enkel de winkel.
 */
const BANDEN: Record<Maatwerk, Band> = {
  vloer: { title: "Uw vloer laten opmeten?", text: `Wij komen gratis opmeten ${STREEK}. Vasttapijt kunt u ook laten leggen.`, cta: OPMETING, image: BEELD.dienstVloeren },
  stoffen: { title: "Gordijnen op maat?", text: `Wij komen gratis opmeten ${STREEK}. Waar mogelijk brengen wij stalen mee.`, cta: OPMETING, image: BEELD.maatwerk },
  behang: { title: "Uw muur laten opmeten?", text: `Wij komen gratis opmeten ${STREEK} en rekenen uit hoeveel behang u nodig hebt.`, cta: OPMETING, image: BEELD.catBehang },
  tapijten: { title: "Een andere maat nodig?", text: "Onze vloerkleden hebben vaste maten. Voor een andere maat vraagt u een tapijt op maat aan.", cta: { label: "Bekijk tapijt op maat", href: routes.service("tapijt-op-maat") }, image: BEELD.dienstTapijtOpMaat },
  winkel: {
    title: "Liever eerst zien en voelen?",
    text: `In onze winkel in ${SITE.address.city} bladert u door de stalenboeken.`,
    cta: { label: "Route en openingsuren", href: routes.store() },
  },
};

/** Zandkleurige band tussen de producten: de dienst die bij deze afdeling past. */
export function PromoBanner({ soort = "winkel" }: { soort?: Maatwerk }) {
  const band = BANDEN[soort];
  return (
    <div className={`my-3 overflow-hidden rounded-[var(--radius-tile)] bg-sand ${band.image ? "grid md:grid-cols-2" : ""}`}>
      {band.image && <ImageSlot src={band.image.src} alt="" sizes="(min-width: 768px) 50vw, 100vw" className="aspect-[2/1] w-full md:order-last md:aspect-auto md:min-h-[260px]" />}
      <div className="flex flex-col items-start justify-center p-5 sm:p-8 lg:p-10">
        <p className="titel-sectie">{band.title}</p>
        <p className="mt-2 max-w-[52ch]">{band.text}</p>
        <Link href={band.cta.href} className="btn btn-outline mt-5">
          {band.cta.label}
        </Link>
      </div>
    </div>
  );
}
