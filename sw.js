// Service worker de Dominada: guarda la app para usarla sin conexión.
// Al cambiar cualquier archivo, sube VERSION aquí y VERSION_APP en js/comun.js (las pruebas lo comprueban).
const VERSION = "dominada-v15";
// La cámara (20 MB) se guarda aparte y solo si se usa: así no se vuelve a bajar con cada versión. Si cambia vendor/pose, sube el número.
const CAMARA = "dominada-camara-1", ES_CAMARA = url => url.pathname.includes("/vendor/pose/");
// Los clips de ejemplo (unos 4 MB) también van aparte: se bajan al abrir la app por primera vez y se quedan entre versiones. Si cambias alguno, sube el número.
const CLIPS = "dominada-clips-1", ES_CLIP = url => url.pathname.includes("/videos/");
const VIDEOS = [
  "videos/apoyo_anillas.mp4",
  "videos/apoyo_paralelas.mp4",
  "videos/australiano_elevado.mp4",
  "videos/ba_apoyo_silla.mp4",
  "videos/ba_lateral.mp4",
  "videos/ba_lateral_estrella.mp4",
  "videos/ba_straddle.mp4",
  "videos/banco.mp4",
  "videos/banco_rodillas.mp4",
  "videos/bulgara.mp4",
  "videos/circulos_brazos.mp4",
  "videos/elev_paralelas.mp4",
  "videos/elev_rodillas.mp4",
  "videos/flex_anillas.mp4",
  "videos/flex_declinadas.mp4",
  "videos/flex_inclinadas.mp4",
  "videos/flex_pared.mp4",
  "videos/flex_rodillas.mp4",
  "videos/flex_una_mano.mp4",
  "videos/flexiones.mp4",
  "videos/fondos.mp4",
  "videos/fondos_anillas.mp4",
  "videos/gato.mp4",
  "videos/hs_libre.mp4",
  "videos/hs_pica.mp4",
  "videos/hspu_pica.mp4",
  "videos/mu_anillas.mp4",
  "videos/mu_completo.mp4",
  "videos/mu_negativo_anillas.mp4",
  "videos/pl_rana.mp4",
  "videos/plancha.mp4",
  "videos/pronas.mp4",
  "videos/puente.mp4",
  "videos/puente_una.mp4",
  "videos/remo_anillas.mp4",
  "videos/sentadilla.mp4",
  "videos/supinas.mp4",
  "videos/supinas_anillas.mp4",
  "videos/zancada_atras.mp4"
];
const SHELL = [
  "./",
  "index.html",
  "tele.html",
  "LICENCIAS.txt",
  "manifest.webmanifest",
  "css/app.css",
  "css/letras.css",
  "css/tele.css",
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
  "js/movimiento.js",
  "js/musculos.js",
  "js/pantallas.js",
  "js/peso.js",
  "js/plan.js",
  "js/plazos.js",
  "js/pose.js",
  "js/progreso.js",
  "js/semana.js",
  "js/sesion.js",
  "js/suite.js",
  "js/tele.js",
  "js/videos.js",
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
    .then(ks => Promise.all(ks.filter(k => k.startsWith("dominada-") && k !== VERSION && k !== CAMARA && k !== CLIPS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Táper (mismo dominio github.io) borra las cachés que no son suyas al actualizarse.
// Por eso Dominada vuelve a guardar lo que falte: al pedir un archivo y cuando la app avisa al abrirse.
const rellenar = () => caches.open(VERSION).then(async c => {
  for (const u of SHELL) if (!(await c.match(u))) await c.add(new Request(u, { cache: "reload" })).catch(() => {});
});
self.addEventListener("message", e => { if (e.data === "revisar") e.waitUntil(rellenar().then(clips)); });
// Uno a uno y sin prisa, para no estorbar. Con el ahorro de datos puesto, cada clip se baja solo al verlo.
async function clips() {
  if (self.navigator.connection?.saveData) return;
  for (const u of VIDEOS) await clipEntero(new URL(u, self.registration.scope).href).catch(() => {});
}
async function clipEntero(url) {
  const c = await caches.open(CLIPS), hay = await c.match(url);
  if (hay) return hay;
  const res = await fetch(url);
  if (res.status === 200) await c.put(url, res.clone());
  return res;
}
// Los navegadores piden los vídeos por trozos (Safari lo exige): se guarda entero y se responde el trozo pedido.
async function clip(req) {
  const res = await clipEntero(req.url.split(/[?#]/)[0]), m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") || "");
  if (res.status !== 200 || !m || (!m[1] && !m[2])) return res;
  const todo = await res.arrayBuffer(), n = todo.byteLength;
  const a = m[1] ? +m[1] : Math.max(0, n - m[2]), b = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
  if (a > b) return new Response(null, { status: 416, headers: { "content-range": `bytes */${n}` } });
  return new Response(todo.slice(a, b + 1), { status: 206, headers: { "content-type": "video/mp4", "accept-ranges": "bytes", "content-range": `bytes ${a}-${b}/${n}`, "content-length": String(b - a + 1) } });
}

// Primero la copia guardada; si no está, la red (y se guarda). Las navegaciones sin conexión abren index.html.
self.addEventListener("fetch", e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || !url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  if (ES_CLIP(url)) return e.respondWith(clip(req).catch(() => Response.error()));
  const cacheName = ES_CAMARA(url) ? CAMARA : VERSION;
  e.respondWith(caches.match(req, { ignoreSearch: true, cacheName }).then(r => r || fetch(req).then(res => {
    if (res.ok) { const copia = res.clone(); caches.open(cacheName).then(c => c.put(req, copia)); }
    return res;
  }).catch(() => req.mode === "navigate" ? caches.match("index.html", { cacheName: VERSION }) : Response.error())));
});
