"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BEELD, type TegelBeeld } from "@/data/beelden";
import type { MenuNode } from "@/lib/catalog/menu";
import { AANBIEDINGEN, GSM_HULP, isHuidig, MERKEN, RAAMDECORATIE } from "@/lib/site/navigation";
import { SITE } from "@/lib/site/config";
import { Drawer } from "@/components/ui/drawer";
import { Icon } from "@/components/ui/icon";
import { ImageSlot } from "@/components/ui/image-slot";

/** Een dubbeltik op een rij: zo lang en zo dichtbij telt de tweede tik niet op wat daar net verschijnt. */
const DUBBELTIK_MS = 500;
const DUBBELTIK_PX = 40;

/** Eén regel uitleg onder een afdeling waarvan de naam te weinig zegt. */
const UITLEG: Record<string, string> = { c04: "Vinyl, click vinyl, vasttapijt en tapijttegels", c03: "Vloerkleden, ook op maat" };

/**
 * Gsm-menu: eerst de producten met een kleine foto, dan hulp en maatwerk, dan bellen. Een afdeling
 * opent haar onderverdeling in hetzelfde paneel, met een knop "Terug" en een link "Alles in …".
 * De rij van de pagina waar de klant nu is, heeft een achtergrond.
 */
export function MobileMenu({ open, onClose, menu, metAanbiedingen }: { open: boolean; onClose: () => void; menu: MenuNode[]; metAanbiedingen: boolean }) {
  return (
    <Drawer open={open} onClose={onClose} side="left" title="Menu" width="w-[min(100vw,420px)]">
      <Inhoud onClose={onClose} menu={menu} metAanbiedingen={metAanbiedingen} />
    </Drawer>
  );
}

