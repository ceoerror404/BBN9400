import { bedragInZin, GRATIS_VERZENDING_LAND, nogVoorGratisVerzending } from "@/lib/site/verzending";

/**
 * Hoeveel de klant nog moet besteden voor gratis verzending, of dat ze al gratis is. Dezelfde
 * melding in het winkelmandpaneel (cart-drawer.tsx) en op de winkelmandpagina (cart-view.tsx).
 * Enkel als België het land van levering is; voor een ander land belooft de site niets.
 */
export function GratisVerzending({ land, bestelwaarde, vanaf, className = "" }: { land: string; bestelwaarde: number; vanaf: number; className?: string }) {
  if (land !== GRATIS_VERZENDING_LAND) return null;
  const nog = nogVoorGratisVerzending(bestelwaarde, vanaf);
  return (
    <p role="status" className={`rounded-[var(--radius-field)] bg-mist px-3 py-2 text-center text-[13px] text-balance tabular-nums ${className}`}>
      {nog > 0 ? (
        <>
          Nog <strong className="font-semibold">{bedragInZin(nog)}</strong> voor gratis verzending in België!
        </>
      ) : (
        <span className="font-medium">
          Je geniet van gratis verzending! <span aria-hidden="true">🎉</span>
        </span>
      )}
    </p>
  );
}
