"use client";

import Link from "next/link";
import { useId, useState } from "react";
import type { NavLink } from "@/lib/site/navigation";
import { Icon } from "@/components/ui/icon";

/**
 * Eén kolom links in de voettekst. Op gsm klapt ze open en dicht, vanaf 1024 px staat ze altijd open.
 * De links staan één keer in de HTML, ook als de groep dicht is.
 */
export function FooterGroep({ title, links }: { title: string; links: NavLink[] }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <nav aria-label={title} className="border-b border-line-strong/40 last:border-b-0 lg:border-0">
      <h2 className="hidden text-base font-semibold lg:block">{title}</h2>
      <h2 className="lg:hidden">
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className="flex min-h-14 w-full items-center justify-between text-left text-base font-semibold">
          {title}
          <Icon name="chevronDown" size={20} className={open ? "rotate-180" : ""} />
        </button>
      </h2>
      <ul id={id} role="list" className={`${open ? "block" : "hidden"} pb-4 lg:mt-3 lg:block lg:pb-0`}>
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="flex min-h-dicht items-center text-klein hover:underline">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
