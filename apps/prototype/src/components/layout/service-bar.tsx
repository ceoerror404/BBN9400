"use client";

import Link from "next/link";
import { useCartUi } from "@/components/commerce/cart-ui";
import { serviceBar } from "@/lib/site/config";

/** Zwarte servicebalk bovenaan: één vast bericht, op één regel zolang de letters van de klant dat toelaten. Ze scrolt weg; de header eronder blijft kleven. */
export function ServiceBar() {
  const m = serviceBar(useCartUi().tarieven.vanaf);
  return (
    <aside aria-label="Levering" className="on-dark no-print bg-ink text-white">
      <div className="shell text-center text-klein">
        <Link href={m.href} className="flex min-h-[32px] items-center justify-center py-1 leading-tight hover:underline">
          {m.text}
        </Link>
      </div>
    </aside>
  );
}
