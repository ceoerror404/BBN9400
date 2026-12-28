/**
 * Test van de winkelmand: wat meetelt in het totaal (lib/store/mand-rekenen.ts), wat een ingetikt aantal
 * wordt (components/product/aantal.ts), en of een traag antwoord van /api/cart een nieuwere wijziging
 * met rust laat (lib/store/shopify-cart.ts, met een nagebootste Shopify).
 *
 *   node --no-warnings --import ./scripts/test-filters/register.mjs scripts/test-winkelmand.mjs
 */
import assert from "node:assert/strict";

const imp = (p) => import(new URL(`../src/${p}`, import.meta.url).href);
let geslaagd = 0;
const test = async (naam, doe) => {
  try {
    await doe();
    geslaagd++;
    console.log(`  ✓ ${naam}`);
  } catch (e) {
    console.error(`  ✗ ${naam}\n    ${e.message}`);
    process.exitCode = 1;
  }
};

/* ---------------- totaal ---------------- */

const { mandRij, mandBedragen, isGeblokkeerd } = await imp("lib/store/mand-rekenen.ts");
const { leverkostMand, LEVERTARIEVEN } = await imp("lib/site/verzending.ts");
const product = (id, prijs, extra = {}, variant = {}) => ({
  card: { id, slug: id, title: id, type: "Behang" },
  unit: "rol",
  quantity: { min: 1, step: 1, max: 60 },
  pricing: "fixed",
  leverklasse: "licht",
  variants: [{ id: `v${id}`, sku: "", label: "", availability: "beschikbaar", price: prijs === null ? null : { amount: { amount: prijs, currency: "EUR" }, unit: "rol" }, ...variant }],
  ...extra,
});
const rij = (p, quantity = 1, kosten = new Map()) => mandRij({ productId: p?.card.id ?? "weg", variantId: p?.variants[0].id ?? "vweg", quantity }, p, kosten);
const levering = (m) => leverkostMand(m.geldig.map((r) => ({ klasse: r.p.leverklasse })), m.bestelwaarde, LEVERTARIEVEN).bedrag;

await test("uitverkocht telt niet mee in het totaal en niet voor de gratis levering (CART-01)", () => {
  const m = mandBedragen([rij(product("a", 32.95)), rij(product("b", 115.9, {}, { availability: "uitverkocht" }))], 0);
  assert.equal(m.subtotaal, 32.95);
  assert.equal(levering(m), 14.95);
});
await test("op aanvraag geworden, met een prijs die nog meekomt: telt niet mee", () => {
  assert.equal(mandBedragen([rij(product("a", 32.95)), rij(product("b", 115.9, { pricing: "on-request" }))], 0).subtotaal, 32.95);
});
await test("zonder rolmaat: er is een prijs, maar het gaat via een offerte en telt niet mee", () => {
  const zonder = rij(product("b", 84.9, { viaOfferte: true }));
  assert.equal(isGeblokkeerd(zonder), true);
  assert.equal(mandBedragen([rij(product("a", 32.95)), zonder], 0).subtotaal, 32.95);
});
await test("verdwenen product blokkeert, een gewoon product niet (CART-06)", () => {
  assert.equal(isGeblokkeerd(rij(undefined)), true);
  assert.equal(isGeblokkeerd(rij(product("a", 10))), false);
  assert.equal(isGeblokkeerd(rij(product("a", null))), true);
});
await test("som op de cent, en Shopify's bedrag zodra de hoeveelheid bevestigd is", () => {
  assert.equal(mandBedragen([rij(product("a", 0.1), 3), rij(product("b", 0.2), 1)], 0).subtotaal, 0.5);
  const kosten = new Map([["va", { quantity: 2, totaal: 50, perEenheid: 25, vergelijk: 30 }]]);
  assert.deepEqual([mandBedragen([rij(product("a", 32.95), 2, kosten)], 0).subtotaal, mandBedragen([rij(product("a", 32.95), 2, kosten)], 0).besparing], [50, 10]);
  assert.equal(mandBedragen([rij(product("a", 32.95), 3, kosten)], 0).subtotaal, 98.85);
});

/* ---------------- aantal ---------------- */

const { leesAantal, clampQuantity } = await imp("components/product/aantal.ts");
await test("leeg, nul of onleesbaar telt niet als aantal (CART-04)", () => {
  for (const t of ["", "  ", "abc", "12 rollen", "0", "-4", "1,2,3"]) assert.equal(leesAantal(t), null, `"${t}"`);
});
await test("een getal telt: komma, punt en punt per duizend (NAM-05)", () => {
  assert.deepEqual(["12,3", "12.3", "7", "0,5"].map((t) => leesAantal(t)), [12.3, 12.3, 7, 0.5]);
  // Een duizendtal eindigt op 00; al de rest met een punt is een kommagetal.
  assert.deepEqual(["1.000", "1.500", "12.000", "1.000.000", "1.000,5"].map((t) => leesAantal(t)), [1000, 1500, 12000, 1000000, 1000.5]);
  assert.deepEqual(["14.125", "2.125", "1.250", "0.500", "15.12"].map((t) => leesAantal(t)), [14.125, 2.125, 1.25, 0.5, 15.12]);
  const m2 = { min: 1, step: 1, max: 500 };
  assert.deepEqual([12.3, 1000, 0.5].map((n) => clampQuantity(n, m2)), [13, 500, 1]);
});

