/**
 * Voor het vakje rond een ProductCard. Een kaart heeft vier delen (beeld, tekst, prijs, stalen); met deze
 * klasse zijn dat rijen van het raster eromheen, en staan de prijzen in één rij kaarten even hoog.
 * Het raster zelf heeft geen verticale tussenruimte (gap-y): die zit als padding onder elk vakje.
 * In een eigen bestand, zodat ook servercomponenten de klasse kunnen gebruiken.
 */
export const KAART_VAK = "row-span-4 grid grid-cols-1 grid-rows-subgrid";
