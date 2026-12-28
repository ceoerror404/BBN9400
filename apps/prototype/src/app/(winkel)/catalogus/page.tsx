import type { Metadata } from "next";
import Link from "next/link";
import { catalog } from "@/lib/catalog/repository";
import { categoryImage } from "@/lib/catalog/imagery";
import { categorieDoel } from "@/lib/catalog/menu-data";
import { visibleChildren } from "@/lib/catalog/tree";
import { waardeId } from "@/lib/catalog/filters";
import { routes } from "@/lib/routes";
import { productCount } from "@/lib/catalog/product";
import { STREEK } from "@/lib/site/teksten";
import { EXTRA_INGANGEN } from "@/data/categories";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { ImageSlot } from "@/components/ui/image-slot";
import { CategoryHeader } from "@/components/catalog/category-header";

export const metadata: Metadata = {
  title: "Catalogus: behang, vloeren en stoffen",
  description: "Kies een afdeling: gordijnen en stoffen, behang, vloerbekleding of tapijten. Veel producten bestelt u online. Voor de andere vraagt u een offerte.",
  alternates: { canonical: "/catalogus" },
};

/** Toegang tot de webshop: alle hoofdcategorieën, elk met haar volledige onderverdeling eronder. */
export default async function CatalogPage() {
  const tree = await catalog.getTree();
  const afdelingen = await Promise.all(
    tree.roots
      .filter((r) => !r.hidden)
      .map(async (node) => {
        const products = await catalog.getProductsInCategory(node.id);
        const extra = (EXTRA_INGANGEN[node.id] ?? [])
          .filter((x) => products.some((p) => p.facets.type?.some((t) => waardeId(t) === x.type)))
          .map((x) => ({ href: `${routes.category(node)}?type=${x.type}`, name: x.naam, onder: [] }));
        const kinderen = await Promise.all(visibleChildren(node).map(async (c) => ({ href: await categorieDoel(c), name: c.name, onder: visibleChildren(c).map((g) => ({ href: routes.category(g), name: g.name })) })));
        return {
          node,
          image: await categoryImage(node),
          count: products.length,
          links: [...kinderen, ...extra],
        };
      }),
  );

  return (
    <div className="shell-inset">
      <Breadcrumbs items={[{ label: "Catalogus" }]} />
      <CategoryHeader title="Catalogus" intro={`Vinyl bestelt u online, net als het meeste behang en de meeste vasttapijten en vloerkleden. Voor gordijnen op maat en raamdecoratie maken wij een offerte. Wij komen gratis opmeten ${STREEK}.`}
        introKort={`Vinyl bestelt u online, net als het meeste behang en de meeste vasttapijten en vloerkleden. Wij komen gratis opmeten ${STREEK}.`}
      />

      <ul role="list" className="mt-3 grid gap-x-3 gap-y-10 sm:grid-cols-2 lg:gap-x-4 xl:grid-cols-4">
        {afdelingen.map(({ node, image, count, links }, i) => (
          <li key={node.id}>
            <Link href={routes.category(node)} className="group block">
              <ImageSlot src={image?.src} alt="" tone={i} priority={i < 2} sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw" className="aspect-[2/1] w-full rounded-[var(--radius-field)] sm:aspect-[3/2]" />
              <h2 className="titel-klein mt-3 group-hover:underline group-hover:underline-offset-4">{node.name}</h2>
              <p className="text-klein text-ink-60">{productCount(count)}</p>
            </Link>
            <ul role="list" className="mt-2">
              {links.map((l) => (
                <li key={l.href} className="border-t border-line first:border-t-0">
                  <Link href={l.href} className="flex min-h-11 items-center hover:underline hover:underline-offset-2">
                    {l.name}
                  </Link>
                  {l.onder.length > 0 && (
                    <ul role="list" className="pb-2 pl-4">
                      {l.onder.map((g) => (
                        <li key={g.href}>
                          <Link href={g.href} className="flex min-h-11 items-center text-ink-80 hover:underline hover:underline-offset-2">
                            {g.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
