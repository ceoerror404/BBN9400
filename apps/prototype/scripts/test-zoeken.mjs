/**
 * Test van de zoekfunctie tegen de echte Shopify Search (Storefront API, alleen lezen) en de
 * catalogus-momentopname (.data/shopify-catalogus.json):
 *
 * 1. de vaste reeks van 55 zoekopdrachten uit de QA-audits
 *    (docs/audits/2026-11-12-webshop-qa/rapport.md §4.12), en ter informatie een reeks woorden
 *    die in geen enkel product staan (1b);
 * 2. filters, sortering, aantallen en paginering van de zoekpagina;
 * 3. de suggesties van het zoekveld.
 *
 *   pnpm --filter @brunic/prototype test:zoeken
 *
 * Nodig: SHOPIFY_STORE_DOMAIN en SHOPIFY_STOREFRONT_API_TOKEN in de .env van de repo-root.
 *
 * Shopify bepaalt wat er gevonden wordt, behalve bij de naam van een afdeling, merk of soort: dan is het de
 * lijst van de site. De filters en sorteringen zijn die van de site. Een rode regel bij deel 1 is dus meestal werk in de
 * Shopify-admin (Search & Discovery, productgegevens) en geen fout in de code: docs/zoeken.md
 * zegt wat waar zit. Deel 2 en 3 testen de code van de site en horen altijd groen te zijn.
 * Het script eindigt enkel met een fout als deel 2 of 3 faalt.
 */
import assert from "node:assert/strict";
import fs from "node:fs";

