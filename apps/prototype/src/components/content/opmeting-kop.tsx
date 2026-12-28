"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { PaginaIntro, PaginaTitel } from "@/components/ui/pagina-titel";
import { routes } from "@/lib/routes";
import { ZELFDE_DAG } from "@/lib/site/teksten";

/**
 * Kruimelpad, titel, tekst en stappen van de opmetingspagina. Komt de klant van "Offerte aanvragen" (?start=offerte
 * of ?verlanglijst=1), dan staat er de uitleg over een offerte. Zonder adres (server) de opmeting.
 */
type Stap = { title: string; text: string };

const OFFERTE = {
  titel: "Vraag een offerte",
  tekst: "Vul de maten in als u ze kent.",
  stappen: [
    { title: "Aanvraag", text: "Zeg wat u zoekt. Foto’s mogen erbij." },
    { title: "Contact", text: ZELFDE_DAG },
    { title: "Offerte", text: "Daarna krijgt u een offerte met de prijs. Pas als u akkoord gaat, beginnen we." },
  ] satisfies Stap[],
};

/** Dezelfde startkeuze als het formulier (lead-form.tsx). */
function useOfferte() {
  const q = useSearchParams();
  const start = q.get("start");
  return start ? start === "offerte" : !q.get("product") && q.get("verlanglijst") === "1";
}

function Kop({ titel, tekst }: { titel: string; tekst: string }) {
  return (
    <>
      <PaginaTitel>{titel}</PaginaTitel>
      <PaginaIntro>{tekst}</PaginaIntro>
    </>
  );
}

const Kruimels = ({ titel }: { titel: string }) => <Breadcrumbs items={[{ label: "Op maat & plaatsing", href: routes.services() }, { label: titel }]} />;

export function Stappen({ stappen }: { stappen: Stap[] }) {
  return (
    <ol className="mt-5 grid gap-3">
      {stappen.map((st, i) => (
        <li key={st.title} className="rounded-[var(--radius-tile)] bg-mist p-5">
          <h3 className="text-base font-medium">
            {i + 1}. {st.title}
          </h3>
          <p className="mt-1 text-klein text-ink-80">{st.text}</p>
        </li>
      ))}
    </ol>
  );
}

type KopProps = { titel: string; tekst: string };
const KopMetKeuze = (p: KopProps) => <Kop {...(useOfferte() ? OFFERTE : p)} />;
const KruimelsMetKeuze = ({ titel }: { titel: string }) => <Kruimels titel={useOfferte() ? OFFERTE.titel : titel} />;
const StappenMetKeuze = ({ stappen }: { stappen: Stap[] }) => <Stappen stappen={useOfferte() ? OFFERTE.stappen : stappen} />;

export const OpmetingKruimels = (p: { titel: string }) => (
  <Suspense fallback={<Kruimels {...p} />}>
    <KruimelsMetKeuze {...p} />
  </Suspense>
);

export const OpmetingKop = (p: KopProps) => (
  <Suspense fallback={<Kop {...p} />}>
    <KopMetKeuze {...p} />
  </Suspense>
);

export const OpmetingStappen = (p: { stappen: Stap[] }) => (
  <Suspense fallback={<Stappen {...p} />}>
    <StappenMetKeuze {...p} />
  </Suspense>
);
