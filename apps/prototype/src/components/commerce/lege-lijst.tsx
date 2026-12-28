import type { ReactNode, Ref } from "react";

/** Lege winkelmand of lege verlanglijst: dezelfde vorm op beide plaatsen. Links, zonder kader. */
export function LegeLijst({
  titel,
  kop: Kop = "h2",
  kopRef,
  tekst,
  className = "",
  children,
}: {
  titel: string;
  kop?: "h2" | "h3";
  /** Om de focus hierheen te brengen als de klant de lijst net leegmaakte. */
  kopRef?: Ref<HTMLHeadingElement>;
  tekst: string;
  className?: string;
  /** De knoppen. */
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <Kop ref={kopRef} tabIndex={kopRef ? -1 : undefined} className="titel-sectie outline-none">
        {titel}
      </Kop>
      <p className="mt-2 max-w-[60ch] text-base">{tekst}</p>
      <div className="mt-5 flex flex-wrap gap-3">{children}</div>
    </div>
  );
}
