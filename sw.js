// Service worker de Dominada: guarda la app para usarla sin conexión.
// Al cambiar cualquier archivo, sube VERSION aquí y VERSION_APP en js/comun.js (las pruebas lo comprueban).
const VERSION = "dominada-v6";
const SHELL = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/app.css",
  "js/ajustes.js",
  "js/alta.js",
  "js/app.js",
  "js/arbol.js",
  "js/comun.js",
  "js/db.js",
  "js/estado.js",
  "js/hoy.js",
  "js/logica.js",
  "js/musculos.js",
  "js/plan.js",
  "js/plazos.js",
  "js/progreso.js",
  "js/sesion.js",
  "data/catalogo.json",
  "data/figuras.json",
  "data/movilidad.json",
  "data/musculos.json",
  "icons/icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png"
];

self.addEventListener("install", e => {
  // cache: "reload" evita guardar copias viejas de la caché HTTP del navegador
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith("dominada-") && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Táper (mismo dominio github.io) borra las cachés que no son suyas al actualizarse.
// Por eso Dominada vuelve a guardar lo que falte: al pedir un archivo y cuando la app avisa al abrirse.
const rellenar = () => caches.open(VERSION).then(async c => {
  for (const u of SHELL) if (!(await c.match(u))) await c.add(new Request(u, { cache: "reload" })).catch(() => {});
});
self.addEventListener("message", e => { if (e.data === "revisar") e.waitUntil(rellenar()); });

// Primero la copia guardada; si no está, la red (y se guarda). Las navegaciones sin conexión abren index.html.
self.addEventListener("fetch", e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || !url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  e.respondWith(caches.match(req, { ignoreSearch: true, cacheName: VERSION }).then(r => r || fetch(req).then(res => {
    if (res.ok) { const copia = res.clone(); caches.open(VERSION).then(c => c.put(req, copia)); }
    return res;
  }).catch(() => req.mode === "navigate" ? caches.match("index.html", { cacheName: VERSION }) : Response.error())));
});
