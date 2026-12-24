/* Dominada · llevar el entreno a otra pantalla: pantalla completa, otra ventana del PC o la tele, si el navegador la encuentra.
   Solo sale lo que se ve en el entrenador (ejercicio, cuenta y consejo). Nunca la cámara ni tus datos. */
export const CANAL = "dominada-tele";
let canal = null, conexion = null, peticion = null, hay = false, ultimo = null, alCambiar = () => {}, alTeclear = () => {}, saludo = 0;

export function abrir(cambia, teclea) {
  alCambiar = cambia; alTeclear = teclea;
  if (canal) return;
  canal = new BroadcastChannel(CANAL);
  canal.onmessage = ev => oir(ev.data);
  if (!window.PresentationRequest || peticion) return;
  peticion = new PresentationRequest([new URL("tele.html", location.href.split("#")[0]).href]);
  peticion.getAvailability().then(d => { hay = d.value; d.onchange = () => { hay = d.value; alCambiar(); }; alCambiar(); }).catch(() => {});
}
/** La otra pantalla saluda cada 2 segundos y manda las teclas que se pulsan en ella. */
function oir(d) {
  if (d === "hola") { saludo = Date.now(); if (ultimo) canal?.postMessage(ultimo); }
  else if (typeof d?.tecla === "string") alTeclear(d.tecla);
}
/** ¿Hay otra pantalla abierta ahora? Entonces el entreno sigue aunque esta ventana quede tapada. */
export const conectada = () => Date.now() - saludo < 5000 || conexion?.state === "connected";
export function cerrar() {
  canal?.close(); canal = null; ultimo = null; saludo = 0;
  try { conexion?.terminate(); } catch { /* ya estaba cerrada */ }
  conexion = null;
}
export function enviar(m) {
  ultimo = { app: "dominada", ...m };
  canal?.postMessage(ultimo);
  if (conexion?.state === "connected") conexion.send(JSON.stringify(ultimo));
}
export const hayTele = () => hay;
export async function aLaTele() {
  conexion = await peticion.start();   // el navegador enseña la lista de pantallas
  conexion.onconnect = () => { if (ultimo) conexion.send(JSON.stringify(ultimo)); };
  conexion.onmessage = ev => { try { oir(JSON.parse(ev.data)); } catch { /* mensaje ajeno */ } };
}
export const otraVentana = () => window.open("tele.html", "dominada-tele", "popup,width=1280,height=720");
export const enPC = () => matchMedia("(hover: hover) and (pointer: fine)").matches;
export const puedeCompleta = () => !!document.documentElement.requestFullscreen;
export const completa = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
