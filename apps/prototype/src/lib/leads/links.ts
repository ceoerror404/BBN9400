import { routes } from "@/lib/routes";
import type { StartSoort, WaarvoorId } from "./regels";

/** Link naar het aanvraagformulier, met de dienst en de startkeuze al aangeduid. */
export function aanvraagLink({ waarvoor, start }: { waarvoor?: WaarvoorId; start?: StartSoort }): string {
  const q = new URLSearchParams();
  if (waarvoor) q.set("waarvoor", waarvoor);
  if (start) q.set("start", start);
  const [pad, anker] = routes.measurement().split("#");
  return `${pad}${q.size ? `?${q}` : ""}#${anker}`;
}
