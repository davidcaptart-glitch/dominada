/* Dominada · la sesión en curso: series, descanso, cronómetro, sonido y cierre. */
import * as L from "./logica.js";
import * as DB from "./db.js";
import * as Suite from "./suite.js";
import { A, $app, esc, uLargo, hoy, fechaLarga, objetivoTxt, guardarEstado, guardarBorrador, ir, pantalla } from "./comun.js";
import { movimientoHTML } from "./movimiento.js";
import { tecnicaTxt } from "./pose.js";
import { apuntar } from "./guion.js";
import { recordsSesionHTML } from "./semana.js";
import { calentar, cortaDe, cambiosHTML, vHoy } from "./hoy.js";

/** Con `corta`, la versión de 15 minutos de lo que toca hoy. */
export function nuevoBorrador(corta = false) {
  const f = hoy();
  const plan = L.planDeHoy(A.cat, A.estado, f);
  const sesion = corta ? cortaDe(plan.sesion) : plan.sesion;
  A.borrador = {
    fecha: f, tipo: plan.tipo, nombre: sesion.nombre, empezada: Date.now(), calentamiento: corta ? sesion.calentamiento : calentar(sesion), ...(corta && { corta: true }),
    ejercicios: sesion.ejercicios.map(e => ({
      ...e, valores: Array(e.series).fill(e.modo === "prueba" ? "" : e.objetivo), sensacion: e.modo === "prueba" ? null : "plan",
      saltado: false, pruebas: []
    }))
  };
  guardarBorrador();
}
export function vSesion() {
  const b = A.borrador;
  if (!b) { setTimeout(() => ir("hoy")); return ""; }
  return `<header class="cab"><p class="fecha">${esc(fechaLarga(b.fecha))}</p><h1>${esc(b.nombre)}</h1></header>
    <button class="btn suave" data-acc="entrenador">▶ Seguir con el entrenador</button>
    ${calentamientoHTML(b.calentamiento)}
    ${b.ejercicios.map((e, i) => ejercicioHTML(e, i)).join("")}
    <button class="btn principal" data-acc="terminar">Terminar sesión</button>
    <button class="btn texto" data-acc="salir">Volver sin terminar</button>
    ${A.crono ? cronoHTML() : descansoHTML()}`;
}
/** Lista opcional: se puede quitar de la sesión y no cuenta para el plan. */
function calentamientoHTML(c) {
  if (!c) return "";
  const hechos = c.movimientos.filter(m => m.hecho).length;
  if (hechos === c.movimientos.length) return `<p class="nota">✓ Calentamiento hecho.</p>`;
  return `<section class="tarjeta calienta"><p class="cad">Opcional · ${Math.round(c.segundos / 60)} min</p><h3>Calentamiento</h3>
    <p class="nota">Suave y sin dolor. Si algo te molesta, sáltalo; si es un dolor agudo o no se va, no entrenes esa zona y consúltalo.</p>
    <ul>${c.movimientos.map((m, i) => `<li class="${m.hecho ? "hecho" : ""}"><b>${esc(m.nombre)}</b>
      ${m.unidad === "seg" ? `<button class="btn texto" data-acc="cal-tiempo" data-m="${i}">⏱ ${m.cantidad} s</button>` : `<span>${m.cantidad} reps${m.lado ? " por lado" : ""}</span>`}
      <button class="paso ${m.hecho ? "hecha" : "marcar"}" data-acc="cal-hecho" data-m="${i}" aria-pressed="${!!m.hecho}" aria-label="${esc(m.nombre)}: ${m.hecho ? "hecho. Desmarcar" : "marcar como hecho"}">✓</button>
      ${m.hecho ? "" : `<p>${esc(m.tecnica)}</p>`}</li>`).join("")}</ul>
    <button class="btn texto" data-acc="cal-quitar">Hoy no caliento aquí</button></section>`;
}
function ejercicioHTML(e, i) {
  const prueba = e.modo === "prueba";
  const sig = prueba && e.siguiente && Number(e.valores[0]) >= e.rango[1];
  const seg = e.unidad === "seg";
  const boton = s => {
    if (e.hechas?.[s]) return `<button class="paso hecha" data-acc="marcar" data-s="${s}" aria-label="Serie ${s + 1} hecha. Desmarcar">✓</button>`;
    if (seg) return `<button class="paso" data-acc="crono" data-s="${s}" aria-label="Cronometrar serie ${s + 1}${e.lado ? `, lado ${e.lados?.[s] ? 2 : 1}` : ""}">▶${e.lados?.[s] ? "2" : ""}</button>`;
    return prueba ? "<span></span>" : `<button class="paso marcar" data-acc="marcar" data-s="${s}" aria-label="Marcar serie ${s + 1} como hecha">✓</button>`;
  };
  return `<article class="ej ${e.saltado ? "saltado" : ""}" data-i="${i}">
    <p class="cad">${esc(e.cadenaNombre)}${e.modo === "descarga" ? ' · <span class="chip">descarga</span>' : ""}${prueba ? ' · <span class="chip prueba">prueba</span>' : ""}</p>
    <h3>${esc(e.nombre)}</h3>
    <p class="obj">${esc(objetivoTxt(e))}${e.lado ? " por lado" : ""}</p>
    <details><summary>Cómo se hace</summary>${movimientoHTML(e)}<p>${esc(e.tecnica)}</p>${e.nota ? `<p class="nota">${esc(e.nota)}</p>` : ""}
      <button class="btn texto" data-acc="ficha" data-cadena="${e.cadena}" data-paso="${e.paso}">Errores comunes y músculos</button></details>
    ${e.saltado ? `<p class="nota">Saltado: no cuenta para el plan.</p>` : `
    ${prueba ? `<p class="nota">Una serie al máximo con buena técnica${e.lado ? " (cuenta el lado más débil)" : ""}. Para cuando se rompa la técnica.</p>` : ""}
    <div class="series">${e.valores.map((v, s) => `
      <div class="serie"><span>${prueba ? "Máximo" : `Serie ${s + 1}`}<small>${seg ? "segundos" : "reps"}</small></span>
        <button class="paso" data-acc="menos" data-s="${s}" aria-label="Menos">−</button>
        <input type="number" inputmode="numeric" min="0" value="${esc(v)}" data-valor="${s}" placeholder="${uLargo(e.unidad)}" aria-label="${uLargo(e.unidad)} serie ${s + 1}">
        <button class="paso" data-acc="mas" data-s="${s}" aria-label="Más">+</button>
        ${boton(s)}
      </div>`).join("")}</div>
    ${sig ? `<button class="btn suave" data-acc="probar-sig">Te sobra · probar ahora: ${esc(e.siguiente)}</button>` : ""}
    ${prueba ? "" : `<div class="sens" role="group" aria-label="¿Cómo ha ido?">
      ${[["facil", "Fácil"], ["plan", "En plan"], ["duro", "Duro"]].map(([k, t]) => `
        <button class="${k} ${e.sensacion === k ? "on" : ""}" data-acc="sens" data-k="${k}" aria-pressed="${e.sensacion === k}">${t}</button>`).join("")}
    </div>`}`}
    <div class="acciones">
      ${e.saltado ? "" : `<button class="btn texto" data-acc="descanso" data-seg="${e.descanso}">⏱ Descanso ${String(e.descanso / 60).replace(".", ",")} min</button>`}
      <button class="btn texto" data-acc="saltar">${e.saltado ? "Hacerlo" : "Saltar"}</button>
    </div>
  </article>`;
}
/* Descanso: vive en el borrador ({ fin, total, nombre }; nombre solo en el calentamiento), así sigue corriendo aunque se recargue la app. */
export const restante = d => Math.max(0, Math.ceil((d.fin - Date.now()) / 1000));
const mmss = r => `${Math.floor(r / 60)}:${String(r % 60).padStart(2, "0")}`;
const textoDescanso = (d, r) => (r === 0 ? (d.nombre ? "¡Hecho!" : "¡A por la siguiente!") : `${d.nombre || "Descanso"} ${mmss(r)}`);
function descansoHTML() {
  const d = A.borrador?.descanso;
  if (!d) return "";
  const r = restante(d);
  return `<div class="descanso ${r === 0 ? "fin" : ""}" id="descanso"><i class="avance" style="width:${(r / d.total) * 100}%"></i>
    <span>${esc(textoDescanso(d, r))}</span>
    <button data-acc="desc-mas">+30 s</button><button data-acc="desc-fin">${r === 0 ? "Cerrar" : "Saltar"}</button></div>`;
}
export async function arrancarDescanso(seg, nombre) {
  A.borrador.descanso = { fin: Date.now() + seg * 1000, total: seg, avisado: false, nombre };
  await guardarBorrador();
  pintarSesionParcial();
}
/* Cronómetro de aguante: 5 s para colocarte, cuenta hacia arriba y pita al llegar al objetivo. Al parar, apunta los segundos. */
export const PREPARACION = 5;
function cronoHTML() {
  const c = A.crono, e = A.borrador.ejercicios[c.i];
  return `<div class="crono" id="crono" role="dialog" aria-label="Cronómetro">
    <p>${esc(e.nombre)}${e.lado ? ` · lado ${e.lados?.[c.s] ? 2 : 1}` : ""}</p>
    <strong id="crono-n">${textoCrono()}</strong>
    <p id="crono-t">${c.objetivo ? `Objetivo: ${c.objetivo} s` : "Aguanta tu máximo con buena técnica"}</p>
    <button class="btn suave" data-acc="crono-parar">Parar y apuntar</button>
    <button class="btn texto" data-acc="crono-cancelar">Cancelar</button></div>`;
}
const segCrono = () => Math.floor((Date.now() - A.crono.inicio) / 1000);
const textoCrono = () => { const n = segCrono(); return n < 0 ? `Prepárate ${-n}` : `${n} s`; };
export async function pararCrono() {
  const c = A.crono, e = A.borrador.ejercicios[c.i], n = Math.max(0, segCrono());
  A.crono = null;
  if (n > 0) {
    const completa = apuntar(e, c.s, n);
    if (!completa) e.valores[c.s] = n;   // de momento, lo del primer lado
    else return marcarHecha(e, c.s);
  }
  await guardarBorrador(); pintarSesionParcial();
}
export async function marcarHecha(e, s) {
  (e.hechas ||= [])[s] = true;
  const quedan = A.borrador.ejercicios.some(x => !x.saltado && x.valores.some((_, k) => !x.hechas?.[k]));
  if (quedan) return arrancarDescanso(e.descanso);
  A.borrador.descanso = null;
  await guardarBorrador(); pintarSesionParcial();
}
/* Un solo reloj para los dos. Cambia textos sin rehacer los botones, para no perder toques. */
let reloj = null;
export function arrancarReloj() {
  clearInterval(reloj);
  reloj = setInterval(() => {
    if (location.hash !== "#sesion" || !A.borrador) return clearInterval(reloj);
    const c = A.crono, d = A.borrador.descanso;
    if (c) {
      if (!document.getElementById("crono")) return;   // aún no se ha dibujado
      const n = segCrono();
      if (n !== c.visto) {
        c.visto = n;
        document.getElementById("crono-n").textContent = textoCrono();
        if (n < 0 && n >= -3) pitar(1, 660);
        if (n === 0) pitar(1, 990);
        if (c.objetivo && n >= c.objetivo && !c.avisado) {
          c.avisado = true; pitar(2);
          document.getElementById("crono-t").textContent = "¡Objetivo! Para cuando quieras.";
          document.getElementById("crono").classList.add("fin");
        }
      }
      return;
    }
    const el = document.getElementById("descanso");
    if (!d || !el) return;
    const r = restante(d);
    el.querySelector("span").textContent = textoDescanso(d, r);
    el.querySelector(".avance").style.width = `${(r / d.total) * 100}%`;
    el.classList.toggle("fin", r === 0);
    el.querySelector("[data-acc=desc-fin]").textContent = r === 0 ? "Cerrar" : "Saltar";
    if (r === 0 && !d.avisado) { d.avisado = true; guardarBorrador(); if (Date.now() - d.fin < 5000) pitar(2); }
  }, 200);
}
/* Sonido y vibración. El navegador solo deja sonar después de un toque, por eso se prepara en el primer clic. */
let audio = null;
export function prepararAudio() {
  if (A.estado?.config.sonido === false) return;
  try { audio ||= new AudioContext(); if (audio.state === "suspended") audio.resume(); } catch { /* sin sonido */ }
}
export function pitar(veces = 1, tono = 880) {
  navigator.vibrate?.(Array(veces).fill([150, 100]).flat());
  if (!audio || A.estado.config.sonido === false) return;
  for (let k = 0; k < veces; k++) {
    const t = audio.currentTime + k * 0.25, o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = tono; g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.2);
  }
}
/** Silbato de entrenador: un tono agudo que tiembla. Uno para parar, dos para empezar. */
export function silbato(veces = 1) {
  navigator.vibrate?.(Array(veces).fill([250, 100]).flat());
  if (!audio || A.estado.config.sonido === false) return;
  const dura = veces === 1 ? 0.7 : 0.25;
  for (let k = 0; k < veces; k++) {
    const t = audio.currentTime + k * 0.35, g = audio.createGain(), trino = audio.createOscillator(), hondo = audio.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.02); g.gain.setValueAtTime(0.22, t + dura - 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    trino.frequency.value = 38; hondo.gain.value = 160; trino.connect(hondo);
    for (const f of [2350, 2820]) { const o = audio.createOscillator(); o.type = "triangle"; o.frequency.value = f; hondo.connect(o.frequency); o.connect(g); o.start(t); o.stop(t + dura); }
    g.connect(audio.destination); trino.start(t); trino.stop(t + dura);
  }
}
/* Pantalla encendida durante la sesión: con el móvil bloqueado no sonaría el aviso. */
let bloqueo = null;
const enSesion = () => ["#sesion", "#entrenador"].includes(location.hash);
export async function pantallaEncendida() {
  if (bloqueo || !navigator.wakeLock || document.visibilityState !== "visible") return;
  try {
    bloqueo = await navigator.wakeLock.request("screen");
    bloqueo.addEventListener("release", () => { bloqueo = null; });
    if (!enSesion()) soltarPantalla();
  } catch { bloqueo = null; }
}
export function soltarPantalla() { bloqueo?.release().catch(() => {}); }
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !A.estado) return;
  if (enSesion()) pantallaEncendida();
  else if (["", "#hoy"].includes(location.hash)) Suite.semana().then(s => { A.plato = s; pantalla.pintar(); });   // puede haber cambiado el día o la semana de Plato
});
export function pintarSesionParcial() {
  if (location.hash === "#entrenador") return pantalla.guia();
  const y = window.scrollY;
  $app.innerHTML = vSesion();
  window.scrollTo(0, y);
}
export async function terminar() {
  const b = A.borrador;
  // Marcar es opcional: solo se avisa si has marcado alguna serie en esta sesión
  const usaMarcas = b.ejercicios.some(e => e.hechas?.some(Boolean));
  const sinMarcar = !usaMarcas ? 0 : b.ejercicios.filter(e => !e.saltado && e.modo !== "prueba")
    .reduce((n, e) => n + e.valores.filter((v, s) => Number(v) > 0 && !e.hechas?.[s]).length, 0);
  if (sinMarcar && !confirm(`${sinMarcar === 1 ? "Hay 1 serie sin marcar y contará" : `Hay ${sinMarcar} series sin marcar y contarán`} como hecha${sinMarcar === 1 ? "" : "s"}. Si no, cancela y ponla${sinMarcar === 1 ? "" : "s"} a 0. ¿Terminar?`)) return;
  const ejercicios = b.ejercicios.map(e => {
    let paso = e.paso, nombre = e.nombre, valores = e.saltado ? [] : e.valores.map(Number).filter(v => Number.isFinite(v) && v > 0);
    // Si probó el paso siguiente y no le salió casi nada, se queda con el resultado del paso que sí superó
    if (e.modo === "prueba" && e.pruebas.length && valores.length) {
      const p = L.paso(A.cat, e.cadena, paso);
      if (valores[0] < Math.ceil(p.rango[0] / 2)) { const ant = e.pruebas[e.pruebas.length - 1]; paso = ant.paso; valores = [ant.valor]; nombre = ant.nombre ?? L.variante(L.paso(A.cat, e.cadena, paso), A.estado.config.equipo).nombre; }
    }
    return { cadena: e.cadena, paso, pasoId: L.paso(A.cat, e.cadena, paso).id, nombre, unidad: L.paso(A.cat, e.cadena, paso).unidad,
             modo: e.modo, objetivo: e.objetivo, series: valores, previstas: e.previstas, ...(e.normales && { normales: e.normales }), sensacion: e.sensacion || "plan", pruebas: e.pruebas,
             ...(!e.saltado && e.camara && { camara: e.camara.filter(Boolean) }) };
  });
  if (ejercicios.every(e => !e.series.length) && !confirm("No has apuntado nada. ¿Terminar igualmente?")) return;
  const sesion = { id: `${b.fecha}-${Date.now()}`, fecha: b.fecha, tipo: b.tipo, nombre: b.nombre,
                   minutos: Math.round((Date.now() - b.empezada) / 60000), ejercicios, ...(b.corta && { corta: true }) };
  if (A.plato[b.fecha]?.deficit) sesion.deficit = true;   // con déficit se progresa con más calma
  const r = L.cerrarSesion(A.cat, A.estado, sesion);
  sesion.cambios = r.cambios;
  sesion.carga = L.cargaDelDia(sesion);
  A.estado = r.estado;
  A.sesiones.unshift(sesion);
  A.borrador = null; A.crono = null;
  await Promise.all([guardarEstado(), DB.guardarSesion(sesion), guardarBorrador()]);
  A.resumen = sesion;
  ir("resumen");
}
export function vResumen() {
  const s = A.resumen || A.sesiones[0];
  if (!s) return vHoy();
  const series = s.ejercicios.reduce((a, e) => a + e.series.length, 0);
  return `<header class="cab"><p class="fecha">${esc(fechaLarga(s.fecha))}</p><h1>Sesión <em>hecha</em></h1>
    <p class="sub">${esc(s.nombre)} · ${series} ${series === 1 ? "serie" : "series"}${s.minutos ? ` · ${s.minutos} min` : ""}</p></header>
    ${recordsSesionHTML(s)}
    <h2>Así queda tu plan</h2>
    ${cambiosHTML(s.cambios)}
    ${s.corta ? `<p class="nota">Lo que hoy no ha entrado sigue igual y te espera en su próxima sesión.</p>` : ""}
    ${s.ejercicios.some(e => tecnicaTxt(e.camara)) ? `<h2>Lo que ha visto la cámara</h2><ul class="hechos tarjeta">${s.ejercicios.filter(e => tecnicaTxt(e.camara)).map(e => `<li><b>${esc(e.nombre)}</b><small>${esc(tecnicaTxt(e.camara))}</small></li>`).join("")}</ul>` : ""}
    <button class="btn principal" data-acc="a-hoy">Hecho</button>`;
}
