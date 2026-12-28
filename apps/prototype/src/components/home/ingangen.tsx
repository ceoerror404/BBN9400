import Link from "next/link";
import type { Ingang } from "@/lib/inhoud/home";
import { ImageSlot } from "@/components/ui/image-slot";

/** De productgroepen als vierkante foto met de naam eronder (homepage en een zoekopdracht zonder resultaat). */
export function Ingangen({ items }: { items: Ingang[] }) {
  return (
    <ul role="list" className="grid grid-cols-2 gap-x-3 gap-y-5 md:grid-cols-3 lg:grid-cols-6 lg:gap-x-4 lg:gap-y-7">
      {items.map((i, n) => (
        <li key={i.href}>
          <Link href={i.href} className="group block">
            <ImageSlot
              src={i.image?.src}
              alt=""
              tone={n}
              sizes="(min-width: 1024px) 17vw, (min-width: 768px) 33vw, 50vw"
              className="aspect-square rounded-[var(--radius-field)]"
              imgClassName={i.image?.onderaan ? "object-bottom" : ""}
            />
            <span className="tegel-titel group-hover:underline group-hover:underline-offset-2">{i.title}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
