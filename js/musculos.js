/* Dominada · silueta muscular y ficha de ejercicio. */
import * as L from "./logica.js";
import * as P from "./plazos.js";
import { dibujoHTML } from "./dibujo.js";
import { A, esc, SERIES_TXT, enLista, hoy } from "./comun.js";

export const nombreMusculo = id => A.cat.musculos.nombres[id];
const minus = id => nombreMusculo(id).toLowerCase();
export const seriesTxt = n => `${String(Math.round(n * 2) / 2).replace(".", ",")} ${n === 1 ? "serie" : "series"}`;

/** Figura animada del ejercicio; quieta (principio y final) si el móvil pide menos movimiento. */
export const movimientoHTML = e => dibujoHTML(e, matchMedia("(prefers-reduced-motion: reduce)").matches);

/** Silueta de frente y de espalda. niveles = { musculo: 0..3 }. Con `tocar`, cada músculo responde al toque. */
export function siluetaHTML(niveles, etiqueta, tocar = false) {
  const vista = (v, x) => `<g transform="translate(${x})">${Object.entries(A.cat.musculos.silueta[v]).map(([id, ps]) => `
    <g class="${id === "cuerpo" ? "cuerpo" : `m${niveles[id] || 0}`}" ${tocar && id !== "cuerpo" ? `data-acc="musculo" data-m="${id}"` : ""}>${ps.map(p => `<polygon points="${p}"/>`).join("")}</g>`).join("")}</g>`;
  return `<svg class="silueta" viewBox="-20 -10 2240 2230" role="img" aria-label="${esc(etiqueta)}">${vista("frente", 0)}${vista("espalda", 1200)}</svg>`;
}

/** Series de los últimos 7 días: silueta por tramos y la misma información en lista. */
export function mapaHTML() {
  const series = P.seriesSemana(A.cat, A.sesiones, hoy());
  const ids = Object.keys(A.cat.musculos.nombres).sort((a, b) => (series[b] || 0) - (series[a] || 0));
  const niveles = Object.fromEntries(ids.map(id => [id, P.tramo(series[id])]));
  return `<section class="tarjeta"><h3>Músculos de los últimos 7 días</h3>
    <p class="lectura" id="musculo-lectura" role="status">${ids.some(id => series[id]) ? "Toca un músculo para ver sus series." : "Aún no hay series esta semana."}</p>
    ${siluetaHTML(niveles, "Silueta de frente y de espalda. Las series de cada músculo están en la lista.", true)}
    <ul class="leyenda tramos"><li class="m0">Nada</li><li class="m1">Menos de 4</li><li class="m2">De 4 a 8,5</li><li class="m3">9 o más series</li></ul>
    <details><summary>Ver la lista</summary><ul class="lista-m">${ids.map(id => `<li><span>${esc(nombreMusculo(id))}</span><b>${seriesTxt(series[id] || 0)}</b></li>`).join("")}</ul></details>
    <p class="nota">Una serie cuenta entera para los músculos principales y media para los que ayudan. Es una orientación, no una medida.</p></section>`;
}
export function leerMusculo(id) {
  document.getElementById("musculo-lectura").innerHTML = `<b>${esc(nombreMusculo(id))}</b>: ${seriesTxt(P.seriesSemana(A.cat, A.sesiones, hoy())[id] || 0)}`;
}

/** Ficha de un paso de una cadena o de una figura. El <dialog> está en index.html y sirve para todas las pantallas. */
export function abrirFicha(cadenaId, i) {
  const c = L.cadena(A.cat, cadenaId), p = c.pasos[i], s = A.estado.cadenas[cadenaId];
  const v = L.variante(p, A.estado.config.equipo), m = P.musculosDe(A.cat, { cadena: cadenaId, paso: i, nombre: v.nombre });
  const usos = A.cat.figuras.filter(f => (L.requisitos(A.cat, f.id)[cadenaId] ?? -1) >= i).map(f => f.nombre);
  const sig = c.pasos[i + 1], quedan = i - (s?.paso ?? 0);
  const donde = quedan < 0 ? "✓ Superado" : quedan === 0 && s ? (s.calibrar ? "Estás aquí · prueba pendiente" : `Estás aquí · ${SERIES_TXT(s.objetivo, p.unidad)}`)
    : quedan === 0 ? "Es el primer paso" : quedan === 1 ? "Es tu próximo paso" : `Te faltan ${quedan} pasos`;
  const niveles = Object.fromEntries([...m.ayudan.map(x => [x, 1]), ...m.principales.map(x => [x, 3])]);
  const d = document.getElementById("ficha");
  d.innerHTML = `<p class="cad">${esc(c.nombre)} · paso ${i + 1} de ${c.pasos.length}</p>
    <h3 id="ficha-t">${esc(p.nombre)}</h3>
    <p class="nota">${donde}</p>
    ${movimientoHTML({ pasoId: p.id, nombre: v.nombre })}
    <p>${esc(p.tecnica)}</p>
    ${v.nombre !== p.nombre ? `<p><b>Con tu equipo:</b> ${esc(v.nombre)}.</p>` : ""}
    ${v.nota ? `<p class="nota">${esc(v.nota)}</p>` : ""}
    <h4>Errores comunes</h4><ul class="errores">${p.errores.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
    <h4>Músculos</h4>
    <div class="fila-m">${siluetaHTML(niveles, "Músculos que trabaja, de frente y de espalda")}
      <div><p><b>Principales:</b> ${esc(enLista(m.principales.map(minus)))}.</p><p class="nota"><b>Ayudan:</b> ${esc(enLista(m.ayudan.map(minus)))}.</p></div></div>
    <h4>Para superarlo</h4><p>${SERIES_TXT(p.rango[1], p.unidad)}${p.lado ? " por lado" : ""} con buena técnica.</p>
    ${sig ? `<p><b>Prepara para:</b> ${esc(sig.nombre)}.</p>` : ""}
    ${usos.length ? `<p><b>Sirve para:</b> ${esc(usos.join(", "))}.</p>` : ""}
    <button class="btn" data-acc="cerrar-ficha">Cerrar</button>`;
  d.showModal();
  d.scrollTop = 0;
}
