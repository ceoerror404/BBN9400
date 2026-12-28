import type { ReactNode } from "react";
import { MetTelefoon } from "@/components/content/met-telefoon";
import { PaginaIntro, PaginaTitel } from "@/components/ui/pagina-titel";

/** Titel van een lijst of overzicht, met hoogstens één korte tekst eronder: de producten horen in het eerste scherm. */
export function CategoryHeader({ title, intro, introKort, children }: { title: string; intro?: string; /** Kortere tekst op gsm. */ introKort?: string; /** In plaats van `intro`: een zin met een link erin. */ children?: ReactNode }) {
  return (
    <header className="pb-3.5">
      <PaginaTitel>{title}</PaginaTitel>
      {children ? <PaginaIntro>{children}</PaginaIntro> : intro && <PaginaIntro>{introKort ? <><span className="md:hidden"><MetTelefoon tekst={introKort} /></span><span className="max-md:hidden"><MetTelefoon tekst={intro} /></span></> : <MetTelefoon tekst={intro} />}</PaginaIntro>}
    </header>
  );
}
