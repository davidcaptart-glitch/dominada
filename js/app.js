/* Dominada · interfaz: configuración inicial, hoy, sesión, árbol, figuras, progreso, gráficas y ajustes. */
import * as L from "./logica.js";
import * as DB from "./db.js";
import * as E from "./estado.js";

export const VERSION_APP = 5;   // súbela junto a VERSION en sw.js en cada cambio

const $app = document.getElementById("app");
const $nav = document.getElementById("nav");
const A = { cat: null, estado: null, sesiones: [], borrador: null, alta: null, resumen: null, crono: null };

/* ---------- Utilidades ---------- */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const u = (unidad, n) => (unidad === "seg" ? `${n} s` : `${n}`);
const uLargo = (unidad) => (unidad === "seg" ? "segundos" : "reps");
const objetivoTxt = e => e.modo === "prueba" ? "Prueba: tu máximo" : `${e.series} × ${u(e.unidad, e.objetivo)}${e.unidad === "reps" ? " reps" : ""}`;
const fechaLarga = iso => { const d = L.deISO(iso); return `${L.DIAS[L.diaSemana(iso)].toLowerCase()} ${d.getDate()} de ${d.toLocaleDateString("es-ES", { month: "long" })}`; };
const cuando = (iso, desde) => {
  const n = Math.round((L.deISO(iso) - L.deISO(desde)) / 864e5);
  return n === 0 ? "hoy" : n === 1 ? "mañana" : `el ${L.DIAS[L.diaSemana(iso)].toLowerCase()}`;
};
const hoy = () => L.hoyISO();
const guardarEstado = () => DB.guardar("estado", E.sellarEstado(A.cat, A.estado));
const guardarBorrador = () => (A.borrador ? DB.guardar("borrador", A.borrador) : DB.borrar("borrador"));
function aviso(texto) {
  const t = document.createElement("div");
  t.className = "toast"; t.textContent = texto; document.body.append(t);
  setTimeout(() => t.remove(), Math.max(2600, texto.length * 60));   // los largos, más tiempo para leerlos
}
const ir = ruta => { if (location.hash !== "#" + ruta) location.hash = ruta; else pintar(); };

/* ---------- Arranque ---------- */
async function iniciar() {
  const [cat, fig, movilidad] = await Promise.all(["data/catalogo.json", "data/figuras.json", "data/movilidad.json"].map(async r => (await fetch(r)).json()));
  A.cat = { ...cat, figuras: fig.figuras, movilidad };
  A.estado = E.abrirEstado(A.cat, await DB.leer("estado"));
  A.borrador = E.abrirBorrador(A.cat, await DB.leer("borrador"));
  A.sesiones = E.abrirSesiones(A.cat, await DB.sesiones()).sort((a, b) => (a.id < b.id ? 1 : -1));
  if (!A.estado) A.alta = { paso: 0, equipo: [], dias: [0, 2, 4], niveles: {} };
  window.addEventListener("hashchange", pintar);
  pintar();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
    navigator.serviceWorker.ready.then(r => r.active?.postMessage("revisar")).catch(() => {});
  }
}

function pintar() {
  const [ruta, param] = A.estado ? (location.hash.slice(1) || "hoy").split("/") : ["alta"];
  document.querySelector("dialog[open]")?.close();
  if (ruta !== "sesion") A.crono = null;
  if (ruta === "hoy") revisarPlan();
  $nav.hidden = ruta === "alta" || ruta === "sesion";
  $nav.querySelectorAll("a").forEach(a => a.classList.toggle("activo", a.getAttribute("href") === "#" + ({ figura: "arbol", cadena: "progreso" }[ruta] || ruta)));
  const vistas = { alta: vAlta, hoy: vHoy, sesion: vSesion, resumen: vResumen, arbol: vArbol, figura: vFigura, progreso: vProgreso, cadena: vCadena, ajustes: vAjustes };
  $app.innerHTML = (vistas[ruta] || vHoy)(param);
  window.scrollTo(0, 0);
  if (ruta === "ajustes") estadoPersistencia();
  if (ruta === "cadena") activarGrafica();
  if (ruta === "sesion") { arrancarReloj(); pantallaEncendida(); } else soltarPantalla();
}
/** Antes de proponer la sesión, mira si vienes de una pausa o de una semana mala. */
function revisarPlan() {
  if (A.borrador || A.sesiones.some(s => s.fecha === hoy())) return;
  const r = L.revisar(A.cat, A.estado, A.sesiones, hoy());
  if (r.cambia) { A.estado = r.estado; guardarEstado(); }
}

