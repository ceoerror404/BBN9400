import Link from "next/link";
import { routes } from "@/lib/routes";
import type { MandRij } from "@/lib/store/use-mand";

/** Een regel die niet meer in de catalogus staat: het hele product, of enkel de gekozen uitvoering. Voor de mandpagina en het paneel. */
export function RegelWeg({ rij: { p }, onVerwijder, onKlik, className }: { rij: MandRij; onVerwijder: () => void; /** Sluit het zijpaneel bij een klik op de link. */ onKlik?: () => void; className: string }) {
  return (
    <li className={`flex items-center justify-between gap-4 ${className}`}>
      {p ? (
        <div className="min-w-0">
          <Link href={routes.product(p.card.slug)} onClick={onKlik} className="font-semibold hover:underline">
            {p.card.title}
          </Link>
          <p className="text-klein text-brand-dark">Deze uitvoering is niet meer beschikbaar. Kies een andere.</p>
        </div>
      ) : (
        <p className="text-ink-80">Dit product is niet meer beschikbaar.</p>
      )}
      <button type="button" onClick={onVerwijder} className="btn btn-outline btn-sm shrink-0">
        Verwijderen
        {p && <span className="sr-only">: {p.card.title}</span>}
      </button>
    </li>
  );
}
