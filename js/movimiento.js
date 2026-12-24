/* Dominada · cómo se ve un ejercicio: el clip de ejemplo si lo hay y, si no, la figura dibujada. */
import { dibujoHTML } from "./dibujo.js";
import { videoDe } from "./videos.js";

const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const sinVideo = new Set();   // los que han fallado (sin conexión): se dibujan hasta volver a abrir la app
export function movimientoHTML(e) {
  const v = videoDe(e.nombre);
  if (!v || quieto() || sinVideo.has(v)) return dibujoHTML(e, quieto());
  return `<video class="dibujo clip" src="${v}" data-paso-id="${e.pasoId || e.id || ""}" data-nombre="${e.nombre}" autoplay loop muted playsinline disablepictureinpicture disableremoteplayback aria-hidden="true"></video>`;
}
document.addEventListener("error", ev => {
  const el = ev.target;
  if (!el.classList?.contains("clip")) return;
  sinVideo.add(el.getAttribute("src"));
  el.outerHTML = dibujoHTML({ pasoId: el.dataset.pasoId, nombre: el.dataset.nombre }, quieto());
}, true);
// Algunos móviles paran los vídeos al volver a la app
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") document.querySelectorAll("video.clip").forEach(v => v.play().catch(() => {})); });
