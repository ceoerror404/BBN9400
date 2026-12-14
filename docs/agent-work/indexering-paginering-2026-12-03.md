# Taak: producten bereikbaar maken voor Google (paginering met links)

**Eigenaar:** Alexander (met Claude) · 03/12/2026

**Status:** gecommit en naar `master` gepusht op 14/12/2026, op vraag van Alexander. In de commit zitten enkel de bestanden van deze taak. De werkmap staat op de branch `cleanup/2026-11-28`, met daarin ook wijzigingen van anderen die niet bij deze taak horen (onder meer `icon.tsx`, `merken.ts`, `maatwerk.ts`, `shopify-cart.ts` en verwijderde bestanden). Die zijn niet aangeraakt en niet meegepusht.

## Aanleiding

Search Console voor `https://www.brunic.be/`, stand 30/11/2026: 801 pagina's geïndexeerd, 4.007 niet. De grootste groep is "Gevonden – momenteel niet geïndexeerd" (3.285): Google kent die adressen uit de sitemap, maar heeft ze nog niet opgehaald. De exports staan buiten de repo, in `Data\SEO\Indexering` (enkel aantallen per reden, geen adressen).

Technisch is er niets stuk: robots.txt, sitemap en een steekproef van 117 pagina's zijn in orde. Wel kreeg maar 25 % van de producten een link vanaf een lijstpagina (behang: 12 %). "Meer tonen" is een knop, en `?pagina=N` toonde alles tot en met pagina N en stond op `noindex`. De overige 75 % was voor Google enkel via de sitemap en via "ook leuk" op andere productpagina's te vinden. Dat is een zwak signaal voor een site die pas sinds 21/11/2026 indexeerbaar is.

## Wat er gebouwd is

Categorie- en merkpagina's hebben nu echte pagina's met gewone links. De werking staat in [`docs/filtersysteem.md`](../filtersysteem.md) › Paginering. Kort:

- `?pagina=N` toont de 48 producten van pagina N. Die pagina is indexeerbaar, met een canonical naar zichzelf en de titel "… – pagina N".
- `?tot=M` is de nieuwe parameter van "Meer tonen" (de lijst loopt tot en met pagina M). De knop werkt voor de klant zoals voorheen.
- Onder de knop staan de paginanummers: de rij rond de huidige pagina, en bij meer dan 7 pagina's een uitklapblok "Alle N pagina's". Alle nummers staan als `<a href>` in de server-HTML, ook in het dichte blok.
- Filter, sortering, `tot`, `weergave` of een slordig nummer in de URL: `noindex, follow` met een canonical naar de pagina waar het bij hoort.
- Een pagina voorbij het einde van de ongefilterde lijst geeft een 404.
- Vanaf pagina 2 toont de pagina enkel de lijst: geen landing, intro, merkbeeld of koopvragen. Het kruimelpad eindigt op "Pagina N".
- Zoeken, Nieuw binnen en Aanbiedingen krijgen geen paginanummers. Zoeken gebruikt enkel `?tot=`.
- De pagina's met `?pagina=` staan niet in de sitemap: Google vindt ze via de links.

## Gewijzigde bestanden (`apps/prototype`)

- `src/lib/catalog/filters.ts`: `ListState` met `page` en `lastPage`, `PAGE_SIZE`, `aantalPaginas`, `paginaNummers`, de parameter `tot`
- `src/lib/catalog/listing.ts`: de lijst als venster (pagina tot en met laatste pagina), `lijstIndex` (wat is indexeerbaar), `paginaPad`
- `src/lib/zoeken/zoeken.ts`: leest `tot` in plaats van `pagina`
- `src/components/catalog/product-listing.tsx`: de prop `paginering`, het onderdeel `Paginanummers`, de teksten "U bekijkt 97–144 van 445 producten" en "pagina 3 van 10"
- `src/app/(winkel)/catalogus/[...pad]/page.tsx` en `src/app/(winkel)/merken/[merk]/page.tsx`: titel, canonical en robots per pagina, 404 voorbij het einde, enkel de lijst vanaf pagina 2
- `scripts/test-filters/test-filters.mjs` en `scripts/test-zoeken.mjs`: aangepast aan `tot`, met nieuwe controles voor de paginering
- `docs/filtersysteem.md` en `docs/zoeken.md`: de werking

## Verificatie (03/12/2026, momentopname van 19/11/2026)

- `tsc --noEmit`: geen fouten. `eslint` op de gewijzigde bestanden: geen meldingen. `eslint .`: 0 fouten, 6 waarschuwingen in bestanden buiten deze taak.
- `pnpm test:filters`: 553 geslaagd, 0 mislukt.
- `next build` slaagt (zonder de prebuild-sync, zodat de momentopname gelijk bleef).
- Server-HTML van 20 adressen op de lokale productiebuild met `SITE_INDEXEREN=1`: status, titel, canonical, robots, aantal productlinks en paginalinks. Onder meer:
  - `/catalogus/behang`: 48 producten en links naar pagina 2 tot en met 57;
  - `?pagina=2`: 48 andere producten, `index, follow`, canonical naar zichzelf;
  - `?tot=2`, `?pagina=2&tot=3`, `?weergave=producten&pagina=2`, `?sorteer=prijs-op&pagina=2`, `?pagina=02` en `?pagina=1`: `noindex, follow` met de juiste canonical;
  - `?pagina=999` op een categorie en op een merk: 404.