/* ---------- Configuración inicial ---------- */
function equipoHTML(sel) {
  return Object.entries(A.cat.equipos).map(([id, e]) => `
    <label class="opcion ${e.siempre ? "fija" : ""}">
      <input type="checkbox" data-equipo="${id}" ${e.siempre || sel.includes(id) ? "checked" : ""} ${e.siempre ? "disabled" : ""}>
      <span><b>${esc(e.nombre)}</b><small>${esc(e.detalle)}</small></span>
    </label>`).join("");
}
function diasHTML(sel) {
  return `<div class="dias">${L.DIAS.map((d, i) => `
    <button type="button" class="dia ${sel.includes(i) ? "on" : ""}" data-dia="${i}" aria-pressed="${sel.includes(i)}" title="${d}">${L.DIAS_CORTOS[i]}</button>`).join("")}</div>
    <p class="nota">${diasNota(sel.length)}</p>`;
}
function diasNota(n) {
  if (!n) return "Elige al menos un día.";
  const r = L.rotacion(n).map(t => L.TIPOS[t].nombre);
  const base = r.length === 2 ? `Con ${n} ${n === 1 ? "día" : "días"}: sesiones de cuerpo completo alternas.` : `Con ${n} días, la rotación es: ${r.join(" → ")}.`;
  return base + (n === 7 ? " Mejor deja un día de descanso a la semana." : "");
}
function nivelHTML(cad, sel, equipo) {
  return `<select data-nivel="${cad.id}">
    ${cad.pasos.map((p, i) => `<option value="${i}" ${sel === i ? "selected" : ""}>${i + 1}. ${esc(L.variante(p, equipo).nombre)}</option>`).join("")}
  </select>`;
}

function vAlta() {
  const a = A.alta, paso = a.paso;
  const puntos = `<div class="puntos">${[0, 1, 2, 3].map(i => `<i class="${i <= paso ? "on" : ""}"></i>`).join("")}</div>`;
  let cuerpo = "";
  if (paso === 0) cuerpo = `
    <div class="portada">
      ${logo(72)}
      <h1>Dominada</h1>
      <p class="grande">Calistenia desde cero, al ritmo que marque tu cuerpo.</p>
      <ul class="claves">
        <li><b>Mide tu nivel real</b> con una prueba en la primera sesión.</li>
        <li><b>Propone la sesión de hoy</b> según tus días y tu equipo.</li>
        <li><b>Se ajusta sola</b> con tus reps y cómo te ha ido. Sin castigos: si no llegas, repites o bajas un paso.</li>
      </ul>
      <p class="nota">Sin cuenta. Todo se guarda en este móvil y funciona sin conexión.</p>
    </div>
    <button class="btn principal" data-acc="alta-sig">Empezar</button>`;
  if (paso === 1) cuerpo = `
    <h2>¿Qué tienes para entrenar?</h2>
    <p class="nota">Marca lo que tengas. Si te falta algo, cada ejercicio tiene una variante con lo que hay.</p>
    <div class="lista">${equipoHTML(a.equipo)}</div>
    <div class="fila"><button class="btn" data-acc="alta-ant">Atrás</button><button class="btn principal" data-acc="alta-sig">Seguir</button></div>`;
  if (paso === 2) cuerpo = `
    <h2>¿Qué días puedes entrenar?</h2>
    <p class="nota">Puedes cambiarlo cuando quieras en Ajustes.</p>
    ${diasHTML(a.dias)}
    <div class="fila"><button class="btn" data-acc="alta-ant">Atrás</button><button class="btn principal" data-acc="alta-sig" ${a.dias.length ? "" : "disabled"}>Seguir</button></div>`;
  if (paso === 3) cuerpo = `
    <h2>¿Dónde estás en cada cadena?</h2>
    <p class="nota">Elige el ejercicio más difícil que haces bien. Si no lo sabes, deja el primero. En la primera sesión de cada cadena harás una prueba y la app ajustará el nivel sola.</p>
    <div class="lista">${A.cat.cadenas.map(c => `
      <label class="campo"><span>${esc(c.nombre)}</span>${nivelHTML(c, a.niveles[c.id] || 0, a.equipo)}</label>`).join("")}</div>
    <div class="fila"><button class="btn" data-acc="alta-ant">Atrás</button><button class="btn principal" data-acc="alta-fin">Listo</button></div>`;
  return `<section class="alta">${paso ? puntos : ""}${cuerpo}</section>`;
}

