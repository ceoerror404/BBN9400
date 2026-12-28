import type { ReactNode } from "react";
import { SectieKop } from "@/components/ui/sectie-kop";

/** Homepagesectie: serif-titel links, met rechts ervan een optionele tekstlink. */
export function Section({ id, title, subtitle, children, link }: { id: string; title: string; subtitle?: string; children: ReactNode; link?: { label: string; href: string } }) {
  return (
    <section aria-labelledby={id} className="shell sectie">
      <SectieKop id={id} titel={title} uitleg={subtitle} link={link} />
      {children}
    </section>
  );
}
