// Source of the minimal service worker (no library). Rules:
// - pages: network first; when the network is down, a translated offline page. Page HTML is never
//   cached (it is personal: chats, trips), so nobody sees someone else's data on a shared phone;
// - API, auth, SSE (/api/…) and anything not GET or not ours: not touched at all;
// - /_next/static (hashed, immutable) and our icons: cache first;
// - the cache name carries the build id; older caches are deleted when a new worker activates.
// Registered only on the regular web in production (never inside the Telegram Mini App).

export type SwOptions = { version: string; locales: string[]; iconDir: string; icons: string[] };

export function swSource(o: SwOptions) {
  const json = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c");
  return String.raw`/* ${o.version.replace(/[^\w.-]/g, "")} */
const CACHE = "sd-shell-" + ${json(o.version)};
const LOCALES = ${json(o.locales)};
const OFFLINE = LOCALES.map((l) => "/" + l + "/offline");
const ICON_DIR = ${json(o.iconDir)};
const ICONS = ${json(o.icons)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      for (const url of OFFLINE) {
        try {
          const res = await fetch(url, { cache: "no-store", credentials: "omit" });
          if (!res.ok) continue;
          await cache.put(url, res.clone());
          // The styles and scripts the offline page needs (hashed, so safe to keep).
          const html = await res.text();
          const assets = new Set(html.match(/\/_next\/static\/[^"'\s<>)\\]+/g) || []);
          await Promise.all([...assets].map((a) => cache.add(a).catch(() => {})));
        } catch (e) {}
      }
      await Promise.all(ICONS.map((i) => cache.add(i).catch(() => {})));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("sd-") && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

async function offline(url) {
  const first = url.pathname.split("/")[1];
  const locale = LOCALES.includes(first) ? first : LOCALES[0];
  const hit = await caches.match("/" + locale + "/offline", { cacheName: CACHE });
  return hit || new Response("Offline", { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } });
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.type === "basic") cache.put(req, res.clone()).catch(() => {});
  return res;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname === "/sw.js") return;
  if ((req.headers.get("accept") || "").includes("text/event-stream")) return;
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => offline(url)));
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith(ICON_DIR + "/")) {
    event.respondWith(cacheFirst(req));
  }
});
`;
}
