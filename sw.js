/* Service worker voor de Werfplanning Tool: start ook zonder internet na het eerste bezoek. */
const CACHE = "werfplanning-v6.4";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  /* Firebase- en PDF-bibliotheek: uit de cache als ze er is, zodat de app ook offline opstart. */
  const isLib = (url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/")) ||
                (url.hostname === "cdnjs.cloudflare.com" && url.pathname.startsWith("/ajax/libs/pdf.js/"));
  if (isLib) {
    e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(res => {
      if (res && res.ok) c.put(req, res.clone());
      return res;
    }))));
    return;
  }
  if (url.origin !== self.location.origin) return;
  /* Eigen bestanden: netwerk eerst (updates komen meteen binnen), cache als back-up. */
  e.respondWith(
    fetch(req).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || (req.mode === "navigate" ? caches.match("./index.html") : undefined)))
  );
});