/* ---------------- ophalen en wijzigen door elkaar ---------------- */

const winkel = { mand: null, getWacht: 0, getFout: false, postFout: false, posts: [], gets: 0 };
const wacht = (ms) => new Promise((r) => setTimeout(r, ms));
const eur = (n) => ({ amount: n.toFixed(2), currencyCode: "EUR" });
const alsCart = () =>
  winkel.mand && {
    id: "gid://shopify/Cart/nep",
    cost: { totalAmount: eur(0) },
    lines: { nodes: [...winkel.mand].map(([v, q]) => ({ id: `lijn-${v}`, quantity: q, cost: { totalAmount: eur(q), amountPerQuantity: eur(1) }, merchandise: { id: `gid://shopify/ProductVariant/${v}`, product: { id: "gid://shopify/Product/1" } } })) },
  };
let koekje = "";
globalThis.document = { visibilityState: "visible", addEventListener() {}, get cookie() { return koekje; }, set cookie(w) { koekje = /Max-Age=0/.test(w) ? "" : w; } };
/** Twee tabbladen in één test: een storage-event komt aan bij elk tabblad, behalve bij dat wat schreef (`aanZet`). */
const luisteraars = [];
let aanZet = 0;
globalThis.window = {
  addEventListener: (soort, doe) => soort === "storage" && luisteraars.push(doe),
  localStorage: { getItem: () => null, removeItem() {}, setItem: (key) => luisteraars.forEach((doe, i) => i !== aanZet && doe({ key })) },
};
globalThis.fetch = async (_url, opties = {}) => {
  if (opties.method !== "POST") {
    winkel.gets++;
    // Shopify leest de mand meteen; het antwoord is onderweg.
    const cart = alsCart();
    const fout = winkel.getFout;
    await new Promise((ok, nee) => {
      const t = setTimeout(ok, winkel.getWacht);
      opties.signal?.addEventListener("abort", () => (clearTimeout(t), nee(new DOMException("afgebroken", "AbortError"))));
    });
    return new Response(JSON.stringify({ cart }), { status: fout ? 500 : 200 });
  }
  await wacht(20);
  if (winkel.postFout) return new Response("{}", { status: 500 });
  if (!winkel.mand) {
    winkel.mand = new Map();
    koekje = "cart=nep";
  }
  winkel.posts.push(...JSON.parse(opties.body).lines.map((l) => l.quantity));
  for (const l of JSON.parse(opties.body).lines) {
    const v = (l.merchandiseId ?? l.id).split(/[/-]/).pop();
    const q = l.merchandiseId ? (winkel.mand.get(v) ?? 0) + l.quantity : l.quantity;
    if (q) winkel.mand.set(v, q);
    else winkel.mand.delete(v);
  }
  return new Response(JSON.stringify({ cart: alsCart(), userErrors: [] }));
};
const { shopifyCart, analyticsStore } = await imp("lib/store/shopify-cart.ts");
const inhoud = (store) => store.getState().data.lines?.nodes.map((l) => `${l.merchandise.id.split("/").pop()}x${l.quantity}`).join(" ") ?? "";
const opScherm = () => inhoud(analyticsStore);

await test("nieuwe bezoeker voegt toe terwijl het ophalen nog loopt: product en cookie blijven (CART-02)", async () => {
  winkel.getWacht = 80;
  shopifyCart.opnieuwLaden();
  shopifyCart.add("1", "11", 1);
  assert.equal(await shopifyCart.bevestigd("11"), "");
  await wacht(120);
  assert.deepEqual([opScherm(), koekje, analyticsStore.getState().loading], ["11x1", "cart=nep", false]);
});
await test("terug op het tabblad en meteen op +: het oude antwoord telt niet meer (CART-02)", async () => {
  shopifyCart.opnieuwLaden();
  await wacht(5);
  shopifyCart.stap("11", 1);
  await shopifyCart.bevestigd("11");
  await wacht(120);
  assert.equal(opScherm(), "11x2");
});
await test("mislukte wijziging: het scherm haalt de echte mand weer op", async () => {
  winkel.getWacht = 0;
  winkel.postFout = true;
  winkel.mand.set("22", 4); // intussen elders gewijzigd
  shopifyCart.setQuantity("11", 9);
  assert.notEqual(await shopifyCart.bevestigd("11"), "");
  assert.equal(opScherm(), "11x2 22x4");
  winkel.postFout = false;
});
await test("ophalen mislukt bij een bekende mand: ze blijft staan", async () => {
  winkel.getFout = true;
  shopifyCart.opnieuwLaden();
  await wacht(30);
  assert.equal(opScherm(), "11x2 22x4");
});

