/* Dominada · récords y resumen semanal: lo que se ve en Hoy, en el resumen de la sesión y en Progreso. */
import * as L from "./logica.js";
import * as P from "./plazos.js";
import * as M from "./marcas.js";
import { A, esc, hoy, u, fechaCorta } from "./comun.js";
import { siluetaHTML } from "./musculos.js";

const marca = m => `${u(m.unidad, m.valor)}${m.unidad === "seg" ? "" : m.valor === 1 ? " rep" : " reps"}${m.lado ? " por lado" : ""}`;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const listaRecords = rs => `<ul class="records">${rs.map(r => `<li><i aria-hidden="true">★</i><div><b>${esc(r.nombre)}</b><small>Antes, ${u(r.unidad, r.antes)}</small></div><strong>${marca(r)}</strong></li>`).join("")}</ul>`;

/** Los récords de la sesión que acabas de guardar. */
export function recordsSesionHTML(s) {
  const rs = M.batidos(A.cat, A.sesiones, s);
  return rs.length ? `<section class="tarjeta lograda"><h3>${rs.length === 1 ? "¡Nuevo récord!" : `¡${rs.length} récords nuevos!`}</h3>${listaRecords(rs)}</section>` : "";
}

/** En Progreso: el récord de tu ejercicio más avanzado de cada cadena, y todos los demás plegados. */
export function recordsHTML() {
  const todos = M.records(A.cat, A.sesiones);
  if (!todos.length) return `<h2>Récords</h2><p class="nota">Aquí verás tu mejor serie de cada ejercicio.</p>`;
  const fila = r => `<li><div><span class="cad">${esc(L.cadena(A.cat, r.cadena).nombre)}</span><b>${esc(r.nombre)}</b><small>${esc(fechaCorta(r.fecha))}${r.veces ? ` · mejorado ${plural(r.veces, "vez", "veces")}` : ""}</small></div><strong>${marca(r)}</strong></li>`;
  const cadenas = [...A.cat.cadenas, ...A.cat.figuras].map(c => c.id), primeros = cadenas.map(id => todos.find(r => r.cadena === id)).filter(Boolean);
  const resto = todos.filter(r => !primeros.includes(r)).sort((a, b) => cadenas.indexOf(a.cadena) - cadenas.indexOf(b.cadena));
  return `<h2>Récords</h2><section class="tarjeta"><p class="nota">Tu mejor serie en el ejercicio más avanzado de cada cadena.</p><ul class="records solo">${primeros.map(fila).join("")}</ul>
    ${resto.length ? `<details><summary>Ver los anteriores (${resto.length})</summary><ul class="records solo">${resto.map(fila).join("")}</ul></details>` : ""}</section>`;
}

/** Barras con las series de las últimas semanas. Cada barra abre su resumen. */
export function semanasHTML(elegida) {
  const s = M.ultimasSemanas(A.sesiones, P.lunesDe(hoy())), max = Math.max(1, ...s.map(x => x.series));
  if (!s.some(x => x.series)) return "";
  return `<section class="tarjeta"><h3>Series por semana</h3><div class="barras">${s.map(x => `
      <a href="#semana/${x.lunes}" class="${x.lunes === elegida ? "on" : ""}" ${x.lunes === elegida ? `aria-current="page"` : ""} aria-label="Semana del ${esc(fechaCorta(x.lunes))}: ${plural(x.series, "serie", "series")} en ${plural(x.sesiones, "sesión", "sesiones")}">
        <b>${x.series}</b><i style="height:${Math.round((x.series / max) * 84)}px"></i><small>${esc(fechaCorta(x.lunes))}</small></a>`).join("")}</div>
    <p class="nota">Toca una semana para ver su resumen.</p></section>`;
}

/** En Hoy: la semana pasada, hasta que entrenas en la nueva. Si no entrenaste, no se dice nada. */
export function semanaPasadaHTML() {
  const lunes = P.lunesDe(hoy()), pasada = L.sumarDias(lunes, -7), s = M.semana(A.cat, A.sesiones, pasada);
  if (!s.sesiones.length || A.sesiones.some(x => x.fecha >= lunes)) return "";
  const extra = [s.records.length && plural(s.records.length, "récord", "récords"), s.estrenos.length && plural(s.estrenos.length, "ejercicio nuevo", "ejercicios nuevos")].filter(Boolean);
  return `<a class="tarjeta pasada" href="#semana/${pasada}"><span class="cad">Tu semana pasada</span><b>${hechasTxt(s, pasada)}${extra.length ? ` · ${extra.join(" · ")}` : ""}</b><small>Ver el resumen →</small></a>`;
}
/** Las previstas solo se saben de la semana actual y de la anterior. */
const cierre = lunes => {
  if (A.estado.semana?.lunes === lunes) { const v = P.verSemana(A.cat, A.estado, A.sesiones); return { previstas: v.previstas, hitos: v.hitos.length, cumplidos: v.hitos.filter(h => h.cumplido).length }; }
  return A.estado.semanaPasada?.lunes === lunes ? A.estado.semanaPasada : null;
};
function hechasTxt(s, lunes) {
  const n = s.sesiones.length, prev = cierre(lunes)?.previstas;
  return prev > n ? `${n} de ${plural(prev, "sesión", "sesiones")}` : plural(n, "sesión", "sesiones");
}