- **Linkdekking**, gemeten met een crawl van de lokale build vanaf de 77 gewone pagina's uit de sitemap: zonder de paginalinks 1.019 van de 4.104 producten (24,8 %), met de paginalinks 4.104 van de 4.104 (100 %). Er komen 216 indexeerbare adressen met `?pagina=` bij.
- Browsertest in headless Chrome, 16 scenario's, alle geslaagd, geen consolefouten:
  - desktop 1366 px: "meer tonen" (positie blijft, focus op het eerste nieuwe product, geen stap in de geschiedenis), een paginanummer aanklikken (bovenaan de nieuwe pagina), het uitklapblok, de terugknop, "meer tonen" vanaf pagina 3, de laatste pagina, filteren en sorteren vanaf pagina 2 of 3 van een afdeling (de lijstweergave blijft, de lade blijft open), nummer "1" op een afdeling (naar `#alle-producten`), een merkpagina, de zoekpagina;
  - mobiel 390 px en 320 px: de rij staat op één regel, geen horizontale scroll, raakvlakken 36 px (32 px op 320 px).

## Verificatie vóór de push (14/12/2026, catalogus van die dag: 4.099 producten)

Gedraaid op een schone checkout van `master` met enkel de bestanden van deze taak erbij, dus zonder de andere wijzigingen uit de werkmap:

- `tsc --noEmit`: geen fouten. `eslint .`: 0 fouten, 6 waarschuwingen in bestanden buiten deze taak.
- `pnpm test:filters`: 547 geslaagd, 0 mislukt.
- `next build` slaagt, na de gewone prebuild-sync.
- Server-HTML van 18 adressen op die build met `SITE_INDEXEREN=1`: alles zoals verwacht. `/catalogus/behang` linkt naar pagina 2 tot en met 57; `?pagina=2` toont 48 andere producten, `index, follow`, canonical naar zichzelf; `?tot=2`, `?pagina=2&tot=3`, een sortering, `?weergave=producten&pagina=2`, `?pagina=02` en `?pagina=1` zijn `noindex, follow`; `?pagina=999` geeft 404 op een categorie en op een merk.
- Browsertest in headless Chrome op `/catalogus/tapijten` (1366 px): "meer tonen", paginanummer 3, de terugknop en sorteren vanaf pagina 2. Geen consolefouten.

## Niet getest

- Echte toestellen en schermlezers.
- Het effect in Search Console. Dat is pas weken na de deploy te zien.

## Open punten

1. **`pnpm test:zoeken` eindigt met 2 mislukte controles op 16.** Ze hangen af van de live gegevens in Shopify, niet van deze wijziging: de zoekcode doet met `tot` wat ze met `pagina` deed.
   - "smalle zoekopdracht": Shopify geeft voor "rampur" nu 1.000 of meer resultaten, waardoor de site geen totaal toont. De test verwacht een korte lijst. Niet uitgezocht waarom Shopify zo breed zoekt.
   - "sorteren op prijs (vloerkleed)": 71 producten van Associated Weavers hebben in Shopify een prijs en staan in de lokale momentopname van 19/11 nog "op aanvraag". Een verse sync lost dat vermoedelijk op; niet nagekeken.
2. **De rest van het voorstel is niet uitgevoerd en niet goedgekeurd.** Alexander gaf enkel akkoord voor de paginering.
   - Opruimen: `/winkelmand` en `/verlanglijst` staan in robots.txt én op `noindex` (Google kan de `noindex` dan niet lezen; vermoedelijk de 2 pagina's "Geïndexeerd, maar geblokkeerd door robots.txt"), de oude sitemapbestanden van de WooCommerce-site geven 404, en `brunic.vercel.app` staat open met een canonical naar www.
   - Productteksten: 81 % van de producten heeft minder dan 200 tekens eigen tekst.
   - In Search Console: de sitemap opnieuw indienen en de belangrijkste pagina's laten inspecteren.
3. De exports per reden (met adressen) en de crawlstatistieken uit Search Console ontbreken nog in `Data\SEO\Indexering`. Daarmee is na te gaan welke adressen in elke groep zitten.

## Volgende actie

Begin januari 2027 in Search Console kijken of "Gevonden – momenteel niet geïndexeerd" daalt. Wie na een latere deploy twijfelt of de paginering nog werkt: op productie `/catalogus/behang?pagina=2` openen en in de bron nakijken dat er `index, follow` staat en dat de canonical naar het adres zelf wijst.
