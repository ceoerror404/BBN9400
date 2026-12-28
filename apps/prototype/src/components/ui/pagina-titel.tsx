import type { ComponentProps } from "react";

/** De zin onder een paginatitel. */
export function PaginaIntro({ className = "", ...rest }: ComponentProps<"p">) {
  return <p className={`mt-1.5 max-w-[72ch] text-base leading-normal text-ink-80 ${className}`} {...rest} />;
}

/** Titel van een pagina: aan de paginamarge zoals het kruimelpad erboven, er 12 px (telefoon) of 16 px (desktop) onder. */
export function PaginaTitel({ className = "", ...rest }: ComponentProps<"h1">) {
  return <h1 className={`titel-pagina mt-3 lg:mt-4 ${className}`} {...rest} />;
}
