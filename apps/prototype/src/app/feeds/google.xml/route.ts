import { catalog } from "@/lib/catalog/repository";
import type { CategoryNode } from "@/lib/catalog/types";
import { FEED_KOP, FEED_VOET, feedItems, itemXml } from "@/lib/site/google-feed";

export const dynamic = "force-dynamic";

/** De feed in stukken: de kop, dan de items per 100 producten, dan de voet. Lege stukken worden overgeslagen. */
async function* feedStukken(): AsyncGenerator<string> {
  const producten = await catalog.getAllProducts();
  const paden = new Map<string, CategoryNode[]>();
  yield FEED_KOP;
  for (let i = 0; i < producten.length; i += 100) {
    const items: string[] = [];
    for (const p of producten.slice(i, i + 100)) {
      let pad = paden.get(p.primaryCategoryId);
      if (!pad) paden.set(p.primaryCategoryId, (pad = await catalog.getCategoryTrail(p.primaryCategoryId)));
      for (const item of feedItems(p, pad)) items.push(itemXml(item));
    }
    if (items.length) yield `${items.join("\n")}\n`;
  }
  yield FEED_VOET;
}

/**
 * Productfeed voor Google Merchant Center: https://www.brunic.be/feeds/google.xml
 * (Merchant Center › Gegevensbronnen › bestand via URL, dagelijks ophalen). Inhoud en keuzes:
 * lib/site/google-feed.ts.
 *
 * Gestreamd: de feed telt ±11.000 items en is ruim groter dan wat een Vercel-functie in één keer
 * mag antwoorden (4,5 MB); voor een gestreamd antwoord geldt die grens niet.
 */
export async function GET() {
  const stukken = feedStukken();
  const encoder = new TextEncoder();
  const stroom = new ReadableStream<Uint8Array>({
    // Elke pull levert een stuk of sluit af: een pull die niets doet, laat de stroom stilvallen.
    async pull(controller) {
      const { value, done } = await stukken.next();
      if (done) controller.close();
      else controller.enqueue(encoder.encode(value));
    },
    async cancel() {
      await stukken.return(undefined);
    },
  });

  return new Response(stroom, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      // De catalogus wijzigt enkel bij een nieuwe build; elke deploy begint met een lege cache.
      "Cache-Control": "public, max-age=0, s-maxage=3600",
      "X-Robots-Tag": "noindex",
    },
  });
}