/* ---------- Hoy ---------- */
function vHoy() {
  const f = hoy();
  const plan = L.planDeHoy(A.cat, A.estado, f);
  const hecha = A.sesiones.find(s => s.fecha === f);
  let html = `<header class="cab"><p class="fecha">${esc(fechaLarga(f))}</p>`;

  if (A.borrador) {
    html += `<h1>Sesión a medias</h1></header>
      <div class="tarjeta"><p>Tienes <b>${esc(A.borrador.nombre)}</b> sin terminar.</p>
      <button class="btn principal" data-acc="seguir">Seguir la sesión</button>
      <button class="btn texto" data-acc="descartar">Descartarla</button></div>`;
    return html;
  }
  if (hecha) {
    html += `<h1>Hecho ✓</h1><p class="sub">${esc(hecha.nombre)}</p></header>
      ${cambiosHTML(hecha.cambios)}
      <p class="nota centro">Próxima: <b>${esc(plan.nombre)}</b> ${esc(cuando(proximaTras(f), f))}.</p>`;
    return html;
  }
  if (!plan.entrena) {
    html += `<h1>Hoy descansas</h1>
      <p class="sub">${plan.proxima ? `Próxima: <b>${esc(plan.nombre)}</b> ${esc(cuando(plan.proxima, f))}.` : "No tienes días marcados."}</p></header>
      <p class="nota">Descansar también es entrenar: es cuando el cuerpo se adapta.</p>
      ${avisoPlanHTML()}
      ${sesionPrevia(plan.sesion)}
      <button class="btn" data-acc="empezar">Entrenar hoy igualmente</button>`;
    return html;
  }
  html += `<h1>${esc(plan.nombre)}</h1><p class="sub">${minutos(plan.sesion)} min aprox.</p></header>
    ${avisoPlanHTML()}
    ${sesionPrevia(plan.sesion)}
    <button class="btn principal" data-acc="empezar">Empezar</button>
    ${A.estado.figura ? "" : `<p class="nota centro"><a href="#arbol">Elige una figura</a> y la entrenarás dentro de tus sesiones.</p>`}`;
  return html;
}
function avisoPlanHTML() {
  const a = A.estado.aviso;
  return a ? `<div class="ajuste" role="status"><b>${a.tipo === "semana_mala" ? "Semana dura" : "Qué bien que vuelvas"}</b><p>${esc(a.texto)}</p>
    <button class="btn texto" data-acc="deshacer-ajuste">Prefiero el plan normal</button></div>` : "";
}
function proximaTras(f) {
  for (let n = 1; n <= 7; n++) { const d = L.sumarDias(f, n); if (A.estado.config.dias.includes(L.diaSemana(d))) return d; }
  return f;
}
const minutos = s => Math.round(s.ejercicios.reduce((a, e) => a + e.series * (e.descanso + 45), 0) / 60 / 5) * 5 + 5;
/** El calentamiento de una sesión, o null si se ha quitado en Ajustes. */
const calentar = s => (A.estado.config.calentar === false ? null : L.calentamiento(A.cat, s));
const enLista = xs => xs.length > 1 ? `${xs.slice(0, -1).join(", ")} y ${xs.at(-1)}` : xs.join("");
function sesionPrevia(s) {
  const c = calentar(s);
  const pruebas = s.ejercicios.some(e => e.modo === "prueba");
  return `<div class="tarjeta">
    ${pruebas ? `<p class="nota">Las marcadas como <b>prueba</b> son una sola serie al máximo con buena técnica: así la app mide tu nivel.</p>` : ""}
    ${c ? `<p class="nota">Antes, unos ${Math.round(c.segundos / 60)} min de calentamiento: ${esc(enLista(c.zonas))}.</p>` : ""}
    <ol class="previa">${s.ejercicios.map(e => `
      <li><span class="cad">${esc(e.cadenaNombre)}</span><b>${esc(e.nombre)}</b>
      <span class="obj ${e.modo}">${esc(objetivoTxt(e))}${e.lado ? " por lado" : ""}${e.modo === "descarga" ? " · descarga" : ""}</span></li>`).join("")}</ol>
  </div>`;
}
function cambiosHTML(cambios = []) {
  if (!cambios.length) return `<p class="nota">Sin cambios en el plan.</p>`;
  const icono = { sube: "↑", progresa: "↗", repite: "→", baja: "↓", descarga: "◌", medido: "◎", tope: "★", espera: "⏸", logro: "★" };
  return `<ul class="cambios">${cambios.map(c => `
    <li class="${c.tipo}"><i>${icono[c.tipo] || "·"}</i><div><b>${esc(c.nombre)}</b><p>${esc(c.texto)}</p></div></li>`).join("")}</ul>`;
}

/* ---------- Sesión en curso ---------- */
function nuevoBorrador() {
  const f = hoy();
  const plan = L.planDeHoy(A.cat, A.estado, f);
  A.borrador = {
    fecha: f, tipo: plan.tipo, nombre: plan.nombre, empezada: Date.now(), calentamiento: calentar(plan.sesion),
    ejercicios: plan.sesion.ejercicios.map(e => ({
      ...e, valores: Array(e.series).fill(e.modo === "prueba" ? "" : e.objetivo), sensacion: e.modo === "prueba" ? null : "plan",
      saltado: false, pruebas: []
    }))
  };
  guardarBorrador();
}

