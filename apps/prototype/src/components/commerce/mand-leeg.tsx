import Link from "next/link";
import type { Ref } from "react";
import { routes } from "@/lib/routes";
import { STREEK } from "@/lib/site/teksten";
import { LegeLijst } from "./lege-lijst";

/** De lege mand, in het zijpaneel (kop onder de titel van het paneel: h3) en op de winkelmandpagina. */
export function MandLeeg({
  kop,
  kopRef,
  onKlik,
  className,
}: {
  kop?: "h2" | "h3";
  kopRef?: Ref<HTMLHeadingElement>;
  /** Sluit het zijpaneel bij een klik op een link. */
  onKlik?: () => void;
  className?: string;
}) {
  return (
    <LegeLijst
      titel="Uw winkelmand is nog leeg"
      kop={kop}
      kopRef={kopRef}
      className={className}
      tekst={`Vinyl bestelt u online, net als het meeste behang en de meeste vasttapijten en vloerkleden. Voor gordijnen op maat komen wij gratis opmeten ${STREEK}.`}
    >
      <Link href={routes.catalog()} onClick={onKlik} className="btn btn-primary">
        Bekijk het aanbod
      </Link>
      <Link href={routes.measurement()} onClick={onKlik} className="btn btn-outline">
        Opmeting aanvragen
      </Link>
    </LegeLijst>
  );
}
