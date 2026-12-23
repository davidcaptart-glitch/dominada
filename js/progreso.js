/* Dominada · progreso, historial y gráfica de cada cadena. */
import * as L from "./logica.js";
import { tecnicaTxt } from "./pose.js";
import { A, esc, u, SERIES_TXT, fechaLarga, fechaCorta } from "./comun.js";
import { cambiosHTML } from "./hoy.js";
import { mapaHTML } from "./musculos.js";
import { semanasHTML, recordsHTML } from "./semana.js";

export function vProgreso() {
  const eq = A.estado.config.equipo;
  const fig = A.estado.figura && L.figura(A.cat, A.estado.figura);
  const cadenas = [...(fig ? [fig] : []), ...A.cat.cadenas].map(c => {
    const s = A.estado.cadenas[c.id], p = c.pasos[s.paso];
    const pct = s.calibrar ? 0 : Math.round(((s.objetivo - p.rango[0]) / Math.max(1, p.rango[1] - p.rango[0])) * 100);
    const estadoTxt = s.calibrar ? "Prueba pendiente" : s.descarga ? `Descarga · luego ${SERIES_TXT(s.objetivo, p.unidad)}` : SERIES_TXT(s.objetivo, p.unidad);
    return `<article class="tarjeta cadena">
      <div class="cab-cad"><div><p class="cad">${esc(c.nombre)} · paso ${s.paso + 1} de ${c.pasos.length}</p>
        <h3>${esc(L.variante(p, eq).nombre)}</h3></div><span class="obj">${esc(estadoTxt)}</span></div>
      <div class="barra" title="Dentro del paso: de ${p.rango[0]} a ${p.rango[1]}"><i style="width:${Math.max(4, pct)}%"></i></div>
      <p class="nota">Para subir: ${SERIES_TXT(p.rango[1], p.unidad)}${p.lado ? " por lado" : ""} con buena técnica.</p>
      <a class="enlace" href="#cadena/${c.id}">Ver gráfica e historial</a>
    </article>`;
  }).join("");
  const hist = A.sesiones.slice(0, 20).map(s => `
    <details class="hist"><summary><b>${esc(s.nombre)}</b><span>${esc(fechaLarga(s.fecha))}</span></summary>${cambiosHTML(s.cambios)}</details>`).join("");
  return `<header class="cab"><h1>Progreso</h1><p class="sub">${A.sesiones.length} ${A.sesiones.length === 1 ? "sesión hecha" : "sesiones hechas"}</p></header>
    ${semanasHTML()}
    ${recordsHTML()}
    ${mapaHTML()}
    <h2>Cadenas</h2>
    ${cadenas}
    <h2>Historial</h2>${hist || `<p class="nota">Aún no hay sesiones.</p>`}`;
}
const SENS = { facil: "Fácil", plan: "En plan", duro: "Duro" };
const puntosDe = id => L.historial(A.cat, A.sesiones, id).filter(p => p.modo !== "descarga");
const lecturaHTML = p => `<b>${esc(fechaCorta(p.fecha))}</b> · ${esc(p.nombre)}: ${u(p.unidad, p.mejor)}${p.unidad === "reps" ? (p.mejor === 1 ? " rep" : " reps") : ""}`;
const G = { ancho: 340, izq: 52, der: 14, arr: 12, aba: 26 };
function graficaHTML(pts) {
  const min = Math.min(...pts.map(p => p.paso)), max = Math.max(...pts.map(p => p.paso)) + 1;
  const alto = Math.max(170, Math.min(300, (max - min) * 44 + G.arr + G.aba));
  const t0 = +L.deISO(pts[0].fecha), t1 = +L.deISO(pts[pts.length - 1].fecha);
  const x = f => t1 === t0 ? (G.izq + G.ancho - G.der) / 2 : G.izq + 8 + ((+L.deISO(f) - t0) / (t1 - t0)) * (G.ancho - G.der - G.izq - 16);
  const y = n => alto - G.aba - ((n - min) / (max - min)) * (alto - G.arr - G.aba);
  const xy = pts.map(p => [x(p.fecha).toFixed(1), y(p.nivel).toFixed(1)]);
  let ejes = "";
  for (let n = min; n <= max; n++) ejes += `<line x1="${G.izq}" x2="${G.ancho - G.der}" y1="${y(n)}" y2="${y(n)}"/>`;
  for (let n = min; n < max; n++) ejes += `<text x="0" y="${y(n + 0.5) + 4}">Paso ${n + 1}</text>`;
  ejes += `<text x="${x(pts[0].fecha)}" y="${alto - 6}" text-anchor="${t1 === t0 ? "middle" : "start"}">${esc(fechaCorta(pts[0].fecha))}</text>`;
  if (t1 !== t0) ejes += `<text x="${x(pts[pts.length - 1].fecha)}" y="${alto - 6}" text-anchor="end">${esc(fechaCorta(pts[pts.length - 1].fecha))}</text>`;
  const puntos = pts.length <= 25 ? xy.map(([a, b]) => `<circle cx="${a}" cy="${b}" r="4"/>`).join("") : "";
  const [ux, uy] = xy[xy.length - 1];
  return `<p class="lectura" id="lectura">${lecturaHTML(pts[pts.length - 1])}</p>
    <svg id="grafica" class="grafica" viewBox="0 0 ${G.ancho} ${alto}" role="img" aria-label="Nivel en la cadena a lo largo del tiempo, de ${esc(fechaCorta(pts[0].fecha))} a ${esc(fechaCorta(pts[pts.length - 1].fecha))}. Los datos están en la lista de sesiones.">
      <g class="ejes">${ejes}</g><polyline points="${xy.map(p => p.join()).join(" ")}"/>${puntos}
      <line id="cursor" x1="${ux}" x2="${ux}" y1="${G.arr}" y2="${alto - G.aba}"/><circle id="foco" cx="${ux}" cy="${uy}" r="6"/></svg>`;
}
export function activarGrafica() {
  const svg = document.getElementById("grafica");
  if (!svg) return;
  const pts = puntosDe(location.hash.split("/")[1]);
  const xy = svg.querySelector("polyline").getAttribute("points").split(" ").map(p => p.split(",").map(Number));
  const mover = ev => {
    const r = svg.getBoundingClientRect(), px = ((ev.clientX - r.left) / r.width) * G.ancho;
    let k = 0;
    xy.forEach(([a], i) => { if (Math.abs(a - px) <= Math.abs(xy[k][0] - px)) k = i; });
    const cur = document.getElementById("cursor"), foco = document.getElementById("foco");
    cur.setAttribute("x1", xy[k][0]); cur.setAttribute("x2", xy[k][0]);
    foco.setAttribute("cx", xy[k][0]); foco.setAttribute("cy", xy[k][1]);
    document.getElementById("lectura").innerHTML = lecturaHTML(pts[k]);
  };
  svg.addEventListener("pointermove", mover);
  svg.addEventListener("pointerdown", mover);
}
export function vCadena(id) {
  const c = L.cadena(A.cat, id);
  if (!c) return vProgreso();
  const todo = L.historial(A.cat, A.sesiones, id), pts = puntosDe(id);
  const filas = [...todo].reverse().slice(0, 60).map(p => `<tr><td>${esc(fechaCorta(p.fecha))}</td>
    <td>${esc(p.nombre)}<small>Paso ${p.paso + 1}</small>${tecnicaTxt(p.camara) ? `<small>Cámara: ${esc(tecnicaTxt(p.camara))}</small>` : ""}</td>
    <td>${p.series.join(" · ")}${p.unidad === "seg" ? " s" : ""}<small>${p.modo === "prueba" ? "Prueba" : p.modo === "descarga" ? "Descarga" : SENS[p.sensacion] || ""}</small></td></tr>`).join("");
  return `<header class="cab"><p class="fecha"><a href="#progreso">← Progreso</a></p><h1>${esc(c.nombre)}</h1></header>
    ${pts.length ? `<div class="tarjeta">${graficaHTML(pts)}
      <p class="nota">Cada franja es un paso. Arriba del todo de la franja está lo que hace falta para subir. ${todo.length > pts.length ? "Las descargas no se dibujan." : ""}</p></div>` : ""}
    ${todo.length ? `<h2>Sesiones</h2><table class="tabla"><thead><tr><th>Fecha</th><th>Ejercicio</th><th>Series</th></tr></thead><tbody>${filas}</tbody></table>
      ${todo.length > 60 ? `<p class="nota">Se muestran las 60 últimas de ${todo.length}.</p>` : ""}`
      : `<p class="nota">Aún no has entrenado esta cadena. Cuando lo hagas, aquí verás cómo avanzas.</p>`}`;
}
