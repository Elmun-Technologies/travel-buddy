import { routing } from "@/i18n/routing";
import { ICON_DIR, PWA_ICONS } from "@/lib/pwa";
import { swSource } from "@/lib/sw-source";

// The service worker, served from the site root so its scope is the whole app. A route (not a
// public/ file) so the cache name carries the build id: a new deploy gets a fresh cache.
export function GET() {
  const body = swSource({
    version: process.env.NEXT_DEPLOYMENT_ID || "dev",
    locales: [...routing.locales],
    iconDir: ICON_DIR,
    icons: Object.values(PWA_ICONS),
  });
  return new Response(body, {
    headers: {
      "content-type": "application/javascript; charset=utf-8",
      // The browser checks for a new worker on every visit; never serve a stale one.
      "cache-control": "no-cache, no-store, must-revalidate",
    },
  });
}
