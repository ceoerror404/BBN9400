/**
 * Test van de formulieren aan de serverkant (lib/leads) met een nagebootste Shopify die onthoudt wat ze
 * krijgt. De regel die telt: de klant leest enkel "is binnen" of "ingeschreven" als dat echt bewaard is.
 * `fetch` is volledig vervangen: er kan niets naar Shopify of ergens anders vertrekken.
 *
 *   node --no-warnings --experimental-transform-types scripts/test-formulieren.mjs
 *   ALLES=1 ervoor: ook de grootste reeks volgordes volledig (duurt een paar keer langer)
 */
import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import { existsSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/* ---------------- omgeving ---------------- */

const SRC = fileURLToPath(new URL("../src/", import.meta.url));
const taak = new AsyncLocalStorage(); // welke aanvraag een oproep doet, als er meer tegelijk lopen
const wereld = (globalThis.wereld = { ip: "", catalogusStuk: false });
const NAGEBOOTST = {
  "next/headers": "export const headers = async () => new Map([['x-forwarded-for', globalThis.wereld.ip]]);",
  "next/server": "export const after = (doe) => doe();",
  "next/navigation": "export const unstable_isUnrecognizedActionError = (e) => e?.name === 'UnrecognizedActionError';",
  "@/lib/catalog/repository":
    "const zoek = async () => { if (globalThis.wereld.catalogusStuk) throw new Error('catalogus stuk'); }; export const catalog = { getProductBySlug: zoek, getProductsByIds: async () => [await zoek()] };",
};
registerHooks({
  resolve(spec, ctx, next) {
    if (NAGEBOOTST[spec]) return { url: `data:text/javascript,${encodeURIComponent(NAGEBOOTST[spec])}`, format: "module", shortCircuit: true };
    let basis;
    if (spec.startsWith("@/")) basis = path.join(SRC, spec.slice(2));
    else if (spec.startsWith(".") && ctx.parentURL?.startsWith("file:")) basis = path.resolve(path.dirname(fileURLToPath(ctx.parentURL)), spec);
    if (basis) for (const c of [basis, `${basis}.ts`, `${basis}.tsx`]) if (existsSync(c) && statSync(c).isFile()) return { url: pathToFileURL(c).href, shortCircuit: true };
    return next(spec, ctx);
  },
});
process.env.SHOPIFY_STORE_DOMAIN = "nagebootst.invalid";
process.env.SHOPIFY_ADMIN_API_TOKEN = "x";
delete process.env.LEADS_DRYRUN;
delete process.env.ALERT_WEBHOOK_URL;
Date.prototype.toLocaleString = Date.prototype.toISOString; // de echte kost 1 ms per keer, en hieronder lopen duizenden aanvragen

/* ---------------- nagebootste Shopify ---------------- */

const geweigerd = (veld, rest = {}) => ({ [veld]: { ...rest, userErrors: [{ field: null, message: "geweigerd" }] } });
/** Shopify doet het werk, maar het antwoord raakt onderweg verloren. */
const ANTWOORD_WEG = "antwoord weg";
/** Shopify antwoordt niet, tot wij het opgeven. Ze voert de wijziging niet uit, wel uit, of pas later (`komtLaatAan`). */
const HANGT = { niet: "hangt", gedaan: "hangt, wel gedaan", later: "hangt, later gedaan" };
let klanten, antwoorden, oproepen, meldingen, komtLaatAan;
// De echte tijdslimieten, maar hier na 5 ms om.
const echteLimiet = AbortSignal.timeout;
const limieten = [];
AbortSignal.timeout = (ms) => (limieten.push(ms), echteLimiet.call(AbortSignal, 5));
const wachtOpLimiet = (signal) => {
  assert.ok(signal, "oproep zonder tijdslimiet: die kan eeuwig blijven hangen");
  const levend = setTimeout(() => {}, 60_000); // de limiet zelf houdt node niet wakker
  return new Promise((_, faal) => signal.addEventListener("abort", () => (clearTimeout(levend), faal(signal.reason)), { once: true }));
};

const fiche = (k) => k && { id: k.id, note: k.note ?? null, lijst: k.velden.aanvragen ? { value: k.velden.aanvragen.waarde, compareDigest: k.velden.aanvragen.versie } : null };
const op = (id) => klanten.find((k) => k.id === id);
let versie = 0;
function zetVelden(klant, velden) {
  for (const m of velden) klant.velden[m.key] = { waarde: m.value, versie: `v${++versie}` };
}
/** Zoals Shopify: eerst schrijven, dan de fiche voor het antwoord lezen. Bij `WerkKlantBij` zijn dat twee stappen. */
const SHOPIFY = {
  ZoekOpEmail: (v) => ({ customerByIdentifier: fiche(klanten.find((k) => k.email === v.email)) ?? null }),
  LeesKlant: (v) => ({ customer: fiche(op(v.id)) ?? null }),
  MaakKlant({ input }) {
    const veld = ["email", "phone"].find((x) => input[x] && klanten.some((k) => k[x] === input[x]));
    if (veld) return { customerCreate: { customer: null, userErrors: [{ field: [veld], message: `${veld} has already been taken` }] } };
    const klant = { ...input, id: `k${klanten.length + 1}`, tags: [...input.tags], velden: {} };
    zetVelden(klant, input.metafields ?? []);
    klanten.push(klant);
    return { customerCreate: { customer: { id: klant.id }, userErrors: [] } };
  },
  async WerkKlantBij({ input }) {
    if (input.note.length > 5000) return geweigerd("customerUpdate", { customer: null });
    op(input.id).note = input.note;
    await beurt();
    return { customerUpdate: { customer: fiche(op(input.id)), userErrors: [] } };
  },
  TagsToevoegen: (v) => (op(v.id).tags.push(...v.tags), { tagsAdd: { userErrors: [] } }),
  Vlag: (v) => (op(v.id).tags.push(...v.tags), { tagsAdd: { userErrors: [] } }),
  ConsentBijwerken: ({ input }) => ((op(input.customerId).emailMarketingConsent = input.emailMarketingConsent), { customerEmailMarketingConsentUpdate: { customer: { id: input.customerId }, userErrors: [] } }),
  Metafields({ mfs }) {
    const klant = op(mfs[0].ownerId);
    // Alles of niets, en enkel als niemand het veld intussen wijzigde.
    if (mfs.some((m) => "compareDigest" in m && m.compareDigest !== (klant.velden[m.key]?.versie ?? null))) return { metafieldsSet: { userErrors: [{ field: null, message: "stale", code: "STALE_OBJECT" }] } };
    zetVelden(klant, mfs);
    return { metafieldsSet: { userErrors: [] } };
  },
  Staged: (v) => ({ stagedUploadsCreate: { stagedTargets: v.input.map((_, i) => ({ url: "https://nagebootst.invalid/upload", resourceUrl: `r${i}`, parameters: [] })), userErrors: [] } }),
  FileCreate: (v) => ({ fileCreate: { files: v.files.map((_, i) => ({ id: `f${i}` })), userErrors: [] } }),
};

/* Meer aanvragen tegelijk: elke lees- of schrijfstap op de fiche wacht tot `inVolgorde` ze doorlaat. */
const STAPPEN = ["ZoekOpEmail", "LeesKlant", "MaakKlant", "WerkKlantBij", "Metafields"];
const beurt = () => {
  const t = taak.getStore();
  return t && new Promise((door) => (t.door = door));
};

globalThis.fetch = async (url, init) => {
  const adres = String(url);
  assert.ok(adres.startsWith("https://nagebootst.invalid/"), `onverwacht adres: ${adres}`);
  const ingreep = (naam) => {
    const nr = oproepen.filter((o) => o.naam === naam).length;
    return typeof antwoorden[naam] === "function" ? antwoorden[naam](nr) : antwoorden[naam];
  };
  if (adres.endsWith("/upload")) {
    oproepen.push({ naam: "upload" });
    if (ingreep("upload") === HANGT.niet) await wachtOpLimiet(init.signal);
    return new Response("", { status: ingreep("upload") ?? 201 });
  }
  const { query, variables } = JSON.parse(init.body);
  let naam = query.match(/(?:query|mutation) (\w+)/)[1];
  if (naam === "TagsToevoegen" && variables.tags.includes("opmeting-nieuw")) naam = "Vlag";
  if (naam === "Metafields" && variables.mfs[0].key === "aanvraag_fotos") naam = "Fotolijst";
  if (STAPPEN.includes(naam)) await beurt();
  oproepen.push({ naam, variables });
  const vast = ingreep(naam);
  if (vast === "netwerk") throw new Error("fetch failed");
  const doe = () => (SHOPIFY[naam] ?? SHOPIFY.Metafields)(variables);
  if (Object.values(HANGT).includes(vast)) {
    if (vast === HANGT.gedaan) await doe();
    if (vast === HANGT.later) komtLaatAan = doe;
    await wachtOpLimiet(init.signal);
  }
  const data = vast && vast !== ANTWOORD_WEG ? vast : await doe();
  if (vast === ANTWOORD_WEG) throw new Error("fetch failed");
  return new Response(JSON.stringify({ data }), { status: 200 });
};
console.error = (...a) => meldingen.push(a.join(" "));

const imp = (p) => import(pathToFileURL(path.join(SRC, p)).href);
const { verstuurAanvraag, schrijfIn } = await imp("lib/leads/actions.ts");
const { NIEUWSBRIEF_AAN } = await imp("lib/leads/consent.ts");
const { verstuurFormulier } = await imp("lib/leads/versturen.ts");
const { DUUR_VELD, KENMERKVELD, LOKVELD, MIN_DUUR_MS } = await imp("lib/leads/regels.ts");

/* ---------------- hulp ---------------- */

const BESTAAND = () => [{ id: "k1", email: "geheim@example.com", note: "oude notitie", tags: [], velden: {} }];
function formulier(extra = {}, fotos = []) {
  const fd = new FormData();
  const velden = { soort: "offerte", waarvoor: "gordijnen", voornaam: "Test", naam: "Persoon", email: "geheim@example.com", bericht: "geheim bericht", consent: "on", [DUUR_VELD]: "60000", ...extra };
  for (const [k, v] of Object.entries(velden)) if (v !== null) fd.append(k, v);
  for (const f of fotos) fd.append("fotos", f);
  return fd;
}
const foto = (naam = "foto.jpg", inhoud = "beeld") => new File([inhoud], naam, { type: "image/jpeg" });
const namen = () => oproepen.map((o) => o.naam);
const van = (naam) => oproepen.find((o) => o.naam === naam)?.variables;
const keer = (merk) => klanten.reduce((som, k) => som + (k.note ?? "").split(merk).length - 1, 0);
const laatste = (id = "k1") => op(id).velden.laatste_aanvraag.waarde;
/** Een fout zoals de klant ze moet zien: een tekst onder het formulier, en één melding zonder persoonsgegevens. */
function isFout(r, aantalMeldingen = 1) {
  assert.equal(r.status, "fout");
  assert.ok(r.message, "geen tekst voor de klant");
  assert.equal(meldingen.length, aantalMeldingen);
  assert.doesNotMatch(meldingen.join(), /geheim|Persoon/);
}
let nr = 0;
const nieuwIp = () => `10.0.${(++nr >> 8) & 255}.${nr & 255}`; // elk scenario een eigen bezoeker: de limiet speelt niet mee
function begin(shopify = {}, bestaand = []) {
  antwoorden = shopify;
  klanten = bestaand;
  oproepen = [];
  meldingen = [];
}
async function stuur(actie, fd, shopify, bestaand) {
  begin(shopify, bestaand);
  wereld.ip = nieuwIp();
  return actie({ status: "leeg" }, fd);
}
/** Nog een verzending in dezelfde winkel. */
const daarna = (actie, fd, shopify = {}) => ((antwoorden = shopify), (oproepen = []), (meldingen = []), (wereld.ip = nieuwIp()), actie({ status: "leeg" }, fd));
let geslaagd = 0;
async function test(naam, doe) {
  try {
    await doe();
    geslaagd++;
    console.log(`  ✓ ${naam}`);
  } catch (e) {
    console.log(`  ✗ ${naam}\n    ${e.message}`);
    process.exitCode = 1;
  }
}

/* ---------------- FORM-01: nooit succes zonder opslag ---------------- */

const SPAM = {
  "te snel": { [DUUR_VELD]: String(MIN_DUUR_MS - 1) },
  "zonder duur": { [DUUR_VELD]: null },
  "met een oud tijdstip _t (pagina van vóór deze versie)": { [DUUR_VELD]: null, _t: String(Date.now() - 60000) },
  "met een onleesbare duur": { [DUUR_VELD]: "NaN" },
  "met een negatieve duur": { [DUUR_VELD]: "-90000" },
  "met het lokveld ingevuld": { [LOKVELD]: "x" },
};
for (const [soort, actie] of [["aanvraag", verstuurAanvraag], ["nieuwsbrief", schrijfIn]]) {
  for (const [geval, extra] of Object.entries(SPAM)) {
    await test(`${soort} ${geval}: fout met telefoonnummer, melding zonder persoonsgegevens`, async () => {
      const r = await stuur(actie, formulier(extra));
      isFout(r);
      assert.match(r.message.replace(/\u00a0/g, " "), /054 33 73 52/);
      assert.deepEqual(namen(), []);
    });
  }
}
await test("aanvraag met een geldige duur wordt bewaard", async () => {
  assert.deepEqual(await stuur(verstuurAanvraag, formulier({ [DUUR_VELD]: String(MIN_DUUR_MS) })), { status: "ok" });
  assert.deepEqual(namen(), ["ZoekOpEmail", "MaakKlant", "Vlag"]);
  assert.deepEqual(meldingen, []);
});
for (const [soort, actie] of [["aanvraag", verstuurAanvraag], ["nieuwsbrief", schrijfIn]]) {
  for (const [geval, MaakKlant] of Object.entries({
    "zonder verbinding": "netwerk",
    "geweigerd door Shopify": geweigerd("customerCreate", { customer: null }),
    "klant én een fout in het antwoord": geweigerd("customerCreate", { customer: { id: "k9" } }),
    "leeg antwoord": { customerCreate: { customer: null, userErrors: [] } },
    "adres bezet, maar niet te vinden": { customerCreate: { customer: null, userErrors: [{ field: ["email"], message: "Email has already been taken" }] } },
  })) {
    await test(`${soort}, nieuwe klant niet bewaard, ${geval}: fout`, async () => isFout(await stuur(actie, formulier(), { MaakKlant })));
  }
}
for (const [geval, shopify] of Object.entries({
  "zoeken zonder verbinding": { ZoekOpEmail: "netwerk" },
  "lijst geweigerd": { Metafields: geweigerd("metafieldsSet") },
  "lijst zonder antwoord": { Metafields: { metafieldsSet: null } },
  "lijst telkens verouderd": { Metafields: { metafieldsSet: { userErrors: [{ field: null, message: "stale", code: "STALE_OBJECT" }] } } },
  "notitie zonder verbinding": { WerkKlantBij: "netwerk" },
  "notitie geweigerd": { WerkKlantBij: geweigerd("customerUpdate", { customer: null }) },
  "notitie geweigerd, met een klant in het antwoord": { WerkKlantBij: geweigerd("customerUpdate", { customer: { id: "k1", note: null, lijst: null } }) },
  "notitie zonder klant in het antwoord": { WerkKlantBij: { customerUpdate: { customer: null, userErrors: [] } } },
})) {
  await test(`aanvraag, bestaande klant niet bewaard, ${geval}: fout`, async () => {
    isFout(await stuur(verstuurAanvraag, formulier(), shopify, BESTAAND()));
    assert.ok(oproepen.length < 20, "blijft proberen");
    assert.ok(!namen().includes("Vlag"));
  });
}
await test("notitie wordt telkens overschreven door iets anders: na een aantal pogingen een fout", async () => {
  isFout(await stuur(verstuurAanvraag, formulier(), { WerkKlantBij: () => ({ customerUpdate: { customer: { ...fiche(op("k1")), note: "iets anders" }, userErrors: [] } }) }, BESTAAND()));
});
await test("aanvraag met ongeldige velden: fout per veld, niets bewaard", async () => {
  const r = await stuur(verstuurAanvraag, formulier({ email: "geen-adres", consent: null }));
  assert.equal(r.status, "fout");
  assert.deepEqual(Object.keys(r.velden).sort(), ["consent", "email"]);
  assert.deepEqual(namen(), []);
});
await test("nieuwsbrief met een ongeldig adres: fout bij het veld, niets bewaard", async () => {
  const r = await stuur(schrijfIn, formulier({ email: "geen-adres" }));
  assert.equal(r.status, "fout");
  assert.ok(r.velden.email);
  assert.deepEqual(namen(), []);
});
for (const [soort, actie] of [["aanvraag", verstuurAanvraag], ["nieuwsbrief", schrijfIn]]) {
  await test(`${soort}, zesde keer binnen het kwartier: fout, niet bewaard`, async () => {
    begin();
    wereld.ip = nieuwIp();
    for (let i = 0; i < 5; i++) assert.equal((await actie({ status: "leeg" }, formulier({ email: `a${i}@example.com` }))).status, "ok");
    isFout(await actie({ status: "leeg" }, formulier({ email: "a5@example.com" })), 0);
    assert.equal(klanten.length, 5);
  });
}
await test("de browser wacht de minimumtijd zelf af, ook als de klok van het toestel verkeerd staat", async () => {
  const echt = Date.now;
  Date.now = () => echt() + 5 * 60_000;
  try {
    let duur;
    const begin = performance.now();
    const r = await verstuurFormulier(async (_, fd) => ((duur = Number(fd.get(DUUR_VELD))), { status: "ok" }), new FormData(), performance.now() - 2300);
    assert.equal(r.status, "ok");
    assert.ok(performance.now() - begin >= 190, "niet gewacht");
    assert.ok(duur >= MIN_DUUR_MS && duur < MIN_DUUR_MS + 2000, `duur ${duur}`);
  } finally {
    Date.now = echt;
  }
});
await test("zonder verbinding of na een nieuwe build: een melding, geen uitzondering", async () => {
  const gooi = (naam) => async () => {
    throw Object.assign(new Error("x"), { name: naam });
  };
  const weg = await verstuurFormulier(gooi("TypeError"), new FormData(), -60000);
  const oud = await verstuurFormulier(gooi("UnrecognizedActionError"), new FormData(), -60000);
  assert.equal(weg.status, "fout");
  assert.equal(oud.status, "fout");
  assert.match(weg.message, /Probeer het opnieuw/);
  assert.match(oud.message, /herlaad de pagina/);
  assert.doesNotMatch(oud.message, /Probeer het opnieuw/);
});

/* ---------------- FORM-04: foto's en de opvolgvlag ---------------- */

const DRIE = [foto("a.jpg"), foto("b.jpg"), foto("c.jpg")];
await test("alle foto's aangekomen: gewoon ok", async () => {
  assert.deepEqual(await stuur(verstuurAanvraag, formulier({}, DRIE)), { status: "ok" });
  assert.deepEqual(meldingen, []);
});
for (const [geval, shopify, aangekomen] of [
  ["upload geweigerd", { upload: () => 403 }, 0],
  ["één upload van de drie geweigerd", { upload: (n) => (n === 2 ? 403 : 201) }, 2],
  ["klaarzetten geweigerd", { Staged: geweigerd("stagedUploadsCreate", { stagedTargets: [] }) }, 0],
  ["bewaren geweigerd", { FileCreate: geweigerd("fileCreate", { files: [] }) }, 0],
  ["koppelen geweigerd", { Fotolijst: geweigerd("metafieldsSet") }, 0],
  ["geen verbinding", { FileCreate: "netwerk" }, 0],
]) {
  await test(`foto's, ${geval}: aanvraag bewaard, klant en winkel weten het`, async () => {
    const r = await stuur(verstuurAanvraag, formulier({}, DRIE), shopify);
    assert.deepEqual(r, { status: "ok", fotos: { verstuurd: 3, aangekomen } });
    for (const tekst of [op("k1").note, laatste()]) {
      assert.match(tekst, new RegExp(`^LET OP \\(\\w{8}\\): ${aangekomen} van de 3 foto's`));
      assert.match(tekst, /geheim bericht/); // de aanvraag zelf blijft staan
    }
    assert.equal(meldingen.length, 1);
    assert.equal(namen().at(-1), "Vlag"); // de mail naar de winkel vertrekt als laatste
  });
}
await test("een leeg bestand telt als verloren", async () => {
  assert.deepEqual(await stuur(verstuurAanvraag, formulier({}, [foto(), foto("leeg.jpg", "")])), { status: "ok", fotos: { verstuurd: 2, aangekomen: 1 } });
});
await test("bestaande klant: de oude notitie blijft staan als er foto's ontbreken", async () => {
  await stuur(verstuurAanvraag, formulier({}, DRIE), { upload: () => 403 }, BESTAAND());
  assert.match(op("k1").note, /^LET OP[^]*geheim bericht[^]*oude notitie$/);
});
await test("opvolgvlag geweigerd: nieuwe poging, dan een melding", async () => {
  assert.equal((await stuur(verstuurAanvraag, formulier(), { Vlag: geweigerd("tagsAdd") })).status, "ok");
  assert.equal(namen().filter((n) => n === "Vlag").length, 2);
  assert.equal(meldingen.length, 1);
});
await test("opvolgvlag lukt bij de tweede poging: geen melding", async () => {
  await stuur(verstuurAanvraag, formulier(), { Vlag: (n) => (n === 1 ? geweigerd("tagsAdd") : undefined) });
  assert.deepEqual(meldingen, []);
});

/* ---------------- FORM-05: ingeschreven is ingeschreven ---------------- */

await test("nieuwsbrief uit: een gewone aanvraag bewaart geen weigering die nooit gevraagd is", async () => {
  await stuur(verstuurAanvraag, formulier());
  const sleutels = van("MaakKlant").input.metafields.map((m) => m.key);
  assert.equal(sleutels.includes("consent_marketing_tekst"), NIEUWSBRIEF_AAN);
  for (const s of ["consent_service_tekst", "consent_bron", "consent_tijdstip"]) assert.ok(sleutels.includes(s), s);
});
await test("nieuwsbrief, nieuwe klant", async () => {
  assert.deepEqual(await stuur(schrijfIn, formulier()), { status: "ok" });
  assert.equal(van("MaakKlant").input.emailMarketingConsent.marketingState, "SUBSCRIBED");
});
await test("nieuwsbrief, bestaande klant: de toestemming wordt gezet", async () => {
  assert.deepEqual(await stuur(schrijfIn, formulier(), {}, BESTAAND()), { status: "ok" });
  assert.equal(van("ConsentBijwerken").input.emailMarketingConsent.marketingState, "SUBSCRIBED");
});
for (const [geval, antwoord] of Object.entries({ geweigerd: geweigerd("customerEmailMarketingConsentUpdate", { customer: null }), "zonder klant in het antwoord": { customerEmailMarketingConsentUpdate: { customer: null, userErrors: [] } }, "zonder verbinding": "netwerk" })) {
  await test(`nieuwsbrief, toestemming ${geval}: fout en een melding`, async () => {
    assert.equal((await stuur(schrijfIn, formulier(), { ConsentBijwerken: antwoord }, BESTAAND())).status, "fout");
    assert.equal(meldingen.length, 1);
  });
}
await test("nieuwsbrief, enkel de tag mislukt: ingeschreven, met een melding", async () => {
  assert.equal((await stuur(schrijfIn, formulier(), { TagsToevoegen: geweigerd("tagsAdd") }, BESTAAND())).status, "ok");
  assert.equal(meldingen.length, 1);
});
await test("nieuwsbrief, adres intussen bezet: opnieuw zoeken en de toestemming zetten", async () => {
  assert.equal((await stuur(schrijfIn, formulier(), { ZoekOpEmail: (n) => (n === 1 ? { customerByIdentifier: null } : undefined) }, BESTAAND())).status, "ok");
  assert.equal(op("k1").emailMarketingConsent.marketingState, "SUBSCRIBED");
});

/* ---------------- FORM-12: bewaard is bewaard ---------------- */

await test("bestaande klant: aanvraag bewaard, tags en toestemming mislukken: ok, met meldingen en opvolgvlag", async () => {
  const r = await stuur(verstuurAanvraag, formulier({ marketing: "on" }), { TagsToevoegen: "netwerk", ConsentBijwerken: geweigerd("customerEmailMarketingConsentUpdate", { customer: null }) }, BESTAAND());
  assert.deepEqual(r, { status: "ok" });
  assert.equal(meldingen.length, 2);
  assert.equal(namen().at(-1), "Vlag");
});
await test("catalogus antwoordt niet: aanvraag bewaard met de verwijzing naar het product", async () => {
  wereld.catalogusStuk = true;
  try {
    assert.equal((await stuur(verstuurAanvraag, formulier({ product: "vinyl-x|123" }))).status, "ok");
    assert.match(van("MaakKlant").input.note, /vinyl-x\|123/);
    assert.equal(meldingen.length, 1);
  } finally {
    wereld.catalogusStuk = false;
  }
});
await test("telefoonnummer al bij een andere klant: aparte fiche zonder dat nummer", async () => {
  const ander = { id: "k1", email: "ander@example.com", phone: "+3254337352", note: "van iemand anders", tags: [], velden: {} };
  assert.equal((await stuur(verstuurAanvraag, formulier({ telefoon: "054 33 73 52" }), {}, [ander])).status, "ok");
  assert.equal(klanten.length, 2);
  assert.equal(ander.note, "van iemand anders");
  assert.match(op("k2").note, /Telefoon: 054 33 73 52/);
});

/* ---------------- NAZ-01: geen aanvraag verdwijnt ---------------- */

/**
 * Laat de aanvragen tegelijk lopen, met `kies(n)` als keuze welke van de n wachtende stappen eerst mag.
 * Schrijven en teruglezen van de notitie zijn aparte stappen: daartussen kan een andere aanvraag komen.
 */
async function inVolgorde(aanvragen, kies) {
  const lopend = aanvragen.map((doe) => {
    const t = { klaar: false };
    taak.run(t, doe).then((r) => ((t.uit = r), (t.klaar = true)), (e) => ((t.uit = e), (t.klaar = true)));
    return t;
  });
  for (;;) {
    while (!lopend.every((t) => t.klaar || t.door)) await new Promise(setImmediate);
    const wachtend = lopend.filter((t) => t.door);
    if (!wachtend.length) return lopend.map((t) => t.uit);
    const t = wachtend[kies(wachtend.length)];
    const door = t.door;
    t.door = undefined;
    door();
  }
}
/** Elke mogelijke volgorde één keer. */
async function alleVolgordes(proef) {
  let pad = [];
  for (let aantal = 1; ; aantal++) {
    const keuzes = [];
    await proef((n) => {
      const k = pad[keuzes.length] ?? 0;
      keuzes.push([k, n]);
      return k;
    });
    while (keuzes.length && keuzes.at(-1)[0] + 1 >= keuzes.at(-1)[1]) keuzes.pop();
    if (!keuzes.length) return aantal;
    pad = [...keuzes.slice(0, -1).map(([k]) => k), keuzes.at(-1)[0] + 1];
  }
}
const LETTERS = ["A", "B", "C"];
async function samen(kies, { aantal = 2, bestaand = true, fotoverlies = false }) {
  begin(fotoverlies ? { upload: 403 } : {}, bestaand ? BESTAAND() : []);
  const uit = await inVolgorde(
    LETTERS.slice(0, aantal).map((l, i) => () => ((wereld.ip = nieuwIp()), verstuurAanvraag({ status: "leeg" }, formulier({ bericht: `MERK-${l}` }, fotoverlies && i === 0 ? DRIE : [])))),
    kies,
  );
  assert.equal(klanten.length, 1);
  for (const [i, l] of LETTERS.slice(0, aantal).entries()) {
    assert.equal(uit[i].status, "ok", uit[i].stack);
    assert.equal(keer(`MERK-${l}`), 1, `MERK-${l} staat ${keer(`MERK-${l}`)} keer in de notitie`);
  }
  if (bestaand) assert.match(op("k1").note, /oude notitie$/);
  if (fotoverlies) {
    // De waarschuwing staat vlak boven de aanvraag waarvan de foto's ontbreken.
    assert.equal(keer("LET OP"), 1);
    assert.match(op("k1").note.split("————————").find((x) => x.includes("LET OP")), /MERK-A/);
  }
  const lijst = JSON.parse(op("k1").velden.aanvragen.waarde);
  assert.ok(laatste().includes(`[${lijst[0].nr}]`), "laatste_aanvraag is niet de laatste");
}
/** Willekeurige volgordes met een vast zaad: elke keer dezelfde. */
async function enkeleVolgordes(aantal, proef) {
  let zaad = 1;
  const kies = (n) => (zaad = (zaad * 48271) % 2147483647) % n;
  for (let i = 0; i < aantal; i++) await proef(kies, i);
  return aantal;
}
const ALLES = process.env.ALLES === "1";
for (const [naam, o] of [
  ["twee aanvragen tegelijk, bestaande klant", {}],
  ["twee aanvragen tegelijk, nieuwe klant", { bestaand: false }],
  ["foto's van de eerste gaan verloren terwijl een tweede binnenkomt", { fotoverlies: true, veel: true }],
  ["idem bij een nieuwe klant", { fotoverlies: true, bestaand: false }],
]) {
  await test(`${naam}: allebei bewaard, in ${o.veel && !ALLES ? "500 willekeurige volgordes" : "elke volgorde"}`, async () => {
    const n = await (o.veel && !ALLES ? enkeleVolgordes(500, (kies) => samen(kies, o)) : alleVolgordes((kies) => samen(kies, o)));
    console.log(`    ${n} volgordes`);
    assert.ok(n > 1, "de aanvragen liepen niet door elkaar");
  });
}
await test("drie aanvragen tegelijk, de eerste verliest haar foto's: alle drie bewaard, in willekeurige volgordes", async () => {
  await enkeleVolgordes(ALLES ? 5000 : 500, (kies, i) => samen(kies, { aantal: 3, fotoverlies: true, bestaand: i % 2 === 0 }));
});
await test("gewone aanvraag van een bestaande klant: één oproep meer dan zonder deze beveiliging", async () => {
  await stuur(verstuurAanvraag, formulier(), {}, BESTAAND());
  assert.deepEqual(namen(), ["ZoekOpEmail", "Metafields", "WerkKlantBij", "TagsToevoegen", "Vlag"]);
});
await test("wat de winkel zelf in de notitie schreef, blijft staan bij een volgende aanvraag", async () => {
  await stuur(verstuurAanvraag, formulier({ bericht: "MERK-A" }));
  op("k1").note = `Gebeld op maandag.\n\n${op("k1").note}\nKomt langs.`;
  assert.equal((await daarna(verstuurAanvraag, formulier({ bericht: "MERK-B" }))).status, "ok");
  assert.match(op("k1").note, /MERK-B[^]*Gebeld op maandag[^]*MERK-A[^]*Komt langs/);
});
await test("drie lange berichten na elkaar: de nieuwste bovenaan, hoogstens 5.000 tekens", async () => {
  begin();
  for (const l of LETTERS) assert.equal((await daarna(verstuurAanvraag, formulier({ bericht: `MERK-${l} ${"x".repeat(2900)}` }))).status, "ok");
  assert.ok(op("k1").note.length <= 5000);
  assert.match(op("k1").note, /MERK-C[^]*MERK-B/);
  assert.equal(JSON.parse(op("k1").velden.aanvragen.waarde).length, 3); // volledig bewaard in het klantveld
});

/* ---------------- RT-36: de tekst van de winkel wijkt niet voor aanvragen ---------------- */

const opNotitie = (note) => [{ ...BESTAAND()[0], note }];
await test("volle notitie: de oudste aanvraag wijkt, wat de winkel onder, tussen en boven de aanvragen schreef, blijft", async () => {
  await stuur(verstuurAanvraag, formulier({ bericht: `MERK-A ${"a".repeat(1500)}` }), {}, opNotitie("Leveradres: Kerkstraat 1"));
  op("k1").note = `Gebeld op maandag.\n\n${op("k1").note.replace("\n\n————————", "\nKomt langs.\n\n————————")}`;
  for (const l of ["B", "C", "D", "E"]) {
    assert.equal((await daarna(verstuurAanvraag, formulier({ bericht: `MERK-${l} ${l.repeat(1500)}` }))).status, "ok");
    assert.ok(op("k1").note.length <= 5000);
    assert.deepEqual(meldingen, []);
  }
  assert.match(op("k1").note, /MERK-E E{1500}[^]*MERK-D D{1500}[^]*Gebeld op maandag\.\nKomt langs\.[^]*Leveradres: Kerkstraat 1$/);
  assert.deepEqual([keer("MERK-A"), keer("MERK-B")], [0, 0]);
});
await test("volle notitie: een aanvraag die nog deels past, wordt ingekort mét vermelding", async () => {
  begin({}, opNotitie("Leveradres: Kerkstraat 1"));
  for (const l of ["A", "B"]) await daarna(verstuurAanvraag, formulier({ bericht: `MERK-${l} ${l.repeat(2900)}` }));
  assert.match(op("k1").note, /MERK-B B{2900}[^]*MERK-A A+\n\[Ingekort: er was geen plaats meer in deze notitie\.\]\n\n————————\n\nLeveradres: Kerkstraat 1$/);
  assert.equal(op("k1").note.length, 5000);
});
await test("oude aanvragen zonder nummer wijken ook", async () => {
  const oud = `Offerteaanvraag via de website — 1/12/2026, 10:00:00\nNaam: An\n\nBericht: OUD ${"o".repeat(4000)}\n\nPagina: /contact`;
  await stuur(verstuurAanvraag, formulier({ bericht: `MERK-A ${"a".repeat(2900)}` }), {}, opNotitie(`${oud}\n\n————————\n\nLeveradres: Kerkstraat 1`));
  assert.match(op("k1").note, /MERK-A a{2900}[^]*OUD o+\n\[Ingekort: [^]*Leveradres: Kerkstraat 1$/);
});
await test("lange tekst van de winkel: de nieuwe aanvraag wordt ingekort, niet de tekst", async () => {
  const winkel = `W1 ${"w".repeat(3500)} W2`;
  await stuur(verstuurAanvraag, formulier({ bericht: `MERK-A ${"a".repeat(2900)}` }), {}, opNotitie(winkel));
  assert.ok(op("k1").note.endsWith(winkel));
  assert.match(op("k1").note, /MERK-A a+\n\[Ingekort\. De volledige aanvraag staat bij het klantveld "laatste_aanvraag"\.\]/);
  assert.deepEqual(meldingen, []);
});
await test("tekst van de winkel alleen al te lang: één melding, zonder de tekst zelf", async () => {
  const r = await stuur(verstuurAanvraag, formulier({ bericht: "MERK-A" }), {}, opNotitie(`WINKEL ${"w".repeat(4990)}`));
  assert.equal(r.status, "ok");
  assert.equal(op("k1").note.length, 5000);
  assert.deepEqual([keer("MERK-A"), meldingen.length], [1, 1]);
  assert.match(meldingen[0], /notitie is vol[^]*"klant":"k1"/);
  assert.doesNotMatch(meldingen[0], /WINKEL|www/);
});
await test("300 toevallige reeksen: nooit boven 5.000 tekens, de nieuwste bovenaan, elke zin van de winkel blijft", async () => {
  let zaad = 7;
  const tot = (n) => (zaad = (zaad * 48271) % 2147483647) % n;
  for (let reeks = 0; reeks < 300; reeks++) {
    begin({}, opNotitie("ZIN-0."));
    const zinnen = ["ZIN-0."];
    for (let i = 1; i <= 6; i++) {
      const merk = `MERK-${reeks}-${i}`;
      assert.equal((await daarna(verstuurAanvraag, formulier({ bericht: `${merk} ${"x".repeat(tot(2900))}` }))).status, "ok", `reeks ${reeks}`);
      const { note } = op("k1");
      assert.ok(note.length <= 5000 && note.indexOf(merk) >= 0 && note.indexOf(merk) < 400, `reeks ${reeks}: ${merk}`);
      for (const z of zinnen) assert.equal(keer(z), 1, `reeks ${reeks}: ${z}`);
      if (tot(2)) {
        const zin = `ZIN-${i}.`;
        zinnen.push(zin);
        op("k1").note = tot(2) ? `${note}\n${zin}` : note.replace(/^(Pagina: .*)$/m, `$1\n${zin}`);
      }
    }
  }
});

/* ---------------- NAZ-05: het antwoord viel weg en de klant verstuurt opnieuw ---------------- */

for (const [geval, stap, bestaand] of [["nieuwe klant", "MaakKlant", []], ["bestaande klant, na de lijst", "Metafields", BESTAAND()], ["bestaande klant, na de notitie", "WerkKlantBij", BESTAAND()]]) {
  await test(`antwoord weg, ${geval}: na een nieuwe poging één keer bewaard`, async () => {
    const zelfde = () => formulier({ bericht: "MERK-A", [KENMERKVELD]: "f1" });
    isFout(await stuur(verstuurAanvraag, zelfde(), { [stap]: ANTWOORD_WEG }, bestaand));
    assert.deepEqual(await daarna(verstuurAanvraag, zelfde()), { status: "ok" });
    assert.equal(keer("MERK-A"), 1);
    assert.equal(JSON.parse(op("k1").velden.aanvragen.waarde).length, 1);
    assert.equal(klanten.length, 1);
    assert.equal(namen().at(-1), "Vlag"); // de winkel krijgt haar mail
  });
}
await test("zelfde formulier met een ander bericht, of hetzelfde bericht uit een nieuw formulier: wel bewaard", async () => {
  await stuur(verstuurAanvraag, formulier({ bericht: "MERK-A", [KENMERKVELD]: "f1" }));
  await daarna(verstuurAanvraag, formulier({ bericht: "MERK-B", [KENMERKVELD]: "f1" }));
  await daarna(verstuurAanvraag, formulier({ bericht: "MERK-B", [KENMERKVELD]: "f2" }));
  assert.deepEqual([keer("MERK-A"), keer("MERK-B")], [1, 2]);
});

/* ---------------- NAZ-11: Shopify antwoordt niet ---------------- */

for (const [geval, stap, bestaand] of [
  ["zoeken", "ZoekOpEmail", () => []],
  ["nieuwe klant", "MaakKlant", () => []],
  ["bestaande klant, lijst", "Metafields", BESTAAND],
  ["bestaande klant, notitie", "WerkKlantBij", BESTAAND],
]) {
  for (const hangt of Object.values(HANGT)) {
    await test(`Shopify ${hangt}, ${geval}: gewone foutmelding, en na een nieuwe poging één keer bewaard`, async () => {
      const zelfde = () => formulier({ bericht: "MERK-A", [KENMERKVELD]: "f1" });
      isFout(await stuur(verstuurAanvraag, zelfde(), { [stap]: hangt }, bestaand()));
      assert.match(meldingen[0], /niet binnen 15 seconden/);
      assert.deepEqual(await daarna(verstuurAanvraag, zelfde()), { status: "ok" });
      if (hangt === HANGT.later) await komtLaatAan(); // pas na de nieuwe poging
      assert.equal(klanten.length, 1);
      assert.equal(keer("MERK-A"), 1);
      assert.equal(JSON.parse(op("k1").velden.aanvragen.waarde).length, 1);
      if (bestaand().length) assert.match(op("k1").note, /oude notitie$/);
    });
  }
}
await test("Shopify antwoordt niet meer na het bewaren: toch ok, met meldingen", async () => {
  const r = await stuur(verstuurAanvraag, formulier({ marketing: "on" }, DRIE), { TagsToevoegen: HANGT.niet, ConsentBijwerken: HANGT.niet, Staged: HANGT.niet, LeesKlant: HANGT.niet, Vlag: HANGT.niet }, BESTAAND());
  assert.deepEqual(r, { status: "ok", fotos: { verstuurd: 3, aangekomen: 0 } });
  assert.equal(meldingen.length, 5);
});
await test("opslag van foto's antwoordt niet: één keer wachten, niet voor elke foto", async () => {
  const r = await stuur(verstuurAanvraag, formulier({}, DRIE), { upload: HANGT.niet });
  assert.deepEqual(r, { status: "ok", fotos: { verstuurd: 3, aangekomen: 0 } });
  assert.equal(namen().filter((n) => n === "upload").length, 1);
});
await test("nieuwsbrief, Shopify antwoordt niet: fout", async () => isFout(await stuur(schrijfIn, formulier(), { MaakKlant: HANGT.niet })));
await test("aanmelden bij Shopify antwoordt niet: fout", async () => {
  const token = process.env.SHOPIFY_ADMIN_API_TOKEN;
  const echteFetch = globalThis.fetch;
  delete process.env.SHOPIFY_ADMIN_API_TOKEN;
  Object.assign(process.env, { SHOPIFY_CLIENT_ID: "x", SHOPIFY_CLIENT_SECRET: "x" });
  globalThis.fetch = (url, init) => (assert.match(String(url), /^https:\/\/nagebootst\.invalid\/admin\/oauth/), wachtOpLimiet(init.signal));
  try {
    isFout(await stuur(verstuurAanvraag, formulier()));
  } finally {
    globalThis.fetch = echteFetch;
    process.env.SHOPIFY_ADMIN_API_TOKEN = token;
  }
});
await test("de grenzen: 15 seconden per oproep, 20 per foto", () => assert.deepEqual([...new Set(limieten)].sort(), [15_000, 20_000]));

/* ---------------- NAZ-09: het klantveld met de hand gewijzigd, en de grens van 7 dagen ---------------- */

const DAG = 86_400_000;
const item = (nr, dagen, tekst, extra = {}) => ({ nr, tijdstip: new Date(Date.now() - dagen * DAG).toISOString(), tekst, ...extra });
const metLijst = (waarde) => [{ ...BESTAAND()[0], velden: { aanvragen: { waarde: typeof waarde === "string" ? waarde : JSON.stringify(waarde), versie: "v0" } } }];
const inVeld = () => JSON.parse(op("k1").velden.aanvragen.waarde).map((a) => a.nr);
const GOED = item("aaaaaaaa", 1, "eerste aanvraag [aaaaaaaa]");
// `hersteld`: de tekst is nog leesbaar, dus de aanvraag blijft, met het tijdstip van nu (NAZ-12).
for (const [geval, waarde, onleesbaar, blijft = true, hersteld = false] of [
  ["null", [null, GOED], 1],
  ["losse tekst en een getal", ["tekst", 7, GOED], 2],
  ["zonder nr", [{ ...GOED, nr: undefined }, GOED], 1],
  ["met een leeg nr", [{ ...GOED, nr: "" }, GOED], 1],
  ["zonder tekst", [item("bbbbbbbb", 1), GOED], 1],
  ["met een tekst zonder haar nummer", [item("bbbbbbbb", 1, "HERHAALD"), GOED], 1],
  ["zonder tijdstip", [{ ...item("bbbbbbbb", 1, "x [bbbbbbbb]"), tijdstip: undefined }, GOED], 1, true, true],
  ["met een onleesbaar tijdstip", [{ ...item("bbbbbbbb", 1, "x [bbbbbbbb]"), tijdstip: "gisteren" }, GOED], 1, true, true],
  ["met een foute waarschuwing", [item("bbbbbbbb", 1, "x [bbbbbbbb]", { letOp: 5 }), GOED], 1, true, true],
  ["een object in plaats van een lijst", { a: 1 }, 1, false],
  ["geen json", "[{", 1, false],
]) {
  await test(`klantveld met de hand gewijzigd, ${geval}: aanvraag bewaard, de rest blijft, één melding`, async () => {
    const r = await stuur(verstuurAanvraag, formulier({ bericht: "MERK-A" }), {}, metLijst(waarde));
    assert.deepEqual(r, { status: "ok" });
    assert.doesNotMatch(op("k1").note, /undefined|null|\[\]/);
    assert.deepEqual([keer("MERK-A"), keer("eerste aanvraag"), keer("oude notitie")], [1, blijft ? 1 : 0, 1]);
    assert.equal(inVeld().length, blijft ? (hersteld ? 3 : 2) : 1);
    assert.equal(keer("x [bbbbbbbb]"), hersteld ? 1 : 0);
    assert.equal(meldingen.length, 1);
    assert.match(meldingen[0], new RegExp(`brunic\\.aanvragen.*"klant":"k1","onleesbaar":${onleesbaar}\\b`));
    assert.doesNotMatch(meldingen[0], /geheim|MERK|eerste aanvraag/);
    await daarna(verstuurAanvraag, formulier({ bericht: "MERK-B" }));
    assert.deepEqual(meldingen, []); // hersteld
  });
}
await test("aanvraag uit het klantveld gehaald terwijl de foto's mislukken: bewaard, met een melding dat de waarschuwing ontbreekt", async () => {
  const leeg = () => ((op("k1").velden.aanvragen.waarde = "[]"), 403);
  const r = await stuur(verstuurAanvraag, formulier({}, DRIE), { upload: leeg }, BESTAAND());
  assert.equal(r.status, "ok");
  assert.equal(meldingen.length, 2);
  assert.match(meldingen[1], /staat niet meer in het klantveld/);
});
await test("grens van 7 dagen: een gewiste aanvraag van net geen 7 dagen komt terug in de notitie, een oudere niet", async () => {
  const uur = 1 / 24;
  await stuur(verstuurAanvraag, formulier({ bericht: "MERK-A" }), {}, metLijst([item("aaaaaaaa", 7 - uur, "JONG [aaaaaaaa]"), item("bbbbbbbb", 7 + uur, "OUD [bbbbbbbb]")]));
  assert.deepEqual([keer("MERK-A"), keer("JONG"), keer("OUD")], [1, 1, 0]);
  assert.equal(inVeld().length, 2);
  assert.ok(!inVeld().includes("bbbbbbbb"));
  assert.deepEqual(meldingen, []); // te oud is niet onleesbaar
});
await test("elfde aanvraag in een week: het veld houdt er 10, de notitie alle elf", async () => {
  begin();
  for (let i = 10; i <= 20; i++) await daarna(verstuurAanvraag, formulier({ bericht: `MERK-${i}` }));
  assert.equal(inVeld().length, 10);
  for (let i = 10; i <= 20; i++) assert.equal(keer(`MERK-${i}`), 1);
});

/* ---------------- NAZ-08: wel in het klantveld, niet in de notitie ---------------- */

await test("valt een aanvraag uit na het schrijven van de notitie, dan zegt haar melding waar de winkel moet kijken", async () => {
  const lijst = [item("aaaaaaaa", 0, "al bevestigd [aaaaaaaa]")];
  isFout(await stuur(verstuurAanvraag, formulier(), { WerkKlantBij: ANTWOORD_WEG }, metLijst(lijst)));
  assert.match(meldingen[0], /Bij klant k1 is de notitie mogelijk onvolledig[^]*brunic\.aanvragen/);
});

/* ---------------- NAZ-06 en dry-run ---------------- */

await test("een lang bericht met veel regels, zoals de browser het stuurt (CRLF): de laatste regel is bewaard", async () => {
  const bericht = `${"een regel tekst\r\n".repeat(180)}LAATSTE-REGEL`;
  assert.ok(bericht.length > 3000 && bericht.replaceAll("\r", "").length <= 3000);
  await stuur(verstuurAanvraag, formulier({ bericht }));
  assert.equal(keer("LAATSTE-REGEL"), 1);
});
await test("dry-run: ok en in het log, niets naar Shopify", async () => {
  process.env.LEADS_DRYRUN = "1";
  const { verstuurAanvraag: droog, schrijfIn: droogIn } = await import(`${pathToFileURL(path.join(SRC, "lib/leads/actions.ts")).href}?droog`);
  delete process.env.LEADS_DRYRUN;
  const log = console.log;
  let gelogd = "";
  console.log = (x) => (gelogd += x);
  try {
    assert.deepEqual(await stuur(droog, formulier({}, [foto(), foto("leeg.jpg", "")])), { status: "ok", fotos: { verstuurd: 2, aangekomen: 1 } });
    assert.deepEqual(await stuur(droogIn, formulier()), { status: "ok" });
  } finally {
    console.log = log;
  }
  assert.match(gelogd, /geheim bericht[^]*DRY-RUN — geheim@example\.com/);
  assert.deepEqual(namen(), []);
});

console.log(`\n${geslaagd} tests geslaagd${process.exitCode ? ", met fouten" : ""}`);
