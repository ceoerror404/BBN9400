import { SITE } from "@/lib/site/config";

/** De mand of de verlanglijst kon niet opgehaald worden. Zeggen dat ze leeg is, zou niet kloppen: de producten zijn er nog. */
export function LaadFout({ wat, onOpnieuw, className = "" }: { wat: "winkelmand" | "verlanglijst"; onOpnieuw: () => void; className?: string }) {
  return (
    <div className={className}>
      <p role="alert" className="max-w-[60ch] text-base">
        Uw {wat} kon niet worden geladen. Probeer het opnieuw, of bel ons: {SITE.phone.display}.
      </p>
      <button type="button" onClick={onOpnieuw} className="btn btn-outline mt-4">
        Opnieuw proberen
      </button>
    </div>
  );
}
