/* PLANNAR service worker — offline app shell.
 *
 * Registered only in production builds (see src/lib/pwa.ts). Strategy:
 *   - App navigations: network first (so deploys land instantly), fall back to
 *     the cached page, then to the cached "/" shell when fully offline.
 *   - Hashed build assets (/assets/*) are immutable: cache first.
 *   - Google Fonts: stale-while-revalidate.
 *   - Everything else cross-origin — including ALL Supabase traffic — goes
 *     straight to the network and is never cached.
 *
 * The version is stamped with the build timestamp by the plannar-pwa-stamp
 * plugin in vite.config.ts, so every deploy gets a fresh cache namespace and
 * the activate step deletes older ones.
 */
const VERSION = "plannar-__PLANNAR_BUILD__";
const STATIC_CACHE = VERSION + "-static";
const RUNTIME_CACHE = VERSION + "-runtime";

const PRECACHE = [
  "/",
  "/manifest.webmanifest",
  "/favicon.svg",
  "/icons/pwa-192.png",
  "/icons/pwa-512.png",
  "/icons/pwa-512-maskable.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => Promise.allSettled(PRECACHE.map((entry) => cache.add(entry))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== STATIC_CACHE && key !== RUNTIME_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  /* Cross-origin: cache only fonts; Supabase (auth + database) stays live. */
  if (url.origin !== self.location.origin) {
    if (!FONT_HOSTS.includes(url.hostname)) return;
    event.respondWith(
      (async () => {
        const cache = await caches.open(RUNTIME_CACHE);
        const cached = await cache.match(request);
        const refresh = fetch(request)
          .then((response) => {
            if (response && (response.ok || response.type === "opaque")) {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => cached);
        return cached || refresh;
      })()
    );
    return;
  }

  /* Navigations: network first, cache + shell fallback for offline. */
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          const cache = await caches.open(RUNTIME_CACHE);
          cache.put(request, response.clone());
          return response;
        } catch {
          const cached = (await caches.match(request)) || (await caches.match("/"));
          return cached || Response.error();
        }
      })()
    );
    return;
  }

  /* Hashed build output is immutable: cache first. */
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(RUNTIME_CACHE);
          cache.put(request, response.clone());
        }
        return response;
      })()
    );
    return;
  }

  /* Everything else same-origin: network first, cache fallback. */
  event.respondWith(
    (async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(RUNTIME_CACHE);
          cache.put(request, response.clone());
        }
        return response;
      } catch {
        const cached = await caches.match(request);
        return cached || Response.error();
      }
    })()
  );
});
