import { levertarieven } from "@/lib/inhoud/verzending";
import { SITE } from "@/lib/site/config";
import { LEVERTIJD_ZIN } from "@/lib/site/teksten";
import { bedragInZin, type Levertarieven } from "@/lib/site/verzending";

/** De leverkost in één zin, met dezelfde bedragen als de tabel, de mand en de kassa. */
export const leverkostZin = (t: Levertarieven) =>
  `In België is de levering gratis vanaf ${bedragInZin(t.vanaf)}. Daaronder betaalt u ${bedragInZin(t.licht)} voor behang en vloerkleden, en ${bedragInZin(t.zwaar)} voor vinyl, vasttapijt en stof.`;

/** Begin van /info/levering: wat het kost, wanneer het komt en waar. */
export async function Leveringsoverzicht() {
  const t = await levertarieven();
  const onder = `onder ${bedragInZin(t.vanaf)}`;
  const rijen: [string, string][] = [
    [`Behang en vloerkleden, ${onder}`, bedragInZin(t.licht)],
    [`Vinyl, vasttapijt, stof en de rest, ${onder}`, bedragInZin(t.zwaar)],
    [`Van beide soorten samen, ${onder}`, `één keer ${bedragInZin(Math.max(t.licht, t.zwaar))}`],
    [`Een bestelling vanaf ${bedragInZin(t.vanaf)}`, "Gratis"],
  ];
  return (
    <>
      <section aria-labelledby="kosten" className="mt-5">
        <h2 id="kosten" className="titel-klein">
          Wat kost het?
        </h2>
        <div className="mt-3 rounded-[var(--radius-tile)] bg-mist px-5 py-3 md:px-6">
          <table className="w-full border-collapse text-left text-base">
            <caption className="sr-only">Leverkosten in België, btw inbegrepen</caption>
            <tbody>
              {rijen.map(([wat, kost]) => (
                <tr key={wat} className="border-b border-line align-top">
                  <th scope="row" className="w-3/5 py-2.5 pr-4 font-normal">
                    {wat}
                  </th>
                  <td className="py-2.5 text-right font-semibold">{kost}</td>
                </tr>
              ))}
              {/* Lukt afhalen in de kassa, dan komen hier de prijs en de termijn (AFHALEN in lib/site/teksten.ts). */}
              <tr className="align-top">
                <th scope="row" className="w-3/5 py-2.5 pr-4 font-normal">
                  Afhalen in {SITE.address.city}
                </th>
                <td className="py-2.5 text-right">
                  Niet te kiezen in de webshop. Bel ons voor u bestelt:{" "}
                  <a href={SITE.phone.href} className="whitespace-nowrap font-medium underline underline-offset-2">
                    {SITE.phone.display}
                  </a>
                  .
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <section aria-labelledby="wanneer" className="mt-8">
        <h2 id="wanneer" className="titel-klein">
          Wanneer?
        </h2>
        <p className="mt-2 text-base leading-relaxed">{LEVERTIJD_ZIN}</p>
      </section>
      <section aria-labelledby="waar" className="mt-8">
        <h2 id="waar" className="titel-klein">
          Waar?
        </h2>
        <p className="mt-2 text-base leading-relaxed">
          Onlinebestellingen leveren wij enkel in België.
        </p>
      </section>
    </>
  );
}
