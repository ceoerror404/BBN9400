/**
 * Test van het rekenwerk achter rolbreedte, rekenhulp en leverkost (lib/catalog/rol.ts,
 * lib/site/verzending.ts), en van wat de adapter uit de momentopname haalt.
 *
 *   pnpm --filter @brunic/prototype test:rol
 */
import assert from "node:assert/strict";

const imp = (p) => import(new URL(`../src/${p}`, import.meta.url).href);
const rol = await imp("lib/catalog/rol.ts");
const v = await imp("lib/site/verzending.ts");
const { catalog } = await imp("lib/catalog/repository.ts");

let geslaagd = 0;
const test = (naam, doe) => {
  try {
    doe();
    geslaagd++;
    console.log(`  ✓ ${naam}`);
  } catch (e) {
    console.error(`  ✗ ${naam}\n    ${e.message}`);
    process.exitCode = 1;
  }
};
const gewoon = (s) => s?.replace(/\u00a0/g, " ");

test("breedtes lezen", () => {
  assert.deepEqual(rol.breedtesUitTekst("2, 3 en 4 m"), [200, 300, 400]);
  assert.deepEqual(rol.breedtesUitTekst("4m en 3m"), [300, 400]);
  assert.deepEqual(rol.breedtesUitTekst("400 cm"), [400]);
  assert.equal(gewoon(rol.breedtesTekst([200, 300, 400])), "2, 3 of 4 m");
});
test("rolmaat behang lezen, in elke volgorde", () => {
  for (const t of ["53 cm x 10,05 m", "10,05 m × 0,53 m"]) assert.deepEqual(rol.rolmaatUitTekst(t), { breedteCm: 53, lengteCm: 1005 });
  assert.equal(rol.rolmaatUitTekst("50 x 50 cm"), undefined);
});
test("het stuk: lengte naar beneden, nooit te veel beloven", () => {
  assert.equal(gewoon(rol.stukTekst(18, 400)), "4 m breed en 4,50 m lang");
  assert.equal(rol.stukLengteCm(17, 300), 566);
});
test("rekenhulp vloer: 4,20 × 3,60 m past op een rol van 4 m, breder wordt een naad", () => {
  assert.deepEqual(rol.rekenVloer(420, 360, [200, 300, 400], 10), { soort: "past", breedteCm: 400, m2: 18, lengteNodigCm: 430, gedraaid: false });
  assert.equal(rol.rekenVloer(600, 450, [200, 300, 400], 10).soort, "naad");
  assert.equal(rol.rekenVloer(600, 450, [], 10), null);
});
test("net niet: de kamer past enkel zonder snijmarge, de hoeveelheid is die van de hele kamer", () => {
  // 6 × 3,95 m op een rol van 4 m: de rekenhulp zegt "naad", wie toch bestelt krijgt een stuk van 4 × 6,25 m.
  assert.equal(rol.rekenVloer(600, 395, [200, 300, 400], 10).soort, "naad");
  assert.equal(rol.rekenZonderMarge(600, 395, 400, 10), 25);
  assert.equal(rol.rekenZonderMarge(395, 600, 400, 10), 25);
  // Past de kamer in beide richtingen, dan telt de zuinigste.
  assert.equal(rol.rekenZonderMarge(398, 380, 400, 10), 16);
  // Het stuk is nooit korter dan de kamer.
  for (const l of [401, 487, 600, 933]) assert.ok(rol.stukLengteCm(rol.rekenZonderMarge(l, 395, 400, 10), 400) >= l, `${l}`);
});
test("te smalle rol: geen hoeveelheid, die vult de klant zelf in", () => {
  assert.equal(rol.rekenZonderMarge(600, 350, 300, 10), null);
  assert.equal(rol.rekenZonderMarge(0, 350, 400, 10), null);
});
test("rekenhulp behang: per baan, enkel bij recht of vrij", () => {
  const r = { soort: "behang", breedteCm: 53, lengteCm: 1005, aansluiting: "vrij" };
  assert.deepEqual(rol.rekenBehang(r, 400, 260, 10), { banen: 8, banenPerRol: 3, rollen: 3 });
  assert.equal(rol.rekenBehang({ ...r, aansluiting: "verspringend" }, 400, 260, 10), null);
  assert.equal(rol.rekenBehang({ ...r, aansluiting: "recht" }, 400, 260, 10), null);
});
test("leverkost: hoogste tarief één keer, gratis vanaf de drempel", () => {
  const t = v.LEVERTARIEVEN;
  assert.equal(v.leverkost(["licht"], 50, t), 14.95);
  assert.equal(v.leverkost(["licht", "zwaar"], 99.99, t), 50);
  assert.equal(v.leverkost(["zwaar"], 100, t), 0);
  assert.equal(v.leverkost([], 0, t), 0);
  assert.equal(gewoon(v.leverregel("licht", null, t).vet), "Levering in België: € 14,95");
  assert.equal(v.leverregel("zwaar", 215.82, t).vet, "Levering in België: gratis");
  assert.deepEqual(v.leverkostMand([{ klasse: "licht", type: "Behang" }, { klasse: "zwaar", type: "Vinylvloer" }], 60, t), { bedrag: 50, reden: "omdat er vinyl bij zit" });
});