export function vSemana(param) {
  const esta = P.lunesDe(hoy()), fechaOk = /^\d{4}-\d{2}-\d{2}$/.test(param || "") && L.hoyISO(L.deISO(param)) === param;
  const lunes = fechaOk && param <= hoy() ? P.lunesDe(param) : esta, s = M.semana(A.cat, A.sesiones, lunes), c = cierre(lunes);
  const musculos = P.seriesSemana(A.cat, A.sesiones, L.sumarDias(lunes, 6));
  const dif = s.series - s.antes, ahora = lunes === esta;
  const cifra = (n, t) => `<li><strong>${n}</strong><span>${t}</span></li>`;
  const sig = ahora ? P.proximasSemanas(A.cat, A.estado, A.sesiones, hoy(), 1)[0] : null;
  return `<header class="cab"><p class="fecha"><a href="#progreso">← Progreso</a></p><h1>${ahora ? "Esta <em>semana</em>" : lunes === L.sumarDias(esta, -7) ? "Semana <em>pasada</em>" : "Tu <em>semana</em>"}</h1>
      <p class="sub">Del ${esc(fechaCorta(lunes))} al ${esc(fechaCorta(L.sumarDias(lunes, 6)))}</p></header>
    ${semanasHTML(lunes)}
    ${!s.sesiones.length ? `<p class="nota">${ahora ? "Aún no has entrenado esta semana." : "Esta semana no entrenaste. No pasa nada: el plan te espera donde lo dejaste."}</p>` : `
    <ul class="cifras">${cifra(s.sesiones.length, `${s.sesiones.length === 1 ? "sesión" : "sesiones"}${c?.previstas > s.sesiones.length ? ` de ${c.previstas}` : ""}`)}${cifra(s.series, s.series === 1 ? "serie" : "series")}${c?.hitos ? cifra(`${c.cumplidos}/${c.hitos}`, "hitos") : cifra(s.records.length, s.records.length === 1 ? "récord" : "récords")}</ul>
    ${!ahora && s.antes && dif > 0 ? `<p class="nota centro">${plural(dif, "serie", "series")} más que la semana anterior.</p>` : ""}
    ${s.logros.length ? `<section class="tarjeta lograda"><h3>★ ¡Figura conseguida!</h3><p>${s.logros.map(esc).join(", ")}</p></section>` : ""}
    ${s.estrenos.length ? `<h2>Has subido de paso</h2><ul class="reqs">${s.estrenos.map(e => `<li class="ok"><i aria-hidden="true">↑</i><div><span class="cad">${esc(L.cadena(A.cat, e.cadena).nombre)}</span><b><button class="enlace-b" data-acc="ficha" data-cadena="${e.cadena}" data-paso="${e.paso}">${esc(e.nombre)}</button></b></div></li>`).join("")}</ul>` : ""}
    ${s.records.length ? `<h2>Récords</h2><section class="tarjeta">${listaRecords(s.records)}</section>` : ""}
    <h2>Músculos</h2><section class="tarjeta">${siluetaHTML(Object.fromEntries(Object.entries(musculos).map(([id, n]) => [id, P.tramo(n)])), "Músculos trabajados esa semana, de frente y de espalda")}
      <p class="nota">Cuanto más oscuro, más series.</p></section>`}
    ${sig?.hitos.length ? `<h2>La semana que viene</h2><section class="tarjeta"><p class="nota">Lo que tocaría si cumples lo que queda de esta.</p><ul class="lista-m">${sig.hitos.map(h => `<li><span>${esc(h.nombre)}${h.nuevo ? ` <span class="chip prueba">nuevo</span>` : ""}</span><b>${h.tipo === "prueba" ? "Prueba" : `${h.series} × ${u(h.unidad, h.objetivo)}`}</b></li>`).join("")}</ul></section>` : ""}
    <a class="btn" href="#plan">Ver tu plan</a>`;
}
