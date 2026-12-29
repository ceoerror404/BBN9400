"use client";

import posthog from "posthog-js";
import { volgToestemming } from "@/lib/consent/toestemming";
import { zonderPersoonsgegevens } from "./payloads";

/**
 * PostHog (statistieken en sessieopnames), enkel met toestemming voor statistieken
 * (lib/consent/toestemming.ts). Zonder die toestemming wordt PostHog niet eens gestart: er
 * vertrekt niets en er wordt niets in de browser bewaard. Bij intrekken stopt het meteen en
 * wist de SDK zijn cookie en opslag.
 *
 * `posthog.capture(…)` elders op de site doet niets zolang er niet gestart is.
 */
const SLEUTEL_SITE = "phc_kBXxQED8m8aNmg2DpsHzYwuNaiZELD2s8ryKwzVurbb8";

/**
 * Projectsleutel (phc_…): publiek, elke browser krijgt hem; er kan enkel mee verstuurd worden, niets gelezen.
 * De omgevingsvariabele gaat voor. Zonder variabele meet enkel de echte site, geen previews of lokale versies.
 */
function projectSleutel() {
  const uitOmgeving = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  if (uitOmgeving) return uitOmgeving;
  return /^(www\.)?brunic\.be$/.test(window.location.hostname) ? SLEUTEL_SITE : undefined;
}

let gestart = false;
let actief = false;

/** Zelfde regel als voor Shopify Analytics: geen e-mailadressen uit de adresbalk meesturen. */
function schoon(eigenschappen: Record<string, unknown> | undefined) {
  if (!eigenschappen) return;
  for (const [sleutel, waarde] of Object.entries(eigenschappen)) {
    if (typeof waarde !== "string" || !/^https?:\/\//.test(waarde)) continue;
    try {
      eigenschappen[sleutel] = zonderPersoonsgegevens(waarde) ?? waarde;
    } catch {
      delete eigenschappen[sleutel];
    }
  }
}

function start(sleutel: string) {
  posthog.init(sleutel, {
    // Via ons eigen domein (rewrites in next.config.ts), binnen de CSP (connect-src 'self').
    api_host: "/ingest",
    ui_host: "https://eu.posthog.com",
    defaults: "2026-08-30",
    capture_exceptions: true,
    cross_subdomain_cookie: false,
    opt_out_persistence_by_default: true,
    disable_surveys: true,
    session_recording: { maskAllInputs: true },
    before_send: (gebeurtenis) => {
      schoon(gebeurtenis?.properties);
      return gebeurtenis;
    },
  });
  gestart = true;
}

export function koppelPostHog() {
  const token = projectSleutel();
  if (!token) return;
  volgToestemming(({ keuze }) => {
    const mag = Boolean(keuze?.analytics);
    if (mag === actief) return;
    try {
      if (mag) {
        if (!gestart) start(token);
        // Ook na een eerdere weigering in deze browser: die onthoudt de SDK zelf.
        posthog.opt_in_capturing({ captureEventName: false });
        posthog.startSessionRecording();
      } else {
        posthog.stopSessionRecording();
        posthog.opt_out_capturing();
      }
      actief = mag;
    } catch (e) {
      console.warn("[metingen] PostHog:", e);
    }
  });
}
