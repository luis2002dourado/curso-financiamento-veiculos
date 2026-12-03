/* Service worker: o curso funciona offline depois do primeiro acesso */
const CACHE = "fv-curso-v1";
const CORE = [
  "./", "./index.html", "./favicon.svg", "./manifest.webmanifest",
  "./assets/css/style.css", "./assets/js/theme.js", "./assets/js/data.js", "./assets/js/app.js",
  "./assets/fonts/inter-latin-wght-normal.woff2", "./assets/fonts/plus-jakarta-sans-latin-wght-normal.woff2",
  "./assets/img/icon-192.png"
];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  // Página: rede primeiro (pega atualizações), cache como reserva
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((r) => { const cp = r.clone(); caches.open(CACHE).then((c) => c.put("./index.html", cp)); return r; }).catch(() => caches.match("./index.html")));
    return;
  }
  // Arquivos estáticos: cache primeiro, atualiza em segundo plano
  e.respondWith(caches.match(req).then((hit) => {
    const net = fetch(req).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});
