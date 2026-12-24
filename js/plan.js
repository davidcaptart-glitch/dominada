/* Dominada · pantalla Plan: objetivo, hitos de la semana, próximas semanas, etapas con plazos y músculos a reforzar. */
import * as L from "./logica.js";
import * as P from "./plazos.js";
import { A, esc, hoy, enLista, fechaCorta, u, plazoTxt } from "./comun.js";
import { nombreMusculo, seriesTxt } from "./musculos.js";

const mes = semanas => L.deISO(L.sumarDias(hoy(), Math.round(semanas * 7))).toLocaleDateString("es-ES", { month: "long", year: "numeric" });
const entreFechas = ([a, b]) => (mes(a) === mes(b) ? `hacia ${mes(a)}` : `entre ${mes(a)} y ${mes(b)}`);
const dosis = h => h.tipo === "prueba" ? "Mide tu nivel" : `${h.series} × ${u(h.unidad, h.objetivo)}${h.unidad === "reps" ? " reps" : ""}${h.tipo === "descarga" ? " · suave" : ""}`;

/** Resumen de la semana. En Hoy sale plegado; en Plan, con todos los hitos. */
export function semanaHTML(entera) {
  const s = P.verSemana(A.cat, A.estado, A.sesiones), hechos = s.hitos.filter(h => h.cumplido).length;
  const lista = `<ul class="hitos">${s.hitos.map(h => `<li class="${h.cumplido ? "ok" : ""}"><i aria-hidden="true">${h.cumplido ? "✓" : ""}</i>
    <div><span class="cad">${esc(h.cadenaNombre)}${h.cumplido ? " · hecho" : ""}</span><b>${esc(h.nombre)}</b></div><span class="obj">${esc(dosis(h))}</span></li>`).join("")}</ul>`;
  const puntos = `<div class="puntos sesiones" aria-hidden="true">${Array.from({ length: Math.max(s.previstas, s.hechas) }, (_, i) => `<i class="${i < s.hechas ? "on" : ""}"></i>`).join("")}</div>`;
  const resumen = s.previstas ? `${s.hechas} de ${s.previstas} ${s.previstas === 1 ? "sesión" : "sesiones"}${s.hitos.length ? ` · ${hechos} de ${s.hitos.length} hitos` : ""}` : "Esta semana ya no te quedan días de entreno. Empiezas el lunes.";
  return `<section class="tarjeta semana"><div class="cab-cad"><h3>Semana ${s.numero}</h3>${entera ? "" : `<a class="enlace" href="#plan">Ver plan</a>`}</div>
    ${s.previstas ? puntos : ""}<p class="nota">${resumen}${s.hechas ? ` · <a href="#semana">Ver resumen</a>` : ""}</p>
    ${!s.hitos.length ? "" : entera ? lista : `<details><summary>Hitos de la semana</summary>${lista}</details>`}</section>`;
}

function etapasHTML(p) {
  return `<ol class="reqs etapas">${p.etapas.map((e, k) => `<li class="${k ? "" : "actual"}"><i aria-hidden="true">${k + 1}</i><div>
    <b><button class="enlace-b" data-acc="ficha" data-cadena="${A.estado.figura}" data-paso="${e.paso}">${esc(e.nombre)}</button></b>
    <p>Superado en ${plazoTxt(e.hasta)}.</p>
    ${e.base.length ? `<p class="pide">Antes: ${e.base.map(b => `${esc(b.pasoNombre)} (${plazoTxt(b.semanas)})`).join(" y ")}</p>` : ""}
    ${e.freno ? `<p>Lo que marca el ritmo: ${esc(e.freno.toLowerCase())}.</p>` : ""}</div></li>`).join("")}</ol>`;
}