try {
  for (const regel of fs.readFileSync(new URL("../../../.env", import.meta.url), "utf8").split("\n")) {
    const m = regel.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch {
  /* geen .env: de variabelen staan in de omgeving */
}

const imp = (p) => import(new URL(`../src/${p}`, import.meta.url).href);
const { zoekResultaten, zoekSuggesties, zoekterm, ZOEK_SORTERINGEN } = await imp("lib/zoeken/zoeken.ts");
const { paginaVanShopify } = await imp("lib/zoeken/paginas.ts");
const { PAGE_SIZE } = await imp("lib/catalog/filters.ts");
const { bedoeldeTerm, wegenVoor } = await imp("lib/zoeken/wegen.ts");

const { catalog } = await imp("lib/catalog/repository.ts");
const { getBrands } = await imp("lib/catalog/brands.ts");
const afdeling = (id) => catalog.getProductsInCategory(id);
/** Een term met 1000 of meer resultaten waarvan de site de woorden niet kent (wegen.ts › eigenLijst). */
const BREED = process.env.BREED ?? "laminaat";

const zoek = (q, sp = {}) => zoekResultaten(zoekterm(q), { q, ...sp });

/* ---------------- 1. de 55 zoekopdrachten ---------------- */

const slug = (s) => ({ soort: "slug", waarde: s });
const bevat = (s) => ({ soort: "slugBevat", waarde: s });
const merk = (s) => ({ soort: "merk", waarde: s });
const type = (s) => ({ soort: "type", waarde: s });
const min = (n) => ({ soort: "min", waarde: n });

const REEKS = [
  ["Rampur 0600", "exacte productnaam", slug("vloerkleed-rampur-0600-ragolle")],
  ["Rampur", "deel van de naam", bevat("rampur")],
  ["Lily Tree", "exacte productnaam", slug("behang-lily-tree-borastapeter")],
  ["Papercut", "exacte productnaam", slug("vloerkleed-papercut-louis-de-poortere")],
  ["RAMPUR 0600", "hoofdletters", slug("vloerkleed-rampur-0600-ragolle")],
  ["kersenbloesems", "deel van de naam", bevat("kersenbloesem")],
  ["Bacopa Moonlight Cobble", "exacte productnaam", slug("vinyl-bacopa-moonlight-cobble-beauflor")],
  ["Toscana B592", "exacte productnaam", slug("vasttapijt-toscana-b592-desso")],
  ["Ragolle", "merk", merk("Ragolle")],
  ["Borastapeter", "merk zonder speciale tekens", merk("Boråstapeter")],
  ["Boråstapeter", "merk met speciale tekens", merk("Boråstapeter")],
  ["Louis De Poortere", "merk (meerdere woorden)", merk("Louis De Poortere")],
  ["Desso", "merk dat onder een ander valt", bevat("desso")],
  ["Tarkett", "merk", merk("Tarkett")],
  ["Sanders & Sanders", "merk met &", merk("Sanders & Sanders")],
  ["blauw", "kleurnaam", min(100)],
  ["Columbus Gold", "kleurnaam van een variant", slug("vloerkleed-griff-louis-de-poortere")],
  ["antraciet", "kleurnaam", min(50)],
  ["901D", "kleurcode", slug("vinyl-barinas-inspire-modena-beauflor")],
  ["162L", "kleurcode", slug("vinyl-easytex-westbury-beauflor")],
  ["Nordic Folk", "collectie", min(9)],
  ["Letter to the sun", "collectie", slug("gordijnstof-movement-ado")],
  ["vloerkleed", "type enkelvoud", type("Vloerkleed")],
  ["vloerkleden", "type meervoud", type("Vloerkleed")],
  ["gordijnstof", "type enkelvoud", type("Gordijnstof")],
  ["gordijnstoffen", "type meervoud", type("Gordijnstof")],
  ["tapijttegel", "type enkelvoud", type("Tapijttegel")],
  ["tapijttegels", "type meervoud", type("Tapijttegel")],
  ["vinyl", "type (deel)", type("Vinylvloer")],
  ["fotobehang", "type", min(280)],
  ["gordijnen", "gewoon woord van de klant", min(100)],
  ["tapijt", "gewoon woord van de klant", min(100)],
  ["vloerkled", "tikfout", type("Vloerkleed")],
  ["Rampor", "tikfout", bevat("rampur")],
  ["behnag", "tikfout", min(1)],
  ["xyzzyqq", "woord dat nergens voorkomt", { soort: "geen" }],
  ["3390 / 110", "artikelnummer", slug("gordijnstof-movement-ado")],
  ["131367", "artikelnummer", slug("behang-3d-golvende-lijnen-aubergine-paars-estahome")],
  ["macrame", "zonder accent", bevat("macram")],
  ["macramé", "met accent", bevat("macram")],
  ["grijs vloerkleed", "twee woorden uit twee velden", type("Vloerkleed")],
  ["Tarkett vinyl", "merk + type", type("Vinylvloer")],
  ["blauw behang bloemen", "drie woorden", min(5)],
  ["Olivträd", "hernoemd product", bevat("oliv")],
  ["Olivtrad", "hernoemd product zonder tekens", bevat("oliv")],
  ["verduisterend", "suggestie van de site", min(1)],
  ["linnen", "suggestie van de site", min(1)],
  ["bloemen", "suggestie van de site", min(1)],
  ["vasttapijt", "suggestie van de site", type("Vasttapijt")],
  ["brandvrij", "suggestie van de site", min(1)],
  ["kinderkamer", "ruimte", min(100)],
  ["rond tapijt", "vorm + gewoon woord", min(10)],
  ["wasbaar", "eigenschap", min(100)],
  ["opmeting", "dienst (geen product)", { soort: "pagina", waarde: "/op-maat-en-plaatsing/opmeting-aan-huis" }],
  ["a", "één teken", min(1)],
];

/** Voldoet het resultaat? `detail` zegt hoe sterk: bij merk en type het aandeel in de eerste tien. */
function beoordeel(verwacht, r) {
  const tien = r.listing.items.slice(0, 10);
  const aantal = r.listing.total ?? `${r.listing.items.length}+`;
  switch (verwacht.soort) {
    case "slug":
      return { ok: tien.some((k) => k.slug === verwacht.waarde), detail: `plaats ${r.listing.items.findIndex((k) => k.slug === verwacht.waarde) + 1 || "–"}` };
    case "slugBevat": {
      const n = tien.filter((k) => k.slug.includes(verwacht.waarde)).length;
      return { ok: n > 0, detail: `${n} van de eerste ${tien.length}` };
    }
    case "merk":
    case "type": {
      const n = tien.filter((k) => (verwacht.soort === "merk" ? k.brand : k.type) === verwacht.waarde).length;
      return { ok: n > 0, zwak: n > 0 && n < Math.ceil(tien.length / 2), detail: `${n} van de eerste ${tien.length}` };
    }
    case "min":
      return { ok: r.listing.items.length >= verwacht.waarde, detail: `${aantal} producten` };
    case "geen":
      return { ok: r.listing.items.length === 0, detail: `${aantal} producten` };
    case "pagina":
      return { ok: r.pages.some((p) => p.href === verwacht.waarde), detail: `${r.pages.length} pagina's, ${aantal} producten` };
  }
}

const nu = Date.now();
const regels = [];
for (const [i, [q, soort, verwacht]] of REEKS.entries()) {
  // Genoeg pagina's om een verwacht minimum te kunnen tellen.
  const pagina = verwacht.soort === "min" ? Math.ceil(verwacht.waarde / PAGE_SIZE) : 1;
  try {
    const r = await zoek(q, { tot: String(pagina) });
    regels.push({ nr: i + 1, q, soort, verwacht, ...beoordeel(verwacht, r), eerste: r.listing.items.slice(0, 3).map((k) => k.title).join(" | ") });
  } catch (e) {
    regels.push({ nr: i + 1, q, soort, verwacht, ok: false, detail: `FOUT ${e.message.slice(0, 80)}`, eerste: "" });
  }
}
const toon = (v) => (v.soort === "geen" ? "geen resultaat" : v.soort === "min" ? `≥ ${v.waarde}` : v.soort === "pagina" ? `pagina ${v.waarde}` : `${v.soort} ${v.waarde}`);
console.log("\n1. De 55 zoekopdrachten\n");
for (const r of regels) console.log(`${r.ok ? (r.zwak ? "~" : "✓") : "✖"} ${String(r.nr).padStart(2)} ${r.q.padEnd(26)} ${r.soort.padEnd(30)} ${toon(r.verwacht).padEnd(52)} ${r.detail}${r.ok ? "" : `   → ${r.eerste}`}`);
const goed = regels.filter((r) => r.ok).length;
console.log(`\n${goed} van ${regels.length} doen wat de klant verwacht (${regels.filter((r) => r.zwak).length} daarvan zwak: minder dan de helft van de eerste tien) · ${((Date.now() - nu) / 1000).toFixed(0)} s`);

/* ---------------- 1b. woorden die in geen enkel product staan ---------------- */

// Shopify zoekt ook op betekenis en geeft dan producten waarin het woord niet voorkomt
// (docs/zoeken.md § Zoeken op betekenis). Dit deel meet dat en telt niet mee voor de uitslag:
// het toont of een wijziging in Shopify (winkeltaal, instellingen) er iets aan verandert.
const BUITEN = ["deurmat", "laminaat", "kunstgras", "rolgordijn", "badmat", "tafelkleed", "stoel", "zwembad", "koffiezet"];
console.log("\n1b. Woorden die in geen enkel product staan (Shopify zoekt ook op betekenis; telt niet mee)\n");
let metProducten = 0;
for (const q of BUITEN) {
  try {
    const { listing } = await zoek(q);
    if (listing.items.length) metProducten++;
    const eerste = listing.items.slice(0, 3).map((k) => `${k.type}: ${k.title}`).join(" | ");
    console.log(`${listing.items.length ? "~" : "✓"} ${q.padEnd(12)} ${String(listing.total ?? `${listing.items.length}+`).padStart(4)} producten${eerste ? `   → ${eerste}` : ""}`);
  } catch (e) {
    console.log(`✖ ${q.padEnd(12)} FOUT ${e.message.slice(0, 80)}`);
  }
}
console.log(`\n${metProducten} van ${BUITEN.length} geven toch producten`);

/* ---------------- 2. filters, sortering, aantallen, paginering ---------------- */

let ok = 0;
const fouten = [];
async function check(naam, fn) {
  try {
    await fn();
    ok++;
  } catch (e) {
    fouten.push(`✖ ${naam}\n    ${String(e.message).split("\n").slice(0, 3).join("\n    ")}`);
  }
}
const bedrag = (k) => (k.pricing === "fixed" && k.price ? k.price.amount.amount : null);
const slugs = (r) => r.listing.items.map((k) => k.slug);

await check("zoekterm: spaties, lengte en dubbelepunt", () => {
  assert.equal(zoekterm("  kleur:  110 "), "kleur 110");
  assert.equal(zoekterm(["a", "b"]), "a");
  assert.equal(zoekterm(undefined), "");
  assert.equal(zoekterm("x".repeat(500)).length, 120);
});

await check("smalle zoekopdracht: totaal = aantal kaarten, geen dubbels, geen 'meer'", async () => {
  const r = await zoek("tarkett", { tot: "20" });
  assert.equal(typeof r.listing.total, "number");
  assert.equal(r.listing.total, r.listing.items.length);
  assert.equal(new Set(slugs(r)).size, r.listing.items.length);
  assert.equal(r.listing.hasMore, false);
});

await check("brede zoekopdracht: het totaal van de afdeling, wel 'meer', pagina 2 begint met pagina 1", async () => {
  const een = await zoek("behang");
  assert.equal(een.listing.total, (await afdeling("c02")).length, "zoeken op een afdelingsnaam telt anders dan de afdeling");
  assert.equal(een.listing.items.length, PAGE_SIZE);
  assert.equal(een.listing.hasMore, true);
  assert.deepEqual([een.listing.state.page, een.listing.state.lastPage], [1, 1]);
  const twee = await zoek("behang", { tot: "2" });
  assert.equal(twee.listing.items.length, 2 * PAGE_SIZE);
  assert.deepEqual(slugs(twee).slice(0, PAGE_SIZE), slugs(een));
  assert.equal(new Set(slugs(twee)).size, 2 * PAGE_SIZE);
  // De lijst begint altijd vooraan; "meer tonen" telt verder vanaf de laatste getoonde pagina.
  assert.deepEqual([twee.listing.state.page, twee.listing.state.lastPage], [1, 2]);
});

await check("zoeken heeft geen losse pagina's: ?pagina= verandert de lijst niet", async () => {
  assert.deepEqual(slugs(await zoek("behang", { pagina: "3" })), slugs(await zoek("behang")));
});

await check("laatste pagina van een afgekapte lijst: geen 'meer', geen totaal, wel de melding", async () => {
  const r = await zoek(BREED, { tot: "999" });
  assert.equal(r.listing.hasMore, false);
  assert.equal(r.listing.total, null);
  assert.equal(r.listing.afgekapt, true);
  assert.equal(new Set(slugs(r)).size, r.listing.items.length);
});

await check("filters: dezelfde namen en sleutels als op een categoriepagina, met aantallen", async () => {
  const { FACET_BY_KEY } = await imp("lib/catalog/filters.ts");
  for (const q of ["vloerkleed", "tarkett", "gordijnen", "behang"]) {
    const r = await zoek(q);
    assert.ok(r.listing.groups.length >= 4, `${q}: te weinig filters (${r.listing.groups.map((g) => g.def.key).join(",")})`);
    for (const g of r.listing.groups) {
      assert.equal(g.def, FACET_BY_KEY.get(g.def.key), `${q}: ${g.def.key} staat niet in het register`);
      for (const o of g.options) assert.equal(o.count === undefined, r.listing.total === null, `${q}: ${g.def.key} ${o.value}: aantal enkel als het totaal gekend is`);
    }
  }
});

await check("filters: OF binnen een filter, EN tussen filters, en het aantal klopt met de lijst", async () => {
  const basis = await zoek("vloerkleed", { tot: "999" });
  const [a, b] = ["kleur", "stijl"].map((k) => basis.listing.groups.find((g) => g.def.key === k));
  assert.ok(a && b, "Kleur of Stijl ontbreekt");
  const telt = async (sp) => (await zoek("vloerkleed", { ...sp, tot: "999" })).listing.items.length;
  const [a1, a2] = a.options;
  const nA1 = await telt({ kleur: a1.value });
  const nA2 = await telt({ kleur: a2.value });
  assert.deepEqual([nA1, nA2], [a1.count, a2.count], "het aantal bij de filter is niet het aantal kaarten");
  const nOf = await telt({ kleur: `${a1.value},${a2.value}` });
  assert.ok(nOf >= Math.max(nA1, nA2) && nOf <= nA1 + nA2, `OF: ${nA1} of ${nA2} → ${nOf}`);
  assert.ok((await telt({ kleur: a1.value, stijl: b.options[0].value })) <= nA1, "EN tussen filters");
});

await check("brede zoekterm = afdeling of merk: elke filter geeft evenveel als op de pagina zelf (RT-25)", async () => {
  const { buildListing } = await imp("lib/catalog/listing.ts");
  const { facetLabelsFor, toListingItem } = await imp("lib/catalog/view.ts");
  const tree = await catalog.getTree();
  const estahome = (await getBrands()).find((x) => x.slug === "estahome").products;
  for (const [q, bron, keuzes] of [
    ["behang", await afdeling("c02"), [{ kleur: "wit" }, { merk: "borastapeter" }, { motief: "bloemen" }, { sorteer: "naam" }, { sorteer: "prijs-op" }]],
    ["estahome", estahome, [{ kleur: "wit" }, { sorteer: "naam" }]],
  ]) {
    const items = bron.map((p) => toListingItem(p, tree));
    const hoort = new Set(bron.map((p) => p.slug));
    for (const sp of keuzes) {
      const r = await zoek(q, { ...sp, tot: "999" });
      const zelf = buildListing(items, sp, facetLabelsFor(tree));
      assert.equal(r.listing.total, zelf.total, `${q} ${JSON.stringify(sp)}`);
      assert.deepEqual(slugs(r).filter((s) => !hoort.has(s)), [], `${q} ${JSON.stringify(sp)}: producten van elders`);
    }
  }
});

await check("een filter of sortering voegt nooit een product toe, bij geen enkele term (RT-25)", async () => {
  for (const q of [BREED, "wit", "behnag", "blauw behang", "behang bloemen", "estahome behang", "kinderkamer"]) {
    const zonder = await zoek(q, { tot: "999" });
    const erin = new Set(slugs(zonder));
    const g = zonder.listing.groups[0];
    for (const sp of [{ sorteer: "naam" }, { sorteer: "prijs-op" }, { sorteer: "prijs-af" }, { [g.def.key]: g.options[0].value }]) {
      const met = slugs(await zoek(q, { ...sp, tot: "999" }));
      assert.deepEqual(met.filter((s) => !erin.has(s)), [], `${q} ${JSON.stringify(sp)}`);
      if (sp.sorteer) assert.equal(met.length, erin.size, `${q} ${sp.sorteer}`);
    }
  }
});

await check("naam van een afdeling, merk of soort: dezelfde producten als op die pagina (RT-28)", async () => {
  const alle = await catalog.getAllProducts();
  const merkLijst = async (s) => (await getBrands()).find((x) => x.slug === s).products;
  const soort = (s) => alle.filter((p) => p.facets.type?.includes(s));
  for (const [q, bron] of [
    ["tapijten", await afdeling("c03")],
    ["tapijt", await afdeling("c03")],
    ["Tapijten op maat", await afdeling("s-tapijten-op-maat")],
    ["ronde tapijten", await afdeling("s-tapijten-rond")],
    ["vloerbekleding", await afdeling("c04")],
    ["vasttapijt", await afdeling("s-vloerbekleding-vasttapijt")],
    ["vast tapijt", await afdeling("s-vloerbekleding-vasttapijt")],
    ["gordijnen", await afdeling("c05")],
    ["tarkett", await merkLijst("tarkett")],
    ["Louis De Poortere", await merkLijst("louis-de-poortere")],
    ["vloerkleden", soort("Vloerkleed")],
    ["gordijnstoffen", soort("Gordijnstof")],
    ["fotobehang op maat", soort("Fotobehang op maat")],
  ]) {
    const r = await zoek(q, { tot: "999" });
    assert.ok(bron.length > 0, q);
    assert.deepEqual(slugs(r).sort(), bron.map((p) => p.slug).sort(), q);
    assert.equal(r.listing.total, bron.length, q);
  }
});

await check("afdeling met & in de naam: elk deel van de naam geeft die hele afdeling (AUD-01)", async () => {
  const vragen = {
    "s-tapijten-binnen-buiten": ["Binnen- & buitentapijten", "buitentapijten", "buitentapijt", "buiten tapijt", "tapijt voor buiten", "binnentapijten", "tapijt binnen en buiten"],
    "s-stoffen-isolerend-verduisterend": ["verduisterende stoffen", "verduisterende stof", "verduisterende gordijnen", "isolerende stoffen", "isolerende gordijnen", "verduisterend", "verduistering", "lichtdempend", "isolerende en verduisterende gordijnen", "lichtdempende gordijnen"],
  };
  // Komt er een afdeling met & bij, dan hoort ze hier ook te staan.
  const metEn = [...(await catalog.getTree()).byId.values()].filter((n) => n.name.includes(" & ") && n.id.startsWith("s-")).map((n) => n.id);
  assert.deepEqual(metEn.sort(), Object.keys(vragen).sort());
  for (const [id, reeks] of Object.entries(vragen)) {
    const bron = (await afdeling(id)).map((p) => p.slug).sort();
    for (const q of reeks) assert.deepEqual(slugs(await zoek(q, { tot: "999" })).sort(), bron, q);
  }
  const buiten = new Set((await afdeling("s-tapijten-binnen-buiten")).map((p) => p.slug));
  assert.ok(slugs(await zoek("grijs buitentapijt", { tot: "999" })).every((s) => buiten.has(s)), "grijs buitentapijt: producten van elders");
  // Een woord erbij dat de site niet kent: nog altijd heel de onderverdeling, wat Shopify vindt vooraan (AUD-08).
  for (const q of ["buitentapijt terras", "buitentapijt balkon", "buitentapijt tuin"]) assert.deepEqual(slugs(await zoek(q, { tot: "999" })).sort(), [...buiten].sort(), q);
  assert.equal((await zoek("verduisterende gordijnen kinderkamer")).listing.total, (await afdeling("s-stoffen-isolerend-verduisterend")).length);
  // Geen enkel product gemeen: dan het merk of de soort, niet heel de winkel (AUD-06).
  const alle = await catalog.getAllProducts();
  for (const [q, hoort] of [["ragolle buitentapijt", (p) => p.brand === "Ragolle"], ["vast tapijt buiten", (p) => p.facets.type?.includes("Vasttapijt")], ["tapijttegels buitentapijt", (p) => p.facets.type?.includes("Tapijttegel")], ["lichtdempend behang", (p) => p.facets.type?.some((t) => /behang/i.test(t))]]) {
    const goed = new Set(alle.filter(hoort).map((p) => p.slug));
    const gevonden = slugs(await zoek(q, { tot: "999" }));
    assert.ok(gevonden.length > 0, q);
    assert.deepEqual(gevonden.filter((s) => !goed.has(s)), [], `${q}: producten van elders`);
  }
  // Elk tapijt is er een voor binnen (AUD-07).
  assert.ok((await zoek("tapijt binnen")).listing.total > 200, "tapijt binnen");
  // De delen gelden enkel samen met de afdeling: "gordijnen" en "stoffen" blijven de hele afdeling.
  for (const q of ["gordijnen", "stoffen", "tapijten"]) assert.ok((await zoek(q)).listing.total > 200, q);
});

await check("afdeling met een kenmerk: enkel die afdeling, elk product heeft het kenmerk of draagt het in zijn naam", async () => {
  const behang = await afdeling("c02");
  for (const [q, sleutel, waarde, woord] of [["blauw behang", "kleur", "Blauw", /blauw|\b(blue|indigo|navy)\b/i], ["behang met bloemen", "motief", "Bloemen", /bloem|\b(flowers?|floral|blossom)\b/i]]) {
    const perSlug = new Map(behang.map((p) => [p.slug, p]));
    const gevonden = slugs(await zoek(q, { tot: "999" }));
    assert.ok(gevonden.every((s) => perSlug.has(s)), `${q}: producten van elders`);
    const heeft = (p) => p.facets[sleutel]?.includes(waarde);
    assert.deepEqual(gevonden.filter((s) => !heeft(perSlug.get(s)) && !woord.test(perSlug.get(s).title)), [], q);
    assert.equal(behang.filter(heeft).filter((p) => !gevonden.includes(p.slug)).length, 0, `${q}: gemist`);
  }
});

await check("een productsoort uit het menu die geen categorie is: alle producten van die soort", async () => {
  const r = await zoek("fotobehang", { tot: "999" });
  const verwacht = (await catalog.getAllProducts()).filter((p) => p.facets.type?.some((t) => t.startsWith("Fotobehang")));
  assert.ok(verwacht.length > 100);
  assert.equal(r.listing.total, verwacht.length);
  assert.ok(r.listing.items.every((k) => k.type.startsWith("Fotobehang")));
});

await check("brede zoekterm: de filtergroepen blijven staan na een keuze (RT-26)", async () => {
  const sleutels = (r) => r.listing.groups.map((g) => g.def.key);
  const voor = sleutels(await zoek("behang"));
  const na = sleutels(await zoek("behang", { kleur: "wit" }));
  assert.deepEqual(na.filter((k) => !voor.includes(k)), []);
  assert.deepEqual(na, voor.filter((k) => na.includes(k)));
});

await check("filters: de keuze uit de URL komt terug in de toestand, onzin valt weg", async () => {
  const basis = await zoek("vloerkleed");
  const g = basis.listing.groups.find((x) => x.def.kind !== "bucket");
  const r = await zoek("vloerkleed", { [g.def.key]: `${g.options[0].value},bestaat-niet`, onbekend: "x", sorteer: "hack", pagina: "-3", tot: "-3" });
  assert.deepEqual(r.listing.state.selection, { [g.def.key]: [g.options[0].value] });
  assert.equal(r.listing.state.sort, ZOEK_SORTERINGEN[0].value);
  assert.deepEqual([r.listing.state.page, r.listing.state.lastPage], [1, 1]);
  assert.equal(r.gefilterd, true);
  assert.ok(r.listing.groups.find((x) => x.def.key === g.def.key).options.some((o) => o.value === g.options[0].value), "de gekozen waarde blijft afvinkbaar");
});

await check("prijs: elke getoonde klasse heeft resultaten en klopt met de kaarten", async () => {
  const basis = await zoek("vloerkleed");
  const prijs = basis.listing.groups.find((g) => g.def.key === "prijs");
  assert.ok(prijs, "geen prijsfilter");
  for (const o of prijs.options) {
    const r = await zoek("vloerkleed", { prijs: o.value });
    assert.equal(r.listing.total, o.count, `prijsklasse ${o.label}`);
    const klasse = prijs.def.buckets.find((k) => k.value === o.value);
    for (const k of r.listing.items) {
      if (o.value === "op-aanvraag") assert.equal(bedrag(k), null, `${k.slug} heeft een prijs`);
      else assert.ok(bedrag(k) !== null && bedrag(k) >= klasse.min && bedrag(k) < klasse.max, `${o.label}: ${k.slug} € ${bedrag(k)}`);
    }
  }
});

await check("sorteren: relevantie is de standaard en staat niet in de toestand als iets anders", async () => {
  const r = await zoek("rampur");
  assert.equal(r.listing.state.sort, "relevantie");
  assert.deepEqual(r.listing.sorts.map((s) => s.value), ["relevantie", "nieuwste", "prijs-op", "prijs-af", "naam"]);
});

// De site sorteert zelf, op de prijs die op de kaart staat: op aanvraag komt altijd achteraan.
for (const q of ["rampur", "vloerkleed"]) {
  await check(`sorteren op prijs (${q}): oplopend en aflopend, 'op aanvraag' achteraan`, async () => {
    for (const [sorteer, richting] of [["prijs-op", 1], ["prijs-af", -1]]) {
      const r = await zoek(q, { sorteer, tot: "3" });
      const prijzen = r.listing.items.map(bedrag);
      const laatsteMetPrijs = prijzen.findLastIndex((p) => p !== null);
      const ertussen = r.listing.items.filter((k, i) => bedrag(k) === null && i < laatsteMetPrijs);
      assert.ok(ertussen.length === 0, `${sorteer}: ${ertussen.length} producten op aanvraag staan tussen de producten met een prijs`);
      const metPrijs = prijzen.filter((p) => p !== null);
      const fout = metPrijs.findIndex((p, i) => i > 0 && (p - metPrijs[i - 1]) * richting < 0);
      assert.equal(fout, -1, `${sorteer}: € ${metPrijs[fout - 1]} staat voor € ${metPrijs[fout]} (plaats ${fout + 1})`);
      assert.equal(new Set(slugs(r)).size, r.listing.items.length);
    }
  });
}

await check("sorteren en filteren blijven behouden bij de volgende pagina", async () => {
  const basis = await zoek("vloerkleed");
  const g = basis.listing.groups.find((x) => x.def.kind !== "bucket");
  const sp = { [g.def.key]: g.options[0].value, sorteer: "prijs-af" };
  const een = await zoek("vloerkleed", sp);
  const twee = await zoek("vloerkleed", { ...sp, tot: "2" });
  assert.deepEqual(twee.listing.state.selection, een.listing.state.selection);
  assert.equal(twee.listing.state.sort, "prijs-af");
  assert.deepEqual(slugs(twee).slice(0, een.listing.items.length), slugs(een));
});

await check("geen resultaat: lege lijst, totaal 0, geen filters", async () => {
  const r = await zoek("xyzzyqq");
  assert.equal(r.listing.items.length, 0);
  assert.equal(r.listing.total, 0);
  assert.equal(r.listing.hasMore, false);
  assert.equal(r.gefilterd, false);
});

/* ---------------- 3. suggesties ---------------- */

await check("suggesties: hoogstens zes producten, met beeld, titel en prijsgegevens", async () => {
  const s = await zoekSuggesties("rampur");
  assert.ok(s.products.length > 0 && s.products.length <= 6);
  for (const p of s.products) {
    assert.ok(p.slug && p.title && p.image?.src, JSON.stringify(p).slice(0, 120));
    assert.ok(p.pricing === "on-request" || p.price, `${p.slug}: geen prijs`);
  }
  assert.equal(new Set(s.products.map((p) => p.slug)).size, s.products.length);
});
await check("suggesties: tikfout en onbestaand woord", async () => {
  assert.ok((await zoekSuggesties("behnag")).products.length > 0);
  const niets = await zoekSuggesties("xyzzyqq");
  assert.deepEqual([niets.products.length, niets.categories.length, niets.pages.length, niets.queries.length], [0, 0, 0, 0]);
});
await check("suggesties: een Shopify-pagina leidt naar de pagina van de site", async () => {
  const s = await zoekSuggesties("contact");
  assert.ok(s.pages.every((p) => p.href.startsWith("/")), JSON.stringify(s.pages));
  // Een Shopify-pagina met de slug van een dienst, infopagina of artikel als handle wordt een zoekresultaat.
  assert.equal(paginaVanShopify("opmeting-aan-huis", "x")?.href, "/op-maat-en-plaatsing/opmeting-aan-huis");
  assert.equal(paginaVanShopify("levering", "x")?.href, "/info/levering");
  assert.equal(paginaVanShopify("contact", "Contact")?.href, "/winkel-en-contact");
  assert.equal(paginaVanShopify("bestaat-niet-op-de-site", "x"), undefined);
});

/** Enkel eigen gegevens (lib/zoeken/wegen.ts), geen Shopify: welke afdeling of pagina hoort bij de zoekterm. */
await check("wegen: een ander woord voor een categorie ('brandvrij', 'tapis plein')", async () => {
  for (const [q, id] of [
    ["brandvrij", "s-stoffen-brandvrij"],
    ["brandwerend", "s-stoffen-brandvrij"],
    ["brandvrije gordijnen", "s-stoffen-brandvrij"],
    ["brandvertragende gordijnen", "s-stoffen-brandvrij"],
    ["tapis plein", "s-vloerbekleding-vasttapijt"],
    ["tapis plein grijs", "s-vloerbekleding-vasttapijt"],
  ]) {
    assert.equal((await wegenVoor(q)).categories[0]?.id, id, q);
    assert.equal(await bedoeldeTerm(q), undefined, `${q}: juist gespeld`);
  }
  // De woorden erbij volstaan niet alleen: "gordijnen" is niet Brandvertragende stoffen.
  assert.ok((await wegenVoor("gordijnen")).categories.every((c) => c.id !== "s-stoffen-brandvrij"));
});
await check("wegen: een andere naam verdringt de afdeling niet en geldt enkel als heel woord (NAI-01)", async () => {
  for (const [q, id] of [["brandvrij behang", "c02"], ["brandwerend behang", "c02"], ["brandvrij vasttapijt", "s-vloerbekleding-vasttapijt"], ["brandvrij tapijt", "c03"]]) {
    assert.ok((await wegenVoor(q)).categories.some((c) => c.id === id), q);
    assert.ok((await wegenVoor(q, { typend: true })).categories.length > 0, `${q} tijdens het typen`);
  }
  for (const typend of [false, true]) assert.ok((await wegenVoor("brandweer", { typend })).categories.every((c) => c.id !== "s-stoffen-brandvrij"), "brandweer");
  assert.equal((await wegenVoor("brandwer", { typend: true })).categories[0]?.id, "s-stoffen-brandvrij");
});
await check("een verbogen kleur geeft dezelfde lijst als de gewone (RT-30)", async () => {
  for (const [a, b] of [["grijze tapijten", "grijs tapijt"], ["paarse tapijten", "paars tapijt"], ["rode vloerkleden", "rood vloerkleed"], ["groene gordijnen", "groen gordijn"], ["gele gordijnen", "geel gordijn"], ["blauwe tapijten", "blauw tapijt"]]) {
    const [x, y] = await Promise.all([zoek(a), zoek(b)]);
    assert.ok(x.listing.total > 0 && x.listing.total === y.listing.total, `${a}: ${x.listing.total}, ${b}: ${y.listing.total}`);
    assert.ok(x.listing.items.every((c) => c.type !== "Behang"), a);
  }
  for (const q of ["goud behang", "zilveren behang"]) assert.ok((await zoek(q)).listing.total > 0, q);
});
await check("noemt de term een afdeling, dan blijft het resultaat daarbinnen, ook bij een onbekend woord (RT-34)", async () => {
  for (const [q, id] of [["donkergrijze tapijten", "c03"], ["tapijt woonkamer", "c03"], ["gouden gordijnen", "c05"], ["gordijnen slaapkamer", "c05"], ["donkergrijs tapijt", "c03"], ["lichtgrijs tapijt", "c03"], ["donkerblauw tapijt", "c03"], ["donkergroene gordijnen", "c05"], ["mintgroen behang", "c02"], ["lichtgrijze vinyl", "s-vloerbekleding-vinyl"], ["zacht tapijt", "c03"]]) {
    const hoort = new Set((await afdeling(id)).map((p) => p.id));
    const { items, total } = (await zoek(q, { tot: "99" })).listing;
    assert.ok(items.length > 0, `${q}: leeg`);
    assert.deepEqual(items.filter((c) => !hoort.has(c.id)).map((c) => c.title).slice(0, 3), [], q);
    assert.ok(total !== null, `${q}: geen aantal`);
  }
  // Twee afdelingen, of een ontwerp uit een andere afdeling: niets verbergen.
  assert.ok(new Set((await zoek("behang en gordijnen", { tot: "20" })).listing.items.map((c) => c.id)).size > 0);
  assert.ok((await zoek("behang papercut")).listing.items.slice(0, 5).some((c) => /papercut/i.test(c.title)));
});
await check("een gordijnstof met de naam van een kleur of hout komt niet vóór de gevraagde afdeling (RT-35)", async () => {
  for (const [q, type] of [["eik vinyl", /vinyl/i], ["ivoor behang", /behang/i], ["salie behang", /behang/i], ["zilver tapijt", /vloerkleed/i]]) {
    const { items } = (await zoek(q)).listing;
    assert.ok(items.slice(0, 4).every((c) => type.test(c.type)), `${q}: ${items.slice(0, 4).map((c) => `${c.type} ${c.title}`).join(" | ")}`);
    const { products } = await zoekSuggesties(q);
    assert.ok(products.length < 2 || products.slice(0, -1).every((p) => type.test(p.type)), `suggesties ${q}: ${products.map((p) => `${p.type} ${p.title}`).join(" | ")}`);
  }
});
await check("suggesties: bij een afdeling enkel producten van die afdeling, en genoeg (RT-31)", async () => {
  const tapijt = new Set((await afdeling("c03")).map((p) => p.id));
  for (const q of ["tapijten", "tapijt", "grijs tapijt"]) {
    const { products } = await zoekSuggesties(q);
    assert.equal(products.length, 6, q);
    assert.ok(products.every((p) => tapijt.has(p.id)), q);
  }
});
await check("suggesties: noemt de term een afdeling, dan geen producten van elders zolang de resultaten er wel hebben (RT-46)", async () => {
  for (const [q, id] of [["tapijt woonkamer", "c03"], ["tapijt slaapkamer", "c03"], ["tapijt hal", "c03"], ["tapijt trap", "c03"], ["tapijt kinderkamer", "c03"], ["ragolle buitentapijt", "c03"], ["zwart tapijt trap", "c03"], ["gordijnen slaapkamer", "c05"]]) {
    const hoort = new Set((await afdeling(id)).map((p) => p.id));
    const [{ products }, { listing }] = [await zoekSuggesties(q), await zoek(q)];
    assert.ok(products.length >= Math.min(6, listing.total ?? 6), `${q}: ${products.length} suggesties`);
    assert.deepEqual(products.slice(0, -1).filter((p) => !hoort.has(p.id)).map((p) => p.title), [], q);
  }
});
await check("tuin, terras en balkon: de buitentapijten (RT-47)", async () => {
  const buiten = new Set((await afdeling("s-tapijten-binnen-buiten")).map((p) => p.id));
  for (const q of ["tuintapijt", "terrastapijt", "balkontapijt", "tapijt terras", "tapijt voor op het balkon"]) {
    assert.ok((await zoek(q)).listing.items.slice(0, 12).every((c) => buiten.has(c.id)), q);
    assert.ok((await zoekSuggesties(q)).products.every((p) => buiten.has(p.id)), `suggesties ${q}`);
  }
  // Een ontwerp dat zo heet, blijft vindbaar.
  assert.ok((await zoek("gordijn terras")).listing.total > 0);
});
await check("vinyl bij behang of muursticker is geen vloer, en ook geen kenmerk van enkel de muurstickers (RT-48)", async () => {
  for (const [q, soort] of [
    ["vinyl behang", /^(foto)?behang/i],
    ["behang vinyl", /^(foto)?behang/i],
    ["vinyl behang wit", /^(foto)?behang/i],
    ["vinyl behang bloemen", /^(foto)?behang/i],
    ["grijs vinyl behang", /^(foto)?behang/i],
    ["babybehang vinyl", /^(foto)?behang/i],
    ["behangpapier vinyl", /^(foto)?behang/i],
    ["vinyl wandbekleding", /^(foto)?behang/i],
    ["vinyl muursticker", /^Wanddecoratie/],
    ["muursticker vinyl", /^Wanddecoratie/],
    ["vinyl vloerbekleding", /^Vinylvloer/],
  ]) {
    const [{ items }, { products }] = [(await zoek(q)).listing, await zoekSuggesties(q)];
    assert.ok(items.length >= 12 && items.slice(0, 12).every((c) => soort.test(c.type)), `${q}: ${items.slice(0, 12).map((c) => c.type).join(" ")}`);
    assert.ok(products.length === 6 && products.every((p) => soort.test(p.type)), `suggesties ${q}: ${products.map((p) => p.type).join(" ")}`);
  }
  assert.equal((await zoek("behangpapier")).listing.total, (await afdeling("c02")).length);
});
await check("een kindertapijt bij naam staat vooraan, en zonder treffer blijven het tapijten (RT-49)", async () => {
  for (const naam of ["playcity", "dino", "big city", "little village", "smart city"]) {
    const q = `kindertapijt ${naam}`;
    assert.ok((await zoek(q)).listing.items[0].title.toLowerCase().includes(naam), `${q}: ${(await zoek(q)).listing.items[0].title}`);
    assert.ok((await zoekSuggesties(q)).products[0].title.toLowerCase().includes(naam), `suggesties ${q}`);
  }
  const tapijt = new Set((await afdeling("c03")).map((p) => p.id));
  for (const q of ["kindertapijt slaapkamer", "kindertapijten slaapkamer", "kindertapijten jongens"]) {
    assert.ok((await zoek(q)).listing.items.every((c) => tapijt.has(c.id)), q);
    assert.ok((await zoekSuggesties(q)).products.every((p) => tapijt.has(p.id)), `suggesties ${q}`);
  }
  for (const q of ["babybehang dino", "muursticker dino"]) assert.ok((await zoek(q)).listing.items.slice(0, 12).every((c) => !/tapijt/i.test(c.type)), q);
});
await check("kleur of motief in de titel telt als het kenmerk ontbreekt (RT-32)", async () => {
  const { eigenLijst } = await imp("lib/zoeken/wegen.ts");
  for (const [q, titel] of [["blauw behang", /vintage blue/i], ["groen behang", /sage green/i], ["behang bloemen", /flower|floral|blossom/i], ["behang wit", /calm white/i]]) assert.ok((await eigenLijst(q)).some((p) => titel.test(p.title)), q);
});
await check("een product met precies de gezochte titel staat vooraan (RT-33)", async () => {
  for (const q of ["Grafisch", "Dino", "Behang grafisch wit", "Behang effen grijs"]) {
    const [eerste] = (await zoek(q)).listing.items;
    const kern = (s) => s.toLowerCase().replace(/behang|vloerkleed/g, "").trim();
    assert.equal(kern(eerste.title), kern(q), `${q}: eerst ${eerste.title}`);
  }
});
await check("wegen: een merknaam leidt naar de merkpagina", async () => {
  for (const [q, href] of [
    ["loft 79", "/merken/loft79"],
    ["esta home", "/merken/estahome"],
    ["boras tapeter", "/merken/borastapeter"],
    ["sanders en sanders", "/merken/sanders-sanders"],
    ["de poortere", "/merken/louis-de-poortere"],
    ["ragole", "/merken/ragolle"],
    ["louis de portere", "/merken/louis-de-poortere"],
    ["ado", "/merken/ado"],
    ["ESTAhome", "/merken/estahome"],
    ["Boråstapeter", "/merken/borastapeter"],
    ["louis de poortere", "/merken/louis-de-poortere"],
    ["louis de", "/merken/louis-de-poortere"],
    ["origin", "/merken/origin-wallcoverings"],
    ["desso", "/merken/tarkett"],
  ])
    assert.equal((await wegenVoor(q)).pages[0]?.href, href, q);
  assert.equal((await wegenVoor("lou", { typend: true })).pages[0]?.href, "/merken/louis-de-poortere");
  // Een merk met een productsoort erbij blijft naar de afdeling gaan; "arte" is geen Artelux.
  assert.equal((await wegenVoor("tarkett vinyl")).categories[0]?.name, "Vinyl");
  assert.equal((await wegenVoor("arte")).pages.length, 0);
});

console.log(`\n2–3. Filters, sortering, paginering en suggesties: ${ok} geslaagd, ${fouten.length} mislukt`);
for (const f of fouten) console.log(f);
process.exitCode = fouten.length ? 1 : 0;
