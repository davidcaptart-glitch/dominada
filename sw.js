// Service worker de Dominada: guarda la app para usarla sin conexión.
// Al cambiar cualquier archivo, sube VERSION aquí y VERSION_APP en js/comun.js (las pruebas lo comprueban).
const VERSION = "dominada-v12";
// La cámara (20 MB) se guarda aparte y solo si se usa: así no se vuelve a bajar con cada versión. Si cambia vendor/pose, sube el número.
const CAMARA = "dominada-camara-1", ES_CAMARA = url => url.pathname.includes("/vendor/pose/");
const SHELL = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/app.css",
  "css/letras.css",
  "js/ajustes.js",
  "js/alta.js",
  "js/app.js",
  "js/arbol.js",
  "js/camara.js",
  "js/comun.js",
  "js/db.js",
  "js/dibujo.js",
  "js/entrenador.js",
  "js/estado.js",
  "js/guion.js",
  "js/hoy.js",
  "js/legal.js",
  "js/logica.js",
  "js/marcas.js",
  "js/musculos.js",
  "js/peso.js",
  "js/plan.js",
  "js/plazos.js",
  "js/pose.js",
  "js/progreso.js",
  "js/semana.js",
  "js/sesion.js",
  "js/suite.js",
  "data/catalogo.json",
  "data/figuras.json",
  "data/movilidad.json",
  "data/musculos.json",
  "fonts/geist.woff2",
  "fonts/instrument-serif-italica.woff2",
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
    .then(ks => Promise.all(ks.filter(k => k.startsWith("dominada-") && k !== VERSION && k !== CAMARA).map(k => caches.delete(k))))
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
  const cacheName = ES_CAMARA(url) ? CAMARA : VERSION;
  e.respondWith(caches.match(req, { ignoreSearch: true, cacheName }).then(r => r || fetch(req).then(res => {
    if (res.ok) { const copia = res.clone(); caches.open(cacheName).then(c => c.put(req, copia)); }
    return res;
  }).catch(() => req.mode === "navigate" ? caches.match("index.html", { cacheName: VERSION }) : Response.error())));
});