/* ---------------- twee tabbladen (NAM-01) ---------------- */

/** Mand van `n` stuks, door dit tabblad gekend; daarna loopt een verse ophaling van `ms` waarin Shopify al `elders` heeft. */
const keertTerug = async (n, elders, ms) => {
  Object.assign(winkel, { getFout: false, postFout: false, getWacht: 0, mand: new Map([["11", n]]), posts: [] });
  shopifyCart.opnieuwLaden();
  await wacht(20);
  assert.equal(opScherm(), `11x${n}`);
  if (elders) winkel.mand.set("11", elders);
  else winkel.mand.delete("11");
  winkel.getWacht = ms;
  shopifyCart.opnieuwLaden();
};
await test("elders van 5 naar 8, terug en meteen toevoegen: 9 (NAM-01)", async () => {
  await keertTerug(5, 8, 60);
  assert.equal(shopifyCart.add("1", "11", 1, 60).capped, false);
  assert.equal(await shopifyCart.bevestigd("11"), "");
  assert.deepEqual([opScherm(), winkel.posts], ["11x9", [9]]);
});
await test("idem met de knoppen: + + − telt één erbij, ook als er intussen nog geklikt wordt", async () => {
  await keertTerug(5, 8, 60);
  shopifyCart.stap("11", 1);
  shopifyCart.stap("11", 1);
  await wacht(70); // de eerste POST is nu onderweg
  shopifyCart.stap("11", -1);
  await shopifyCart.bevestigd("11");
  assert.deepEqual([opScherm(), winkel.posts], ["11x9", [10, 9]]);
});
await test("een ingetikt aantal is vast, en − haalt niets terug wat elders verwijderd is", async () => {
  await keertTerug(5, 8, 60);
  shopifyCart.setQuantity("11", 6);
  await shopifyCart.bevestigd("11");
  assert.equal(opScherm(), "11x6");
  await keertTerug(5, 0, 60);
  shopifyCart.stap("11", -1);
  await shopifyCart.bevestigd("11");
  assert.deepEqual([opScherm(), winkel.posts], ["", []]);
});
await test("het maximum blijft gelden als de mand elders groeide", async () => {
  await keertTerug(5, 59, 60);
  shopifyCart.add("1", "11", 4, 60);
  await shopifyCart.bevestigd("11");
  assert.equal(opScherm(), "11x60");
});
await test("het scherm dacht dat er nog plaats was: begrensd zegt het maximum, en vergeet het na − (NAM-11)", async () => {
  await keertTerug(58, 60, 60);
  assert.equal(shopifyCart.add("1", "11", 1, 60).capped, false);
  await shopifyCart.bevestigd("11");
  assert.deepEqual([opScherm(), shopifyCart.begrensd("11")], ["11x60", 60]);
  shopifyCart.stap("11", -1, 60);
  await shopifyCart.bevestigd("11");
  assert.deepEqual([opScherm(), shopifyCart.begrensd("11")], ["11x59", null]);
  shopifyCart.stap("11", 1, 60);
  await shopifyCart.bevestigd("11");
  assert.deepEqual([opScherm(), shopifyCart.begrensd("11")], ["11x60", null]);
});
await test("een trage Shopify blokkeert de knop niet: na 1,5 s gaat de wijziging toch door, en het late antwoord telt niet meer (CART-02)", async () => {
  await keertTerug(5, 5, 4000);
  const t = Date.now();
  shopifyCart.stap("11", 1);
  await shopifyCart.bevestigd("11");
  assert.ok(Date.now() - t < 1900, `${Date.now() - t} ms`);
  await wacht(2700);
  assert.equal(opScherm(), "11x6");
});
await test("vensters naast elkaar: na een bevestigde wijziging ververst het andere, zonder heen en weer te blijven gaan", async () => {
  await keertTerug(5, 5, 0);
  const b = await import(new URL("../src/lib/store/shopify-cart.ts?tab=b", import.meta.url).href);
  const eerste = await imp("lib/store/shopify-cart.ts");
  eerste.start(); // tabblad 0
  b.start(); // tabblad 1
  await wacht(20);
  assert.equal(inhoud(b.analyticsStore), "11x5");
  winkel.gets = 0;
  aanZet = 0;
  shopifyCart.stap("11", 3);
  await shopifyCart.bevestigd("11");
  await wacht(20);
  assert.equal(inhoud(b.analyticsStore), "11x8");
  aanZet = 1;
  b.shopifyCart.add("1", "11", 1, 60);
  await b.shopifyCart.bevestigd("11");
  await wacht(20);
  assert.deepEqual([opScherm(), inhoud(b.analyticsStore), winkel.gets], ["11x9", "11x9", 2]);
});

console.log(`\n${geslaagd} geslaagd.`);
