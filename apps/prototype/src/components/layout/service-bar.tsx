"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCartUi } from "@/components/commerce/cart-ui";
import { serviceBar } from "@/lib/site/config";

/**
 * Zwarte servicebalk bovenaan (roterende boodschap; stopt bij hover/focus en bij reduced motion).
 * Vaste hoogte van één regel (B10): een langere boodschap krijgt een beletselteken in plaats
 * van een tweede regel, zodat de header niet om de 6 s van hoogte wisselt.
 */
export function ServiceBar() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const berichten = serviceBar(useCartUi().gratisVerzendingVanaf);
  const aantal = berichten.length;

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setI((n) => (n + 1) % aantal), 6000);
    return () => window.clearInterval(t);
  }, [paused, aantal]);

  const m = berichten[i];
  return (
    <div
      className="on-dark bg-ink text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="shell flex h-[30px] items-center justify-center text-center text-[13px] sm:text-[14px]">
        <Link
          href={m.href}
          // Hoofdletters lopen breder: op de smalste telefoons een maat kleiner, zodat de boodschap volledig leesbaar blijft.
          className={`block w-full min-w-0 truncate leading-[30px] hover:underline ${m.hoofdletters ? "uppercase max-[359px]:text-[11px] sm:tracking-wide" : ""}`}
          title={`${m.text} ${m.strong}`}
        >
          {m.text} <strong className="font-semibold">{m.strong}</strong>
        </Link>
      </div>
    </div>
  );
}
