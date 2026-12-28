import Link from "next/link";
import type { Article } from "@/data/content";
import { routes } from "@/lib/routes";
import { ImageSlot } from "@/components/ui/image-slot";

const dateFmt = new Intl.DateTimeFormat("nl-BE", { day: "numeric", month: "long", year: "numeric" });

export function formatDate(iso: string) {
  return dateFmt.format(new Date(iso));
}

/**
 * Foto en de vraag die het artikel beantwoordt. `kop` volgt de koppen van de pagina. Met `rij` staat de
 * foto op gsm klein naast de titel (homepage); vanaf md is de kaart overal dezelfde, en een tegel zoals de andere.
 */
export function ArticleCard({ article, tone = 0, kop: Kop = "h3", rij = false }: { article: Article; tone?: number; kop?: "h2" | "h3"; rij?: boolean }) {
  return (
    <Link href={routes.article(article.slug)} className={`group ${rij ? "grid grid-cols-[110px_1fr] items-center gap-3.5 md:block" : "block"}`}>
      <ImageSlot
        src={article.image.src}
        alt=""
        tone={tone}
        sizes={rij ? "(min-width: 768px) 33vw, 110px" : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"}
        className={`aspect-[3/2] w-full rounded-[var(--radius-field)] ${rij ? "max-md:aspect-square" : ""}`}
      />
      <Kop className={`tegel-titel group-hover:underline group-hover:underline-offset-2 ${rij ? "max-md:mt-0" : ""}`}>{article.title}</Kop>
    </Link>
  );
}