function vSesion() {
  const b = A.borrador;
  if (!b) { setTimeout(() => ir("hoy")); return ""; }
  return `<header class="cab"><p class="fecha">${esc(fechaLarga(b.fecha))}</p><h1>${esc(b.nombre)}</h1></header>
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
    <details><summary>Técnica</summary><p>${esc(e.tecnica)}</p>${e.nota ? `<p class="nota">${esc(e.nota)}</p>` : ""}</details>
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
const restante = d => Math.max(0, Math.ceil((d.fin - Date.now()) / 1000));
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
async function arrancarDescanso(seg, nombre) {
  A.borrador.descanso = { fin: Date.now() + seg * 1000, total: seg, avisado: false, nombre };
  await guardarBorrador();
  pintarSesionParcial();
}

/* Cronómetro de aguante: 5 s para colocarte, cuenta hacia arriba y pita al llegar al objetivo. Al parar, apunta los segundos. */
const PREPARACION = 5;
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
async function pararCrono() {
  const c = A.crono, e = A.borrador.ejercicios[c.i], n = Math.max(0, segCrono());
  A.crono = null;
  if (n > 0) {
    const primerLado = e.lado && !e.lados?.[c.s];
    e.valores[c.s] = e.lado && !primerLado ? Math.min(n, e.lados[c.s]) : n;   // por lados cuenta el más débil
    if (primerLado) (e.lados ||= {})[c.s] = n;
    else { delete e.lados?.[c.s]; return marcarHecha(e, c.s); }
  }
  await guardarBorrador(); pintarSesionParcial();
}
async function marcarHecha(e, s) {
  (e.hechas ||= [])[s] = true;
  const quedan = A.borrador.ejercicios.some(x => !x.saltado && x.valores.some((_, k) => !x.hechas?.[k]));
  if (quedan) return arrancarDescanso(e.descanso);
  A.borrador.descanso = null;
  await guardarBorrador(); pintarSesionParcial();
}

/* Un solo reloj para los dos. Cambia textos sin rehacer los botones, para no perder toques. */
let reloj = null;
function arrancarReloj() {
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
function prepararAudio() {
  if (A.estado?.config.sonido === false) return;
  try { audio ||= new AudioContext(); if (audio.state === "suspended") audio.resume(); } catch { /* sin sonido */ }
}
function pitar(veces = 1, tono = 880) {
  navigator.vibrate?.(Array(veces).fill([150, 100]).flat());
  if (!audio || A.estado.config.sonido === false) return;
  for (let k = 0; k < veces; k++) {
    const t = audio.currentTime + k * 0.25, o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = tono; g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.2);
  }
}

/* Pantalla encendida durante la sesión: con el móvil bloqueado no sonaría el aviso. */
let bloqueo = null;
async function pantallaEncendida() {
  if (bloqueo || !navigator.wakeLock || document.visibilityState !== "visible") return;
  try {
    bloqueo = await navigator.wakeLock.request("screen");
    bloqueo.addEventListener("release", () => { bloqueo = null; });
    if (location.hash !== "#sesion") soltarPantalla();
  } catch { bloqueo = null; }
}
function soltarPantalla() { bloqueo?.release().catch(() => {}); }
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !A.estado) return;
  if (location.hash === "#sesion") pantallaEncendida();
  else if (["", "#hoy"].includes(location.hash)) pintar();   // puede haber cambiado el día
});
function pintarSesionParcial() {
  const y = window.scrollY;
  $app.innerHTML = vSesion();
  window.scrollTo(0, y);
}

async function terminar() {
  const b = A.borrador;
  // Marcar es opcional: solo se avisa si has marcado alguna serie en esta sesión
  const usaMarcas = b.ejercicios.some(e => e.hechas?.some(Boolean));
  const sinMarcar = !usaMarcas ? 0 : b.ejercicios.filter(e => !e.saltado && e.modo !== "prueba")
    .reduce((n, e) => n + e.valores.filter((v, s) => Number(v) > 0 && !e.hechas?.[s]).length, 0);
  if (sinMarcar && !confirm(`${sinMarcar === 1 ? "Hay 1 serie sin marcar y contará" : `Hay ${sinMarcar} series sin marcar y contarán`} como hecha${sinMarcar === 1 ? "" : "s"}. Si no, cancela y ponla${sinMarcar === 1 ? "" : "s"} a 0. ¿Terminar?`)) return;
  const ejercicios = b.ejercicios.map(e => {
    let paso = e.paso, valores = e.saltado ? [] : e.valores.map(Number).filter(v => Number.isFinite(v) && v > 0);
    // Si probó el paso siguiente y no le salió casi nada, se queda con el resultado del paso que sí superó
    if (e.modo === "prueba" && e.pruebas.length && valores.length) {
      const p = L.paso(A.cat, e.cadena, paso);
      if (valores[0] < Math.ceil(p.rango[0] / 2)) { const ant = e.pruebas[e.pruebas.length - 1]; paso = ant.paso; valores = [ant.valor]; }
    }
    return { cadena: e.cadena, paso, pasoId: L.paso(A.cat, e.cadena, paso).id, nombre: e.nombre, unidad: e.unidad,
             modo: e.modo, objetivo: e.objetivo, series: valores, sensacion: e.sensacion || "plan", pruebas: e.pruebas };
  });
  if (ejercicios.every(e => !e.series.length) && !confirm("No has apuntado nada. ¿Terminar igualmente?")) return;
  const sesion = { id: `${b.fecha}-${Date.now()}`, fecha: b.fecha, tipo: b.tipo, nombre: b.nombre,
                   minutos: Math.round((Date.now() - b.empezada) / 60000), ejercicios };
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

function vResumen() {
  const s = A.resumen || A.sesiones[0];
  if (!s) return vHoy();
  const series = s.ejercicios.reduce((a, e) => a + e.series.length, 0);
  return `<header class="cab"><p class="fecha">${esc(fechaLarga(s.fecha))}</p><h1>Sesión hecha</h1>
    <p class="sub">${esc(s.nombre)} · ${series} series${s.minutos ? ` · ${s.minutos} min` : ""}</p></header>
    <h2>Así queda tu plan</h2>
    ${cambiosHTML(s.cambios)}
    <button class="btn principal" data-acc="a-hoy">Hecho</button>`;
}

/* ---------- Progreso ---------- */
function vProgreso() {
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
    ${cadenas}
    <h2>Historial</h2>${hist || `<p class="nota">Aún no hay sesiones.</p>`}`;
}
const SERIES_TXT = (n, unidad) => `${L.SERIES} × ${unidad === "seg" ? n + " s" : n + " reps"}`;

