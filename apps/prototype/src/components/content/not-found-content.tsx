import Link from "next/link";
import { catalog } from "@/lib/catalog/repository";
import { routes } from "@/lib/routes";
import { SearchBox } from "@/components/layout/search-box";
import { VolledigLaden } from "./volledig-laden";

/** Inhoud van de 404-pagina: uitleg, zoekveld, afdelingen, terug naar home. */
export async function NotFoundContent() {
  const tree = await catalog.getTree();
  return (
    <div className="shell-inset py-12 lg:py-20">
      <VolledigLaden />
      <div className="mx-auto max-w-[720px] text-center">
        <p className="font-display text-[5rem] leading-none text-brand lg:text-[7.5rem]">404</p>
        <h1 className="titel-pagina mt-4">Deze pagina bestaat niet (meer)</h1>
        <p className="mt-3 text-base text-ink-80">Zoek hieronder verder of kies een afdeling.</p>
        <div className="mx-auto mt-8 max-w-[560px] text-left">
          <SearchBox />
        </div>
        <ul role="list" className="mt-8 flex flex-wrap justify-center gap-2">
          {tree.roots.map((r) => (
            <li key={r.id}>
              <Link href={routes.category(r)} className="chip">
                {r.name}
              </Link>
            </li>
          ))}
        </ul>
        <Link href={routes.home()} prefetch={false} className="btn btn-primary mt-10">
          Naar de startpagina
        </Link>
      </div>
    </div>
  );
}
