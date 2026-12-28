/**
 * De rekenhulp op de productpagina (vinyl, vasttapijt, behang).
 *
 * De marges zijn een uitgangspunt van de site, geen snijregel van Brunic. Bevestigt Brunic een
 * andere marge, dan verandert enkel dit bestand (vraag in docs/vragen-aan-brunic.md).
 * `aan: false` haalt de rekenhulp overal weg; de zin over het stuk blijft dan staan.
 */
export const REKENHULP = {
  aan: true,
  /** Komt er per richting in totaal bij: 10 cm op de lengte en 10 cm op de breedte van de kamer. */
  vloerMargeCm: 10,
  /** Komt er per baan bij, boven en onder samen. */
  behangMargeCm: 10,
};
