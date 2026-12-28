import Link from "next/link";
import { viaOfferte } from "@/lib/catalog/product";
import type { Product } from "@/lib/catalog/types";
import { routes } from "@/lib/routes";
import { SITE } from "@/lib/site/config";
import { BETALEN } from "@/lib/site/teksten";
import { Accordion } from "@/components/ui/accordion";
import { Collapsible } from "@/components/ui/collapsible";
import { Icon } from "@/components/ui/icon";
import { DitMoetUWeten } from "./dit-moet-u-weten";

/** Infosecties onder de galerij: de feiten om te kiezen, beschrijving, alle kenmerken, en betalen als accordeon. Levering en afhalen staan bij de koopknop. */
export function ProductInfo({ product, category }: { product: Product; category?: { name: string; href: string } }) {
  const specs = product.specs;
  const optionSpecs = product.options.map((o) => ({ label: o.name, value: o.values.map((v) => v.value).join(", ") }));
  const type = product.facets.type?.[0] ?? "";
  const bel = (
    <a href={SITE.phone.href} className="whitespace-nowrap underline underline-offset-2">
      {SITE.phone.display}
    </a>
  );
  const kleurZin = /^(Behang|Gordijnstof|Vinylvloer|Vasttapijt|Tapijttegel)$/.test(type) ? (
    <>
      Op uw scherm kan de kleur er anders uitzien. De stalen liggen{" "}
      <Link href={routes.store()} className="underline underline-offset-2">
        in de winkel
      </Link>
      . Komt u voor één bepaald staal, bel dan eerst: {bel}.
    </>
  ) : /^(Fotobehang( op maat)?|Wanddecoratie|Passement)$/.test(type) ? (
    <>Op uw scherm kan de kleur er anders uitzien. Vraag ons of er een staal van is: {bel}.</>
  ) : type === "Vloerkleed" ? (
    "Op uw scherm kan de kleur er anders uitzien."
  ) : null;

  return (
    <div className="space-y-2">
      <DitMoetUWeten product={product} />

      <section id="beschrijving" aria-labelledby={product.description ? "beschrijving-titel" : undefined} className="pt-6">
        {product.description && (
          <>
            <h2 id="beschrijving-titel" className="titel-sectie">
              Beschrijving
            </h2>
            <Collapsible collapsedHeight={200}>
              {product.description.split("\n\n").filter(Boolean).map((p, i) => (
                <p key={i} className="mt-4 text-base leading-relaxed text-ink-80">
                  {p}
                </p>
              ))}
            </Collapsible>
          </>
        )}
        {kleurZin && <p className={`text-[max(15px,var(--klein))] text-ink-80 ${product.description ? "mt-5" : ""}`}>{kleurZin}</p>}
      </section>

      <section id="kenmerken" aria-labelledby="kenmerken-titel" className="border-t border-line pt-8">
        <h2 id="kenmerken-titel" className="titel-sectie">
          Kenmerken & afmetingen
        </h2>
        <Collapsible collapsedHeight={230}>
        <div className="mt-6 grid gap-8 md:grid-cols-2">
          <div className="flex gap-4">
            <Icon name="tag" size={26} className="shrink-0" />
            <div>
              <h3 className="text-base font-semibold">Kenmerken</h3>
              <dl className="mt-3 space-y-2 text-[max(15px,var(--klein))]">
                {[...specs, ...optionSpecs].map((s, i) => (
                  <div key={`${s.label}-${i}`} className="flex flex-wrap gap-x-2">
                    <dt className="font-medium">{s.label}:</dt>
                    <dd className="text-ink-80">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
          {product.dimensions.length > 0 && (
            <div className="flex gap-4">
              <Icon name="ruler" size={26} className="shrink-0" />
              <div>
                <h3 className="text-base font-semibold">Afmetingen</h3>
                <dl className="mt-3 space-y-2 text-[max(15px,var(--klein))]">
                  {product.dimensions.map((s, i) => (
                    <div key={`${s.label}-${i}`} className="flex flex-wrap gap-x-2">
                      <dt className="font-medium">{s.label}:</dt>
                      <dd className="text-ink-80">{s.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          )}
        </div>
        </Collapsible>
      </section>

      {product.pricing === "fixed" && !viaOfferte(product) && (
        <div className="pt-8">
          <Accordion title="Betalen">
            <p>
              {BETALEN}{" "}
              <Link href={routes.info("betaalmethoden")} className="underline underline-offset-2">
                Betaalmethoden
              </Link>
            </p>
          </Accordion>
        </div>
      )}

      {category && (
        <p className="pt-4 text-klein">
          <Link href={category.href} className="inline-flex min-h-11 items-center underline underline-offset-2">
            Bekijk onze catalogus: {category.name}
          </Link>
        </p>
      )}
    </div>
  );
}
