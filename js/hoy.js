/* Dominada · pantalla Hoy. */
import * as L from "./logica.js";
import * as Suite from "./suite.js";
import { semanaHTML } from "./plan.js";
import { semanaPasadaHTML } from "./semana.js";
import { A, esc, hoy, cuando, enLista, fechaLarga, objetivoTxt } from "./comun.js";

export function vHoy() {
  const f = hoy();
  const plan = L.planDeHoy(A.cat, A.estado, f);
  const hecha = A.sesiones.find(s => s.fecha === f);
  let html = `<header class="cab"><p class="fecha">${esc(fechaLarga(f))}</p>`;

  if (A.borrador) {
    html += `<h1>Sesión <em>a medias</em></h1></header>
      <div class="tarjeta"><p>Tienes <b>${esc(A.borrador.nombre)}</b> sin terminar.</p>
      <button class="btn principal" data-acc="entrenador">▶ Seguir con el entrenador</button>
      <button class="btn" data-acc="seguir">Seguir con la lista</button>
      <button class="btn texto" data-acc="descartar">Descartarla</button></div>`;
    return html;
  }
  if (hecha) {
    html += `<h1>Hoy, <em>hecho</em> ✓</h1><p class="sub">${esc(hecha.nombre)}</p></header>
      ${semanaHTML()}
      ${cambiosHTML(hecha.cambios)}
      <p class="nota centro">Próxima: <b>${esc(plan.nombre)}</b> ${esc(cuando(proximaTras(f), f))}.</p>`;
    return html;
  }
  if (!plan.entrena) {
    html += `<h1>Hoy <em>descansas</em></h1>
      <p class="sub">${plan.proxima ? `Próxima: <b>${esc(plan.nombre)}</b> ${esc(cuando(plan.proxima, f))}.` : "No tienes días marcados."}</p></header>
      <p class="nota">Descansar también es entrenar: es cuando el cuerpo se adapta.</p>
      ${avisoPlanHTML()}
      ${semanaPasadaHTML()}
      ${semanaHTML()}
      ${sesionPrevia(plan.sesion)}
      <button class="btn" data-acc="empezar-guia">Entrenar hoy igualmente</button>`;
    return html;
  }
  html += `<h1>Hoy toca <em>${esc(plan.nombre.charAt(0).toLowerCase() + plan.nombre.slice(1))}</em></h1><p class="sub">${L.minutosDe(plan.sesion.ejercicios)} min aprox.</p></header>
    ${avisoPlanHTML()}
    ${consejoHTML(f)}
    ${sesionPrevia(plan.sesion)}
    <button class="btn principal" data-acc="empezar-guia">▶ Empezar con entrenador</button>
    <button class="btn" data-acc="empezar">Ir a mi aire con la lista</button>
    ${cortaHTML(plan.sesion)}
    ${semanaPasadaHTML()}
    ${semanaHTML()}
    ${A.estado.figura ? "" : `<p class="nota centro"><a href="#arbol">Elige una figura</a> y la entrenarás dentro de tus sesiones.</p>`}`;
  return html;
}
function avisoPlanHTML() {
  const a = A.estado.aviso;
  return a ? `<div class="ajuste" role="status"><b>${a.tipo === "semana_mala" ? "Semana dura" : "Qué bien que vuelvas"}</b><p>${esc(a.texto)}</p>
    <button class="btn texto" data-acc="deshacer-ajuste">Prefiero el plan normal</button></div>` : "";
}
/** Plato avisa de que hoy o mañana hay carrera dura. */
function consejoHTML(f) {
  const c = Suite.consejo(A.cat, A.estado, A.sesiones, A.plato, f);
  if (!c) return "";
  return `<div class="ajuste" role="status"><b>${c.tipo === "propone" ? "Aviso de Plato" : "Pierna aplazada"}</b><p>${esc(c.texto)}</p>
    ${c.tipo === "propone" ? `<button class="btn" data-acc="sin-pierna">Hoy sin pierna</button>` : ""}
    <button class="btn texto" data-acc="con-pierna">Hacer pierna igual</button></div>`;
}
function proximaTras(f) {
  for (let n = 1; n <= 7; n++) { const d = L.sumarDias(f, n); if (A.estado.config.dias.includes(L.diaSemana(d))) return d; }
  return f;
}
/** El calentamiento de una sesión, o null si se ha quitado en Ajustes. */
export const calentar = s => (A.estado.config.calentar === false ? null : L.calentamiento(A.cat, s));
/** La versión de 15 minutos de una sesión. */
export const cortaDe = s => L.sesionCorta(A.cat, s, A.sesiones, A.estado.config.calentar !== false);
function cortaHTML(s) {
  const c = cortaDe(s);
  return `<details class="tarjeta corta"><summary>¿Solo tienes ${L.CORTA} minutos?</summary>
    <p class="nota">Lo más importante de hoy en unos ${c.minutos} min${c.calentamiento ? ", con el calentamiento" : ""}. Cuenta como la sesión de hoy; si no llegas a algo, no baja tu plan.</p>
    <ul class="lista-m">${c.ejercicios.map(e => `<li><span>${esc(e.nombre)}</span><b>${esc(objetivoTxt(e))}</b></li>`).join("")}</ul>
    ${c.fuera.length ? `<p class="nota">Hoy se queda fuera: ${esc(enLista(c.fuera.map(e => e.nombre)))}.</p>` : ""}
    <button class="btn" data-acc="empezar-corta">▶ Empezar la corta</button></details>`;
}
function sesionPrevia(s) {
  const c = calentar(s);
  const pruebas = s.ejercicios.some(e => e.modo === "prueba");
  return `<div class="tarjeta">
    ${pruebas ? `<p class="nota">Las marcadas como <b>prueba</b> son una sola serie al máximo con buena técnica: así la app mide tu nivel.</p>` : ""}
    ${c ? `<p class="nota">Antes, unos ${Math.round(c.segundos / 60)} min de calentamiento: ${esc(enLista(c.zonas))}.</p>` : ""}
    <ol class="previa">${s.ejercicios.map(e => `
      <li><span class="cad">${esc(e.cadenaNombre)}</span><b><button class="enlace-b" data-acc="ficha" data-cadena="${e.cadena}" data-paso="${e.paso}">${esc(e.nombre)}</button></b>
      <span class="obj ${e.modo}">${esc(objetivoTxt(e))}${e.lado ? " por lado" : ""}${e.modo === "descarga" ? " · descarga" : ""}</span></li>`).join("")}</ol>
  </div>`;
}
export function cambiosHTML(cambios = []) {
  if (!cambios.length) return `<p class="nota">Sin cambios en el plan.</p>`;
  const icono = { sube: "↑", progresa: "↗", repite: "→", baja: "↓", descarga: "◌", medido: "◎", tope: "★", espera: "⏸", logro: "★" };
  return `<ul class="cambios">${cambios.map(c => `
    <li class="${c.tipo}"><i>${icono[c.tipo] || "·"}</i><div><b>${esc(c.nombre)}</b><p>${esc(c.texto)}</p></div></li>`).join("")}</ul>`;
}
