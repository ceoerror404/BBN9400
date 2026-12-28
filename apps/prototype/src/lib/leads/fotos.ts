import { admin } from "@/lib/shopify/admin";
import { eisGelukt, type UserErrors } from "./gelukt";
import { MAX_FOTOS } from "./regels";

/**
 * Foto's bij een aanvraag → Shopify Files (staged upload → Shopify-CDN), zodat ze bij de
 * klant in de admin verschijnen. Géén externe opslag. Best effort: een mislukte upload
 * mag de aanvraag nooit laten sneuvelen, maar wordt wel gemeld (./actions.ts). De browser verkleint foto's vóór verzending
 * (components/content/lead-form.tsx), dus hier komen enkel lichte JPEG's binnen.
 */
const STAGED = /* GraphQL */ `
  mutation Staged($input: [StagedUploadInput!]!) {
    stagedUploadsCreate(input: $input) {
      stagedTargets { url resourceUrl parameters { name value } }
      userErrors { field message }
    }
  }
`;
const FILE_CREATE = /* GraphQL */ `
  mutation FileCreate($files: [FileCreateInput!]!) {
    fileCreate(files: $files) { files { id } userErrors { field message } }
  }
`;

const MAX_BYTES = 4 * 1024 * 1024;

/** Chrome op Windows kent het type van een HEIC-foto niet en stuurt ze zonder: dan telt de extensie. */
const mimeVan = (f: File) => (/\.hei[cf]$/i.test(f.name) && !f.type.startsWith("image/") ? "image/heic" : f.type);

export function geldigeFotos(raw: File[]): File[] {
  return raw.filter((f) => f && f.size > 0 && f.name && mimeVan(f).startsWith("image/") && f.size <= MAX_BYTES).slice(0, MAX_FOTOS);
}

/** Zo lang mag één foto erover doen: tot 4 MB, van onze server naar Shopify. Zie ook MAX_WACHT_MS in lib/shopify/admin.ts. */
const MAX_UPLOAD_MS = 20_000;

type StagedTarget = { url: string; resourceUrl: string; parameters: { name: string; value: string }[] };

/** @returns de File-GID's in Shopify. */
export async function uploadFotos(files: File[]): Promise<string[]> {
  const geldig = geldigeFotos(files);
  if (geldig.length === 0) return [];

  const staged = await admin<{ stagedUploadsCreate: { stagedTargets: StagedTarget[] | null } & UserErrors }>(STAGED, {
    input: geldig.map((f) => ({ filename: f.name, mimeType: mimeVan(f), resource: "FILE", httpMethod: "POST", fileSize: String(f.size) })),
  });
  eisGelukt(staged.stagedUploadsCreate, "Upload klaarzetten");
  const targets = staged.stagedUploadsCreate.stagedTargets ?? [];

  const bronUrls: string[] = [];
  for (let i = 0; i < geldig.length; i++) {
    const target = targets[i];
    if (!target) continue;
    try {
      const form = new FormData();
      for (const p of target.parameters) form.append(p.name, p.value);
      form.append("file", geldig[i], geldig[i].name); // 'file' moet als laatste
      const res = await fetch(target.url, { method: "POST", body: form, signal: AbortSignal.timeout(MAX_UPLOAD_MS) });
      if (res.ok) bronUrls.push(target.resourceUrl);
    } catch (e) {
      // Deze foto overslaan, de rest gaat door. Tenzij de opslag niet antwoordt: dan niet voor elke foto opnieuw wachten.
      if ((e as Error).name === "TimeoutError") break;
    }
  }
  if (bronUrls.length === 0) return [];

  const created = await admin<{ fileCreate: { files: { id: string }[] | null } & UserErrors }>(FILE_CREATE, {
    files: bronUrls.map((originalSource) => ({ originalSource, contentType: "IMAGE" })),
  });
  eisGelukt(created.fileCreate, "Foto's bewaren");
  return (created.fileCreate.files ?? []).map((f) => f.id);
}
