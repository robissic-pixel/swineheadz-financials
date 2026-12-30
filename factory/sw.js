// SwineHeadz Trading Factory PWA service worker (2026-12-29)
// Network-first for the shell + feed so a new build always wins online;
// cache is the offline fallback only.
const CACHE = "shz-factory-pwa-v21";
const SHELL = ["./", "./index.html", "./manifest.webmanifest",
  "./icons/icon.svg", "./icons/icon-maskable.svg"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("message", e => { if (e.data === "SKIP_WAITING") self.skipWaiting(); });
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Navigation: network-first, refresh cached shell, offline -> cached shell.
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put("./index.html", copy));
      return res;
    }).catch(() => caches.match("./index.html").then(r => r || caches.match("./"))));
    return;
  }
  if (url.origin !== location.origin) return; // fonts/X/Coinbase go straight out
  // Feed + manifest + SW: network-first, cache fallback (last-good snapshot offline).
  if (url.pathname.endsWith("factory-feed.json") ||
      url.pathname.endsWith("manifest.webmanifest") ||
      url.pathname.endsWith("sw.js")) {
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
      return res;
    }).catch(() => caches.match(req)));
    return;
  }
  // Icons/static: cache-first, fill from network.
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(req, copy));
    return res;
  })));
});