function objetivoHTML() {
  const f = A.estado.figura && L.figura(A.cat, A.estado.figura);
  if (!f) return `<h2>Tus metas</h2><p class="nota">Fuerza general: un ejercicio de referencia por cadena.</p>
    <ul class="reqs metas">${P.metas(A.cat, A.estado).map(m => `<li><i aria-hidden="true"></i><div><span class="cad">${esc(m.cadenaNombre)}</span>
      <b><button class="enlace-b" data-acc="ficha" data-cadena="${m.cadena}" data-paso="${m.paso}">${esc(m.nombre)}</button></b><p>${m.tope ? "Ya estás en lo más alto de la cadena." : `Llegas en ${plazoTxt(m.semanas)}.`}</p></div></li>`).join("")}</ul>
    <p class="nota">¿Quieres ir a por una figura? <a href="#arbol">Elígela en el Árbol</a> y el plan se rehace.</p>`;
  const conseguida = A.estado.logros?.[f.id], p = P.prevision(A.cat, A.estado, f.id);
  const plazo = conseguida ? `<p>★ Ya la has conseguido. Sigue subiendo repeticiones o segundos, o <a href="#arbol">elige otra</a>.</p>`
    : p.sinEquipo ? `<p>Con tu equipo puedes prepararla, pero no hacerla entera. Con el equipo que pide, la previsión sería de <b>${plazoTxt(p.semanas)}</b>. <a href="#figura/${f.id}">Ver el equipo</a></p>`
    : `<p class="grande">En <b>${plazoTxt(p.semanas)}</b></p><p class="nota">${entreFechas(p.semanas)}, entrenando ${L.diasTxt(A.estado.config.dias.length)} por semana.</p>`;
  const sinMedir = Object.values(A.estado.cadenas).some(s => s.calibrar);
  return `<h2>${esc(f.nombre)}</h2><div class="tarjeta">${plazo}
      <p class="nota">Es una estimación, no una promesa: depende de tu descanso, tu peso y tu experiencia. Se recalcula con cada sesión${sinMedir ? " y afinará mucho cuando midas tu nivel en las primeras" : ""}.</p>
      <a class="enlace" href="#figura/${f.id}">Ver la figura</a></div>
    ${conseguida ? "" : `<h2>Etapas</h2>${etapasHTML(p)}`}
    <h2>Músculos que reforzar</h2><p class="nota">Los que más pide lo que te queda, y con qué los trabajas ahora.</p>
    <ul class="refuerzo">${P.refuerzo(A.cat, A.estado, f.id).map(r => `<li><div><b>${esc(nombreMusculo(r.id))}</b><span>${seriesTxt(r.series)} por semana</span></div>
      <p>${r.ejercicios.length ? esc(enLista(r.ejercicios)) : "De momento, con los pasos de la figura"}.</p></li>`).join("")}</ul>`;
}

export function vPlan() {
  const { dias } = A.estado.config, proximas = P.proximasSemanas(A.cat, A.estado, A.sesiones, hoy());
  const f = A.estado.figura && L.figura(A.cat, A.estado.figura), p = f && P.prevision(A.cat, A.estado, f.id);
  const meta = !f ? "Fuerza general" : A.estado.logros?.[f.id] ? `${f.nombre}: conseguida ★` : p.sinEquipo ? `Preparar ${f.nombre}` : `${f.nombre} en ${plazoTxt(p.semanas)}`;
  return `<header class="cab"><h1>Tu <em>plan</em></h1><p class="meta-plan">${esc(meta)}</p><p class="sub">${L.diasTxt(dias.length)} por semana · unos ${P.minutosSesion(A.cat, A.estado)} min por sesión</p>
      <p class="nota">${dias.map(d => L.DIAS[d].toLowerCase()).join(", ")} · <a href="#ajustes">Cambiar</a></p></header>
    ${semanaHTML(true)}
    <a class="btn principal" href="#hoy">Ir a la sesión</a>
    ${objetivoHTML()}
    <h2>Próximas 4 semanas</h2><p class="nota">Lo que tocaría si cumples cada sesión. Si una semana no sale, el plan se adapta: no se acumula nada.</p>
    ${proximas.map(s => `<details class="hist"><summary><b>Semana del ${esc(fechaCorta(s.lunes))}</b><span>${s.hitos.some(h => h.nuevo) ? "ejercicio nuevo" : ""}</span></summary>
      <ul class="lista-m">${s.hitos.map(h => `<li><span>${esc(h.nombre)}${h.nuevo ? ' <span class="chip prueba">nuevo</span>' : ""}</span><b>${esc(dosis(h))}</b></li>`).join("")}</ul></details>`).join("")}`;
}
