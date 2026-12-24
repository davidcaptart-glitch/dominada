/* Dominada · árbol de cadenas y figuras. */
import * as L from "./logica.js";
import * as P from "./plazos.js";
import { A, esc, SERIES_TXT, fechaLarga, plazoTxt } from "./comun.js";
import { nivelHTML } from "./alta.js";

export function vArbol() {
  const f = A.estado.figura && L.figura(A.cat, A.estado.figura);
  const req = f ? L.requisitos(A.cat, f.id) : {};
  const figuras = A.cat.figuras.map(x => {
    const g = L.progresoFigura(A.cat, A.estado, x.id), p = P.prevision(A.cat, A.estado, x.id);
    return `<a class="fig ${x.id === f?.id ? "objetivo" : ""}" href="#figura/${x.id}">
      <b>${esc(x.nombre)}</b><span>${g.conseguida ? "★" : `${g.pct} %`}</span>
      <div class="barra"><i style="width:${g.pct}%"></i></div><small>${g.conseguida ? "Conseguida" : plazoTxt(p.semanas) + (p.sinEquipo ? " · falta equipo" : "")}${x.id === f?.id ? " · tu objetivo" : ""}</small></a>`;
  }).join("");
  const columnas = A.cat.cadenas.map(c => {
    const s = A.estado.cadenas[c.id], meta = req[c.id] ?? -1;
    return `<div class="col"><h3>${esc(c.nombre).replace("horizontal", "hori&shy;zontal")}</h3><ol>${c.pasos.map((p, i) => {
      const estado = i < s.paso ? "hecho" : i === s.paso ? "actual" : "";
      const texto = i < s.paso ? "superado" : i === s.paso ? "estás aquí" : "pendiente";
      return `<li class="${estado} ${i <= meta ? "ruta" : ""} ${i === meta ? "meta" : ""}">
        <button data-acc="nodo" data-cadena="${c.id}" data-paso="${i}" aria-label="${esc(`${c.nombre}, paso ${i + 1}: ${p.nombre}. ${texto}${i === meta ? `. Lo pide ${f.nombre}` : ""}`)}">${i < s.paso ? "✓" : i + 1}</button></li>`;
    }).join("")}</ol></div>`;
  }).join("");
  return `<header class="cab"><h1>Tu <em>árbol</em></h1><p class="sub">Toca un paso para ver qué es y cómo se supera.</p></header>
    <h2>Figuras</h2><p class="nota">El plazo es una estimación con tu nivel y tus días de ahora.</p>
    <div class="figuras">${figuras}</div>
    <h2>Cadenas</h2>
    <ul class="leyenda"><li class="hecho">Superado</li><li class="actual">Estás aquí</li>${f ? `<li class="ruta">Lo pide ${esc(f.nombre)}</li>` : ""}</ul>
    <div class="arbol">${columnas}</div>`;
}
export function vFigura(id) {
  const f = L.figura(A.cat, id);
  if (!f) return vArbol();
  const g = L.progresoFigura(A.cat, A.estado, id);
  const esObjetivo = A.estado.figura === id;
  const eq = A.estado.config.equipo;
  const s = A.estado.cadenas[id];
  const final = L.variante(f.pasos[f.pasos.length - 1], eq);
  const pendientes = g.requisitos.filter(r => !r.cumplido).length;
  const reqs = g.requisitos.map(r => {
    const p = L.paso(A.cat, r.cadena, r.paso);
    const estado = r.cumplido ? "Ya lo tienes" : r.faltan ? `Te ${r.faltan === 1 ? "falta 1 paso" : `faltan ${r.faltan} pasos`}: estás en ${L.paso(A.cat, r.cadena, r.actual).nombre}` : "Estás en este paso: falta hacer la prueba";
    return `<li class="${r.cumplido ? "ok" : ""}"><i aria-hidden="true">${r.cumplido ? "✓" : ""}</i><div>
      <span class="cad">${esc(r.nombre)}</span><b>${esc(p.nombre)}</b><p>${esc(estado)}.</p><p>${esc(r.porque)}</p></div></li>`;
  }).join("");
  const pasos = f.pasos.map((p, i) => {
    const v = L.variante(p, eq), falta = L.pideFalta(A.cat, A.estado.cadenas, p);
    const hecho = g.conseguida || i < g.paso, actual = !hecho && s && i === g.paso;
    return `<li class="${hecho ? "hecho" : actual ? "actual" : ""}"><i aria-hidden="true">${hecho ? "✓" : i + 1}</i><div>
      <b><button class="enlace-b" data-acc="ficha" data-cadena="${id}" data-paso="${i}">${esc(p.nombre)}</button></b>
      <p>Se supera con ${SERIES_TXT(p.rango[1], p.unidad)}${p.lado ? " por lado" : ""}.</p>
      ${v.nombre !== p.nombre ? `<p>Con tu equipo: ${esc(v.nombre)}.</p>` : ""}
      ${!hecho && falta.length ? `<p class="pide">Antes: ${esc(falta.map(x => x.pasoNombre).join(" y "))}</p>` : ""}
      ${actual ? `<p>${esc(p.tecnica)}</p>` : ""}</div></li>`;
  }).join("");
  return `<header class="cab"><p class="fecha"><a href="#arbol">← Árbol</a></p><h1>${esc(f.nombre)}</h1><p class="sub">${esc(f.resumen)}</p></header>
    <div class="tarjeta">
      <div class="cab-cad"><h3>${g.conseguida ? "★ Conseguida" : `${g.pct} % del camino`}</h3>${esObjetivo ? '<span class="chip">Tu objetivo</span>' : ""}</div>
      <div class="barra"><i style="width:${g.pct}%"></i></div>
      <p class="nota">${g.conseguida ? `La hiciste el ${esc(fechaLarga(g.conseguida))}.` : pendientes ? "Puedes empezar ya por los primeros pasos mientras las cadenas te dan la base." : "Tienes toda la base: queda la técnica de la figura."}</p>
      ${g.conseguida ? "" : `<p><b>Plazo estimado:</b> ${plazoTxt(P.prevision(A.cat, A.estado, id).semanas)}${final.sustituto ? ", con el equipo que pide" : ""}.</p>`}
      ${esObjetivo ? `<a class="enlace" href="#plan">Ver el plan por etapas</a>` : ""}
    </div>
    ${esObjetivo
      ? `<p class="nota">La entrenas al principio de: <b>${esc(g.sesiones.map(t => L.TIPOS[t].nombre).join(", "))}</b>.</p>`
      : `<button class="btn principal" data-acc="elegir-figura" data-figura="${id}">Elegir como objetivo</button>
         ${A.estado.figura ? `<p class="nota centro">Sustituye a ${esc(L.figura(A.cat, A.estado.figura).nombre)}. Lo avanzado se conserva.</p>` : ""}`}
    <h2>Base que necesitas</h2><ul class="reqs">${reqs}</ul>
    <h2>Pasos de la figura</h2>${f.ritmo ? `<p class="nota">Con los brazos rectos, codos y hombros necesitan tiempo: al menos ${f.ritmo} sesiones y una semana en cada paso.</p>` : ""}<ol class="reqs">${pasos}</ol>
    ${final.sustituto || g.compras.length ? `<h2>Equipo opcional</h2><div class="tarjeta">
      ${final.sustituto ? `<p>Con lo que tienes puedes prepararla con variantes, pero no hacer la figura completa.</p>` : ""}
      ${g.compras.map(c => `<p><b>${esc(c.ids.map(x => A.cat.equipos[x].nombre).join(" o "))}.</b> ${esc(c.para)}</p>`).join("")}
      <p class="nota">No hace falta comprar nada para seguir entrenando. Si ya lo tienes, márcalo en <a href="#ajustes">Ajustes</a>.</p></div>` : ""}
    <h2>Con cuidado</h2><p>${esc(f.cuidado)}</p>
    ${esObjetivo ? `<h2>Tu nivel en la figura</h2>
      <p class="nota">Si ya haces alguno de los pasos, elígelo. La próxima vez empezarás con una prueba.</p>
      <label class="campo"><span>Paso actual</span>${nivelHTML(f, s.paso, eq).replace("data-nivel", "data-recolocar")}</label>
      <button class="btn texto" data-acc="elegir-figura" data-figura="">Dejar de entrenar esta figura</button>` : ""}`;
}
