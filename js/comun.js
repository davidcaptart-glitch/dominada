/* Dominada · lo que comparten las pantallas: datos en memoria, textos, fechas y guardado. */
import * as L from "./logica.js";
import * as DB from "./db.js";
import * as E from "./estado.js";

export const VERSION_APP = 10;   // súbela junto a VERSION en sw.js en cada cambio
export const $app = document.getElementById("app");
export const A = { cat: null, estado: null, sesiones: [], borrador: null, alta: null, resumen: null, crono: null, plato: {} };   // plato: lo que dice Plato de cada día
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const u = (unidad, n) => (unidad === "seg" ? `${n} s` : `${n}`);
export const uLargo = (unidad) => (unidad === "seg" ? "segundos" : "reps");
export const SERIES_TXT = (n, unidad) => `${L.SERIES} × ${unidad === "seg" ? n + " s" : n + " reps"}`;
export const objetivoTxt = e => e.modo === "prueba" ? "Prueba: tu máximo" : `${e.series} × ${u(e.unidad, e.objetivo)}${e.unidad === "reps" ? " reps" : ""}`;
export const fechaLarga = iso => { const d = L.deISO(iso); return `${L.DIAS[L.diaSemana(iso)].toLowerCase()} ${d.getDate()} de ${d.toLocaleDateString("es-ES", { month: "long" })}`; };
export const fechaCorta = iso => L.deISO(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
export const cuando = (iso, desde) => {
  const n = Math.round((L.deISO(iso) - L.deISO(desde)) / 864e5);
  return n === 0 ? "hoy" : n === 1 ? "mañana" : `el ${L.DIAS[L.diaSemana(iso)].toLowerCase()}`;
};
export const enLista = xs => xs.length > 1 ? `${xs.slice(0, -1).join(", ")} y ${xs.at(-1)}` : xs.join("");
/** Una horquilla de semanas en palabras, redondeada según lo lejos que quede. */
export function plazoTxt([a, b]) {
  const de = (x, y, uno, varios) => (x === y ? (x === 1 ? `1 ${uno}` : `${x} ${varios}`) : `${x} a ${y} ${varios}`);
  if (b <= 16) return de(Math.max(1, Math.round(a)), Math.max(1, Math.ceil(b)), "semana", "semanas");
  if (b <= 104) return de(Math.max(1, Math.round(a / 4.35)), Math.round(b / 4.35), "mes", "meses");
  const medios = x => String(Math.max(0.5, Math.round(x / 26) / 2)).replace(".", ",");
  return medios(a) === medios(b) ? `${medios(a)} años` : `${medios(a)} a ${medios(b)} años`;
}
export const hoy = () => L.hoyISO();
export const guardarEstado = () => DB.guardar("estado", E.sellarEstado(A.cat, A.estado));
export const guardarBorrador = () => (A.borrador ? DB.guardar("borrador", A.borrador) : DB.borrar("borrador"));
export function aviso(texto) {
  const t = document.createElement("div");
  t.className = "toast"; t.textContent = texto; document.body.append(t);
  setTimeout(() => t.remove(), Math.max(2600, texto.length * 60));   // los largos, más tiempo para leerlos
}
/** app.js pone aquí la función que dibuja la pantalla: así las pantallas no dependen de app.js. */
export const pantalla = { pintar() {}, guia() {} };   // guia: la del entrenador, en entrenador.js
export const ir = ruta => { if (location.hash !== "#" + ruta) location.hash = ruta; else pantalla.pintar(); };
