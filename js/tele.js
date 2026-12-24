/* Dominada · la segunda pantalla (tele.html). Solo enseña lo que le manda el entrenador; no guarda ni lee nada.
   Le llega por BroadcastChannel (otra ventana del mismo navegador) o por la conexión del navegador con la tele. */
import { movimientoHTML } from "./movimiento.js";
import { CANAL } from "./pantallas.js";

const $ = id => document.getElementById(id), LARGO = 2 * Math.PI * 54;
let ultimo = null, visto = 0;
function pintar(m) {
  if (m?.app !== "dominada") return;
  visto = Date.now();
  document.body.dataset.fase = m.fase;
  for (const k of ["cad", "titulo", "meta", "numero", "pie", "texto", "consejo", "despues"]) if ($(k).textContent !== (m[k] || "")) $(k).textContent = m[k] || "";
  $("consejo").classList.toggle("mal", !!m.mal);
  $("anillo").hidden = m.numero === "";
  $("arco").style.strokeDashoffset = LARGO * (1 - Math.max(0, Math.min(1, m.parte || 0)));
  const clave = JSON.stringify(m.ejercicio);
  if (clave !== ultimo) { ultimo = clave; $("figura").innerHTML = m.ejercicio ? movimientoHTML(m.ejercicio) : ""; }   // sin repintar, el vídeo no salta
}
const espera = () => pintar({ app: "dominada", fase: "espera", titulo: "Dominada", texto: "Empieza el entreno y aquí verás qué toca, cuánto falta y cómo se hace.", numero: "", ejercicio: null });
espera(); visto = 0;

const canal = new BroadcastChannel(CANAL);
canal.onmessage = ev => pintar(ev.data);
canal.postMessage("hola");
setInterval(() => canal.postMessage("hola"), 2000);
let tele = null;   // la conexión, si esto es una tele
navigator.presentation?.receiver?.connectionList.then(lista => {
  const oir = c => { tele = c; c.onmessage = ev => { try { pintar(JSON.parse(ev.data)); } catch { /* mensaje ajeno */ } }; };
  lista.connections.forEach(oir);
  lista.onconnectionavailable = ev => oir(ev.connection);
}).catch(() => {});
// Si el entrenador se cierra sin avisar, vuelve a la espera
setInterval(() => { if (visto && Date.now() - visto > 8000) { espera(); visto = 0; } }, 2000);
const completa = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {});
document.addEventListener("click", completa);
document.addEventListener("keydown", ev => {
  if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (ev.key === "f" || ev.key === "F") return completa();
  if (![" ", "Enter", "ArrowRight", "MediaPlayPause"].includes(ev.key)) return;
  ev.preventDefault();
  if (tele?.state === "connected") tele.send(JSON.stringify({ tecla: ev.key })); else canal.postMessage({ tecla: ev.key });
});
let luz = null;
const encendida = async () => { if (document.visibilityState === "visible") try { luz = await navigator.wakeLock?.request("screen"); } catch { luz = null; } };
encendida(); document.addEventListener("visibilitychange", encendida);