/* ---------- Gráfica e historial de una cadena ---------- */
const fechaCorta = iso => L.deISO(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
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
function activarGrafica() {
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
function vCadena(id) {
  const c = L.cadena(A.cat, id);
  if (!c) return vProgreso();
  const todo = L.historial(A.cat, A.sesiones, id), pts = puntosDe(id);
  const filas = [...todo].reverse().slice(0, 60).map(p => `<tr><td>${esc(fechaCorta(p.fecha))}</td>
    <td>${esc(p.nombre)}<small>Paso ${p.paso + 1}</small></td>
    <td>${p.series.join(" · ")}${p.unidad === "seg" ? " s" : ""}<small>${p.modo === "prueba" ? "Prueba" : p.modo === "descarga" ? "Descarga" : SENS[p.sensacion] || ""}</small></td></tr>`).join("");
  return `<header class="cab"><p class="fecha"><a href="#progreso">← Progreso</a></p><h1>${esc(c.nombre)}</h1></header>
    ${pts.length ? `<div class="tarjeta">${graficaHTML(pts)}
      <p class="nota">Cada franja es un paso. Arriba del todo de la franja está lo que hace falta para subir. ${todo.length > pts.length ? "Las descargas no se dibujan." : ""}</p></div>` : ""}
    ${todo.length ? `<h2>Sesiones</h2><table class="tabla"><thead><tr><th>Fecha</th><th>Ejercicio</th><th>Series</th></tr></thead><tbody>${filas}</tbody></table>
      ${todo.length > 60 ? `<p class="nota">Se muestran las 60 últimas de ${todo.length}.</p>` : ""}`
      : `<p class="nota">Aún no has entrenado esta cadena. Cuando lo hagas, aquí verás cómo avanzas.</p>`}`;
}

/* ---------- Árbol ---------- */
function vArbol() {
  const f = A.estado.figura && L.figura(A.cat, A.estado.figura);
  const req = f ? L.requisitos(A.cat, f.id) : {};
  const figuras = A.cat.figuras.map(x => {
    const g = L.progresoFigura(A.cat, A.estado, x.id);
    return `<a class="fig ${x.id === f?.id ? "objetivo" : ""}" href="#figura/${x.id}">
      <b>${esc(x.nombre)}</b><span>${g.conseguida ? "★ Conseguida" : `${g.pct} %`}</span>
      <div class="barra"><i style="width:${g.pct}%"></i></div>${x.id === f?.id ? "<small>Tu objetivo</small>" : ""}</a>`;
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
  return `<header class="cab"><h1>Tu árbol</h1><p class="sub">Toca un paso para ver qué es y cómo se supera.</p></header>
    <h2>Figuras</h2>
    <div class="figuras">${figuras}</div>
    <h2>Cadenas</h2>
    <ul class="leyenda"><li class="hecho">Superado</li><li class="actual">Estás aquí</li>${f ? `<li class="ruta">Lo pide ${esc(f.nombre)}</li>` : ""}</ul>
    <div class="arbol">${columnas}</div>
    <dialog id="ficha" aria-labelledby="ficha-t"></dialog>`;
}
function abrirFicha(cadenaId, i) {
  const c = L.cadena(A.cat, cadenaId), p = c.pasos[i], s = A.estado.cadenas[cadenaId];
  const v = L.variante(p, A.estado.config.equipo);
  const usos = A.cat.figuras.filter(f => (L.requisitos(A.cat, f.id)[cadenaId] ?? -1) >= i).map(f => f.nombre);
  const d = document.getElementById("ficha");
  d.innerHTML = `<p class="cad">${esc(c.nombre)} · paso ${i + 1} de ${c.pasos.length}</p>
    <h3 id="ficha-t">${esc(p.nombre)}</h3>
    <p class="nota">${i < s.paso ? "✓ Superado" : i === s.paso ? (s.calibrar ? "Estás aquí · prueba pendiente" : `Estás aquí · ${SERIES_TXT(s.objetivo, p.unidad)}`) : i - s.paso === 1 ? "Es tu próximo paso" : `Te faltan ${i - s.paso} pasos`}</p>
    <p>${esc(p.tecnica)}</p>
    <p><b>Para superarlo:</b> ${SERIES_TXT(p.rango[1], p.unidad)}${p.lado ? " por lado" : ""}.</p>
    ${v.nombre !== p.nombre ? `<p><b>Con tu equipo:</b> ${esc(v.nombre)}.</p>` : ""}
    ${v.nota ? `<p class="nota">${esc(v.nota)}</p>` : ""}
    ${usos.length ? `<p><b>Sirve para:</b> ${esc(usos.join(", "))}.</p>` : ""}
    <button class="btn" data-acc="cerrar-ficha">Cerrar</button>`;
  d.showModal();
}

/* ---------- Figura ---------- */
function vFigura(id) {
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
      <b>${esc(p.nombre)}</b>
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

/* ---------- Ajustes ---------- */
function vAjustes() {
  const c = A.estado.config;
  return `<header class="cab"><h1>Ajustes</h1></header>
    <section><h2>Equipamiento</h2><div class="lista" data-zona="equipo">${equipoHTML(c.equipo)}</div></section>
    <section><h2>Días de entreno</h2><div data-zona="dias">${diasHTML(c.dias)}</div></section>
    <section><h2>Avisos</h2><label class="opcion"><input type="checkbox" data-sonido ${c.sonido === false ? "" : "checked"}>
      <span><b>Sonido del temporizador</b><small>Pita al acabar el descanso y al llegar al objetivo de segundos</small></span></label></section>
    <section><h2>Calentamiento</h2><label class="opcion"><input type="checkbox" data-calentar ${c.calentar === false ? "" : "checked"}>
      <span><b>Proponer calentamiento</b><small>De 3 a 5 minutos al empezar, según lo que toque ese día</small></span></label></section>
    <section><h2>Nivel por cadena</h2>
      <p class="nota">Si cambias el paso, la próxima sesión de esa cadena empieza con una prueba.</p>
      <div class="lista">${A.cat.cadenas.map(cd => `
        <label class="campo"><span>${esc(cd.nombre)}</span>${nivelHTML(cd, A.estado.cadenas[cd.id].paso, c.equipo).replace("data-nivel", "data-recolocar")}</label>`).join("")}</div>
    </section>
    <section><h2>Tus datos</h2>
      <p class="nota">Todo está guardado solo en este móvil. Haz una copia de vez en cuando por si cambias de móvil o borras el navegador.</p>
      <p class="nota" id="persist"></p>
      <button class="btn" data-acc="exportar">Descargar copia de seguridad</button>
      <label class="btn">Restaurar una copia<input type="file" accept="application/json,.json" data-acc="importar" hidden></label>
      <button class="btn peligro" data-acc="borrar">Borrar todo y empezar de cero</button>
    </section>
    <p class="nota centro">Dominada · versión ${VERSION_APP}</p>`;
}

/* ---------- Eventos ---------- */
document.addEventListener("click", async ev => {
  prepararAudio();
  const el = ev.target.closest("[data-acc],[data-dia]");
  if (!el || el.tagName === "INPUT") return;
  const acc = el.dataset.acc;
  const tarjeta = el.closest(".ej");
  const e = tarjeta && A.borrador ? A.borrador.ejercicios[+tarjeta.dataset.i] : null;

  if (el.dataset.dia !== undefined) {
    const d = +el.dataset.dia;
    const lista = A.estado ? A.estado.config.dias : A.alta.dias;
    const nueva = lista.includes(d) ? lista.filter(x => x !== d) : [...lista, d].sort((a, b) => a - b);
    if (A.estado) {
      if (!nueva.length) return aviso("Deja al menos un día.");
      A.estado = L.cambiarDias(A.estado, nueva); await guardarEstado();
    } else A.alta.dias = nueva;
    return pintar();
  }
  switch (acc) {
    case "alta-sig": A.alta.paso++; return pintar();
    case "alta-ant": A.alta.paso--; return pintar();
    case "alta-fin":
      A.estado = L.estadoInicial(A.cat, A.alta);
      A.alta = null;
      await guardarEstado();
      DB.pedirPersistencia();
      return ir("hoy");
    case "empezar": nuevoBorrador(); return ir("sesion");
    case "seguir": return ir("sesion");
    case "descartar":
      if (!confirm("¿Descartar la sesión empezada? No se guardará nada de ella.")) return;
      A.borrador = null; await guardarBorrador(); return pintar();
    case "salir": return ir("hoy");
    case "terminar": return terminar();
    case "a-hoy": A.resumen = null; return ir("hoy");
    case "menos": case "mas": {
      const s = +el.dataset.s, inc = e.unidad === "seg" ? 5 : 1;
      const v = Number(e.valores[s]) || 0;
      e.valores[s] = Math.max(0, v + (acc === "mas" ? inc : -inc));
      await guardarBorrador(); return pintarSesionParcial();
    }
    case "sens": e.sensacion = el.dataset.k; await guardarBorrador(); return pintarSesionParcial();
    case "saltar": e.saltado = !e.saltado; await guardarBorrador(); return pintarSesionParcial();
    case "probar-sig": {
      e.pruebas.push({ paso: e.paso, pasoId: e.pasoId, valor: Number(e.valores[0]) });
      const p = L.paso(A.cat, e.cadena, e.paso + 1), sig = L.siguienteNombre(A.cat, A.estado, e.cadena, e.paso + 1);
      const v = L.variante(p, A.estado.config.equipo);
      Object.assign(e, { paso: e.paso + 1, pasoId: p.id, pasoNombre: p.nombre, nombre: v.nombre, nota: v.nota, tecnica: p.tecnica,
        unidad: p.unidad, lado: !!p.lado, rango: p.rango, descanso: L.descansoDe(A.cat, e.cadena, e.paso + 1), valores: [""], hechas: [], lados: {},
        siguiente: sig });
      await guardarBorrador(); return pintarSesionParcial();
    }
    case "descanso": return arrancarDescanso(+el.dataset.seg);
    case "cal-tiempo": { const m = A.borrador.calentamiento.movimientos[+el.dataset.m]; return arrancarDescanso(m.cantidad, m.nombre); }
    case "cal-hecho": {
      const m = A.borrador.calentamiento.movimientos[+el.dataset.m];
      m.hecho = !m.hecho; await guardarBorrador(); return pintarSesionParcial();
    }
    case "cal-quitar":
      A.borrador.calentamiento = null;
      if (A.borrador.descanso?.nombre) A.borrador.descanso = null;
      await guardarBorrador(); return pintarSesionParcial();
    case "desc-mas": {
      const d = A.borrador?.descanso; if (!d) return;
      d.fin = Math.max(d.fin, Date.now()) + 30000; d.avisado = false; d.total = Math.max(d.total, restante(d));
      return guardarBorrador();
    }
    case "desc-fin": A.borrador.descanso = null; document.getElementById("descanso")?.remove(); return guardarBorrador();
    case "marcar": {
      const s = +el.dataset.s;
      if (!e.hechas?.[s]) return marcarHecha(e, s);
      e.hechas[s] = false; await guardarBorrador(); return pintarSesionParcial();
    }
    case "crono":
      A.crono = { i: +tarjeta.dataset.i, s: +el.dataset.s, inicio: Date.now() + PREPARACION * 1000, objetivo: e.objetivo };
      A.borrador.descanso = null; await guardarBorrador(); return pintarSesionParcial();
    case "crono-parar": return pararCrono();
    case "crono-cancelar": A.crono = null; return pintarSesionParcial();
    case "deshacer-ajuste":
      A.estado = L.deshacerAjuste(A.estado); await guardarEstado(); aviso("Hecho: plan normal."); return pintar();
    case "nodo": return abrirFicha(el.dataset.cadena, +el.dataset.paso);
    case "cerrar-ficha": return document.getElementById("ficha").close();
    case "elegir-figura": {
      const id = el.dataset.figura || null;
      A.estado = L.elegirFigura(A.cat, A.estado, id);
      await guardarEstado();
      aviso(!id ? "Hecho. Lo avanzado se conserva." : A.borrador ? "Elegida. Entrará en tu próxima sesión, no en la que tienes a medias." : "Elegida. Entrará en tus próximas sesiones.");
      return pintar();
    }
    case "exportar": return exportar();
    case "borrar":
      if (!confirm("Se borrará tu configuración, tu nivel y todas tus sesiones de este móvil. No se puede deshacer. ¿Seguir?")) return;
      await DB.borrarTodo();
      Object.assign(A, { estado: null, sesiones: [], borrador: null, alta: { paso: 0, equipo: [], dias: [0, 2, 4], niveles: {} } });
      return ir("alta");
  }
});

document.addEventListener("input", async ev => {
  const el = ev.target;
  if (el.dataset.valor !== undefined && A.borrador) {
    const e = A.borrador.ejercicios[+el.closest(".ej").dataset.i];
    e.valores[+el.dataset.valor] = el.value === "" ? "" : Number(el.value);
    await guardarBorrador();
  }
});

document.addEventListener("change", async ev => {
  const el = ev.target;
  if (el.dataset.equipo) {
    const eq = [...document.querySelectorAll("[data-equipo]:checked:not(:disabled)")].map(x => x.dataset.equipo);
    if (A.estado) { A.estado.config.equipo = eq; await guardarEstado(); aviso("Equipo guardado. Los ejercicios se adaptan solos."); pintar(); }
    else A.alta.equipo = eq;
  }
  if (el.dataset.sonido !== undefined) { A.estado.config.sonido = el.checked; await guardarEstado(); if (el.checked) { prepararAudio(); pitar(2); } }
  if (el.dataset.calentar !== undefined) { A.estado.config.calentar = el.checked; await guardarEstado(); }
  if (el.dataset.nivel) A.alta.niveles[el.dataset.nivel] = +el.value;
  if (el.dataset.recolocar) {
    A.estado.cadenas[el.dataset.recolocar] = L.colocar(A.cat, el.dataset.recolocar, +el.value);
    A.estado.aviso = null;   // ya no se puede deshacer el ajuste sin perder este cambio
    await guardarEstado(); aviso("Hecho. La próxima vez que toque empezarás con una prueba.");
    if (location.hash.startsWith("#figura")) pintar();
  }
  if (el.dataset.acc === "importar" && el.files[0]) {
    try {
      const texto = await el.files[0].text();
      let datos;
      try { datos = JSON.parse(texto); } catch { throw new Error("No se ha podido leer el archivo. Tus datos no han cambiado."); }
      const copia = E.leerCopia(A.cat, datos);   // se comprueba entera antes de preguntar y de tocar nada
      if (!confirm(`La copia está bien y tiene ${copia.sesiones.length === 1 ? "1 sesión" : `${copia.sesiones.length} sesiones`}. Sustituirá todos los datos de este móvil. ¿Seguir?`)) return;
      await DB.restaurar(copia);
      location.hash = "hoy"; location.reload();
    } catch (err) { aviso(err.message || "No se ha podido leer el archivo."); }
    finally { el.value = ""; }   // para poder elegir otra vez el mismo archivo
  }
  if (el.dataset.valor !== undefined && A.borrador?.ejercicios[+el.closest(".ej").dataset.i].modo === "prueba") pintarSesionParcial();   // por si aparece «probar siguiente»
});

async function exportar() {
  const datos = await DB.copia();
  const nombre = `dominada-copia-${hoy()}.json`;
  const archivo = new File([JSON.stringify(datos, null, 1)], nombre, { type: "application/json" });
  if (navigator.canShare?.({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo], title: "Copia de Dominada" }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(archivo); a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

async function estadoPersistencia() {
  const p = await DB.pedirPersistencia();
  const el = document.getElementById("persist");
  if (el) el.textContent = p ? "✓ El navegador no borrará estos datos aunque falte espacio." : "El navegador podría borrar los datos si le falta espacio: instala la app y haz copias.";
}

/* ---------- Logo ---------- */
function logo(t) {
  return `<svg class="logo" width="${t}" height="${t}" viewBox="0 0 64 64" aria-hidden="true">
    <rect width="64" height="64" rx="16" fill="var(--tinta)"/>
    <rect x="10" y="14" width="44" height="5" rx="2.5" fill="var(--lima)"/>
    <path d="M22 19v8a10 10 0 0 0 20 0v-8" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
    <circle cx="32" cy="24" r="5" fill="#fff"/><path d="M32 37v14" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>`;
}

iniciar().catch(err => { $app.innerHTML = `<p class="nota">No se ha podido abrir Dominada: ${esc(err.message)}</p>`; });
