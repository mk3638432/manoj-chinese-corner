// Minimal service worker to enable installable PWA support on Android & iOS
// Keeps API/auth requests strictly network-first so financial data is never stale.
const CACHE_NAME = "mcc-shell-v1";
const STATIC_ASSETS = ["/logo.jpg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.pathname.startsWith("/api/")) return;

  // Cache-first only for static logo image; network-first for everything else
  if (url.pathname === "/logo.jpg") {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request))
    );
  }
});