const alle = await catalog.getAllProducts();
const { imagesForVariant } = await imp("lib/catalog/product.ts");
const keuze = await imp("components/product/keuze.ts");
test("adapter: een kleur toont nooit de foto van een andere kleur, ook niet als Shopify ze bij de variant zet", () => {
  for (const p of alle) {
    const kleuren = p.options.flatMap((o) => o.values.map((w) => w.value));
    for (const x of p.variants) {
      const eigen = Object.values(x.options);
      for (const i of imagesForVariant(p, x)) {
        const uitAlt = i.alt.match(/ – kleur (.+)$/)?.[1];
        assert.ok(!i.optionValue || eigen.includes(i.optionValue), `${p.slug}: ${eigen}`);
        assert.ok(!uitAlt || !kleuren.includes(uitAlt) || eigen.includes(uitAlt), `${p.slug}: ${eigen} toont ${uitAlt}`);
      }
    }
  }
});
test("adapter: staat één alt-tekst bij twee fotos, dan telt de variantfoto van de kleur zonder eigen foto", () => {
  const p = alle.find((x) => x.slug === "vasttapijt-soft-distinction-lano");
  const fotos = (kleur) => imagesForVariant(p, p.variants.find((x) => Object.values(x.options).includes(kleur))).filter((i) => i.optionValue);
  assert.match(fotos("Greystone 0842")[0].src, /73b3e056d8/);
  assert.deepEqual(fotos("Teal Grey 0874").map((i) => /075ec6e677/.test(i.src)), [true]);
  assert.match(fotos("Greystone 0842")[0].alt, /Greystone 0842$/);
});
test("eigen aantal vervalt bij een andere rolbreedte, enkel als de kamer ingevuld is", () => {
  assert.equal(keuze.eigenAantalVervalt(400, 500, true), true);
  assert.equal(keuze.eigenAantalVervalt(300, undefined, true), true);
  assert.equal(keuze.eigenAantalVervalt(undefined, 400, true), true);
  assert.equal(keuze.eigenAantalVervalt(400, 400, true), false);
  assert.equal(keuze.eigenAantalVervalt(400, 500, false), false);
});
test("dezelfde maat anders geschreven is geen wijziging", () => {
  assert.ok(keuze.zelfdeMaten({ a: "4,2", b: "360" }, { a: "4,20", b: "3,60" }, "m"));
  assert.ok(keuze.zelfdeMaten({ a: "490", b: "2,6" }, { a: "490", b: "260" }, "cm"));
  assert.ok(!keuze.zelfdeMaten({ a: "4,2", b: "3,6" }, { a: "4,21", b: "3,6" }, "m"));
  assert.ok(!keuze.zelfdeMaten({ a: "4,2", b: "3,6" }, { a: "4,2", b: "" }, "m"));
});
test("samengevoegd product noemt geen aantal kleuren van één deel", () => {
  const p = alle.find((x) => x.slug === "behang-kim-borastapeter");
  assert.ok(p && p.description && !/Verkrijgbaar in \d+ kleur/.test(p.description));
});
const tel = (f) => alle.filter(f).length;
test("adapter: elke variant met een rolbreedte hoort bij de breedtes van haar product", () => {
  for (const p of alle)
    for (const x of p.variants)
      if (x.rolCm) assert.ok(p.rol?.soort === "vloer" && p.rol.breedtes.includes(x.rolCm), `${p.slug}: ${x.rolCm}`);
});
test("adapter: vloer per doos of tegel is geen rol", () => {
  for (const p of alle) if (p.rol?.soort === "vloer") assert.notEqual(p.variants.find((x) => x.price)?.price?.unit, "doos", p.slug);
});
console.log(`\n${geslaagd} geslaagd. Vloer op rol: ${tel((p) => p.rol?.soort === "vloer")} (breedte onbekend: ${tel((p) => p.rol?.soort === "vloer" && !p.rol.breedtes.length)}) · behang: ${tel((p) => p.rol?.soort === "behang")} (rolmaat onbekend: ${tel((p) => p.rol?.soort === "behang" && !p.rol.breedteCm)}) · licht ${tel((p) => p.leverklasse === "licht")} / zwaar ${tel((p) => p.leverklasse === "zwaar")}`);
if (process.argv.includes("--voorbeelden")) {
  const { toCard } = await imp("lib/catalog/view.ts");
  const per = new Map();
  for (const p of alle) { const t = p.facets.type?.[0]; const l = per.get(t) ?? []; if (l.length < 6) l.push(`${p.slug} | ${p.brand} · ${toCard(p).kenmerk ?? "—"}`); per.set(t, l); }
  for (const [t, l] of per) console.log(`\n${t}\n  ${l.join("\n  ")}`);
}