/** Bestaat enkel zolang het menu open is: het begint dus altijd op het eerste niveau. */
function Inhoud({ onClose, menu, metAanbiedingen }: { onClose: () => void; menu: MenuNode[]; metAanbiedingen: boolean }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const [stack, setStack] = useState<MenuNode[]>([]);
  const current = stack[stack.length - 1];
  const body = useRef<HTMLDivElement>(null);
  const cameFrom = useRef<string | null>(null);
  const depth = useRef(0);
  const hier = (href: string) => (isHuidig(href, pathname, params) ? "page" : undefined);
  /** Een afdeling die opent, bevat de huidige pagina. */
  const hierin = (n: MenuNode) => (pathname === n.href || pathname.startsWith(`${n.href}/`) ? "true" : undefined);

  // Focus volgt het niveau: dieper → "Terug", terug → de rij die geopend was.
  useEffect(() => {
    const deeper = stack.length > depth.current;
    const wentBack = stack.length < depth.current;
    depth.current = stack.length;
    if (!body.current || (!deeper && !wentBack)) return;
    if (deeper) body.current.querySelector<HTMLElement>("[data-terug]")?.focus();
    else body.current.querySelector<HTMLElement>(`[data-menu-id="${cameFrom.current}"]`)?.focus();
  }, [stack]);

  // Een tik die de rij onder de vinger verving (dieper of terug): de tweede tik van een dubbeltik opent niet meteen
  // wat er nu staat. Op het venster, want het paneel volgt een link al vóór de klik hier aankomt (lib/site/terug.ts).
  useEffect(() => {
    let vorige: { op: number; x: number; y: number; doel: Element } | undefined;
    const onClick = (e: MouseEvent) => {
      // Enter en spatie geven detail 0: het toetsenbord werkt meteen.
      if (e.detail === 0 || !(e.target instanceof Element)) return;
      // Enkel op de rijen zelf: "Sluiten" en de achtergrond werken altijd.
      const opnieuw = vorige && !vorige.doel.isConnected && performance.now() - vorige.op < DUBBELTIK_MS && Math.hypot(e.clientX - vorige.x, e.clientY - vorige.y) <= DUBBELTIK_PX;
      if (opnieuw && body.current?.contains(e.target)) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      vorige = { op: performance.now(), x: e.clientX, y: e.clientY, doel: e.target };
    };
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, []);

  const openNode = (n: MenuNode) => setStack((s) => [...s, n]);
  const back = () => {
    cameFrom.current = current?.id ?? null;
    setStack((s) => s.slice(0, -1));
  };

  const hulp = [...GSM_HULP, ...(metAanbiedingen ? [AANBIEDINGEN] : []), MERKEN];

  return (
    <div ref={body} className="px-5 pb-8">
      {current ? (
        <div className="pt-1.5">
          <button type="button" data-terug onClick={back} className="flex min-h-12 w-full items-center gap-2 border-b border-line text-base">
            <Icon name="chevronLeft" size={18} /> Terug
          </button>
          <p className="pb-2 pt-4 text-lg font-semibold">{current.name}</p>
          <ul role="list">
            <li>
              <Link href={current.href} onClick={onClose} aria-current={current.children.some((c) => hier(c.href)) ? undefined : hier(current.href)} className={`${RIJ} font-semibold`}>
                Alles in {current.name}
              </Link>
            </li>
            {current.children.map((c) => (
              <SubRij key={c.id} node={c} onOpen={() => openNode(c)} onNavigate={onClose} huidig={hier(c.href)} />
            ))}
          </ul>
        </div>
      ) : (
        <>
          <ul role="list">
            {menu.map((m) => (
              <li key={m.id}>
                {m.children.length > 0 ? (
                  <button type="button" data-menu-id={m.id} onClick={() => openNode(m)} aria-current={hierin(m)} className={FOTORIJ}>
                    <FotoRij beeld={m.image} naam={m.name} uitleg={UITLEG[m.id]} opent />
                  </button>
                ) : (
                  <Link href={m.href} onClick={onClose} aria-current={hier(m.href)} className={FOTORIJ}>
                    <FotoRij beeld={m.image} naam={m.name} uitleg={UITLEG[m.id]} />
                  </Link>
                )}
              </li>
            ))}
            <li>
              <Link href={RAAMDECORATIE.href} onClick={onClose} aria-current={hier(RAAMDECORATIE.href)} className={FOTORIJ}>
                <FotoRij beeld={BEELD.dienstRaamdecoratie} naam={RAAMDECORATIE.label} uitleg="Rolgordijnen, plissés, jaloezieën en vouwgordijnen" />
              </Link>
            </li>
          </ul>
          <h3 className="pb-1 pt-6 text-lg font-semibold">Hulp en maatwerk</h3>
          <ul role="list">
            {hulp.map((n) => (
              <li key={n.href}>
                <Link href={n.href} onClick={onClose} aria-current={hier(n.href)} className={RIJ}>
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
          <a href={SITE.phone.href} className="btn btn-outline mt-5 w-full">
            Bel {SITE.phone.display}
          </a>
        </>
      )}
    </div>
  );
}

const HIER = "aria-[current]:-mx-5 aria-[current]:w-[calc(100%+40px)] aria-[current]:bg-mist aria-[current]:px-5";
const RIJ = `${HIER} flex min-h-[50px] w-full items-center justify-between gap-3 border-b border-line py-2 text-left text-base`;
const FOTORIJ = `${HIER} flex w-full items-center gap-3 border-b border-line py-2.5 text-left`;

/** `opent`: de rij toont een onderverdeling in plaats van een pagina; dat hoort enkel de schermlezer. */
function FotoRij({ beeld, naam, uitleg, opent = false }: { beeld?: TegelBeeld; naam: string; uitleg?: string; opent?: boolean }) {
  return (
    <>
      <ImageSlot src={beeld?.src} alt="" sizes="60px" className="size-[60px] shrink-0 rounded-lg" imgClassName={beeld?.onderaan ? "object-bottom" : ""} />
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold">{naam}</span>
        {uitleg && <span className="block text-klein">{uitleg}</span>}
        {opent && <span className="sr-only">, onderverdeling tonen</span>}
      </span>
      <Icon name="chevronRight" size={18} className="shrink-0" />
    </>
  );
}

function SubRij({ node, onOpen, onNavigate, huidig }: { node: MenuNode; onOpen: () => void; onNavigate: () => void; huidig?: "page" }) {
  return (
    <li>
      {node.children.length === 0 ? (
        <Link href={node.href} onClick={onNavigate} aria-current={huidig} className={RIJ}>
          {node.name}
        </Link>
      ) : (
        <button type="button" data-menu-id={node.id} onClick={onOpen} aria-label={`${node.name}, onderverdeling tonen`} className={RIJ}>
          {node.name}
          <Icon name="chevronRight" size={18} className="shrink-0" />
        </button>
      )}
    </li>
  );
}
