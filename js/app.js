/* Dominada · arranque, rutas y eventos. Cada pantalla está en su archivo. */
import * as L from "./logica.js";
import * as P from "./plazos.js";
import * as DB from "./db.js";
import * as E from "./estado.js";
import * as Suite from "./suite.js";
import { A, VERSION_APP, $app, esc, hoy, guardarEstado, guardarBorrador, aviso, ir, pantalla } from "./comun.js";
import { vAlta } from "./alta.js";
import { vHoy } from "./hoy.js";
import { vSesion, vResumen, nuevoBorrador, terminar, pintarSesionParcial, marcarHecha, arrancarDescanso, restante, PREPARACION, pararCrono,
         arrancarReloj, prepararAudio, pitar, pantallaEncendida, soltarPantalla } from "./sesion.js";
import { vEntrenador, arrancar, parar, pulsar } from "./entrenador.js";
import { vProgreso, vCadena, activarGrafica } from "./progreso.js";
import { vArbol, vFigura } from "./arbol.js";
import { abrirFicha, leerMusculo } from "./musculos.js";
import * as Peso from "./peso.js";
import { vSemana } from "./semana.js";
import { vSalud, vPrivacidad } from "./legal.js";
import { vPlan } from "./plan.js";
import { vAjustes, exportar, paraPlato, estadoPersistencia } from "./ajustes.js";

const $nav = document.getElementById("nav");
pantalla.pintar = pintar;

const altaNueva = () => ({ paso: 0, figura: null, equipo: [], dias: [0, 2, 4], minutos: 45, niveles: {} });

async function iniciar() {
  const [cat, fig, movilidad, musculos] = await Promise.all(["data/catalogo.json", "data/figuras.json", "data/movilidad.json", "data/musculos.json"].map(async r => (await fetch(r)).json()));
  A.cat = { ...cat, figuras: fig.figuras, movilidad, musculos };
  A.estado = E.abrirEstado(A.cat, await DB.leer("estado"));
  A.borrador = E.abrirBorrador(A.cat, await DB.leer("borrador"));
  A.sesiones = E.abrirSesiones(A.cat, await DB.sesiones()).sort((a, b) => (a.id < b.id ? 1 : -1));
  if (!A.estado) A.alta = altaNueva();
  A.plato = await Suite.semana();
  window.addEventListener("hashchange", pintar);
  pintar();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
    navigator.serviceWorker.ready.then(r => r.active?.postMessage("revisar")).catch(() => {});
  }
}
let ultima = null;
function pintar() {
  const pedida = (location.hash.slice(1) || "hoy").split("/");
  const [ruta, param] = A.estado || ["salud", "privacidad"].includes(pedida[0]) ? pedida : ["alta"];   // sin configurar, solo esas dos
  document.querySelector("dialog[open]")?.close();
  parar();
  if (ruta !== "sesion") A.crono = null;
  if (ruta === "hoy" || ruta === "plan") revisarPlan();
  if (A.estado && ruta !== "sesion" && ruta !== "entrenador") prepararSemana();
  $nav.hidden = !A.estado || ["alta", "sesion", "entrenador"].includes(ruta);
  $nav.querySelectorAll("a").forEach(a => a.classList.toggle("activo", a.getAttribute("href") === "#" + ({ figura: "arbol", cadena: "progreso", semana: "progreso", salud: "ajustes", privacidad: "ajustes" }[ruta] || ruta)));
  const vistas = { alta: vAlta, hoy: vHoy, sesion: vSesion, entrenador: vEntrenador, resumen: vResumen, plan: vPlan, arbol: vArbol, figura: vFigura, progreso: vProgreso, cadena: vCadena, semana: vSemana, ajustes: vAjustes, salud: vSalud, privacidad: vPrivacidad };
  $app.innerHTML = (vistas[ruta] || vHoy)(param);
  // Se anima al cambiar de pantalla, no al repintar la misma. El entrenador no: es fijo a pantalla completa
  $app.classList.toggle("entra", ruta !== "entrenador" && location.hash !== ultima);
  ultima = location.hash;
  window.scrollTo(0, 0);
  Suite.publicar(A.cat, A.estado, A.sesiones, VERSION_APP, hoy());
  if (ruta === "ajustes") estadoPersistencia();
  if (ruta === "cadena" || ruta === "progreso") activarGrafica();
  if (ruta === "sesion") { arrancarReloj(); pantallaEncendida(); }
  else if (ruta === "entrenador") { arrancar(); pantallaEncendida(); }
  else soltarPantalla();
}
/** Vuelve a dibujar sin perder la altura a la que estabas. */
function repintar() { const y = window.scrollY; pintar(); window.scrollTo(0, y); }
/** Antes de proponer la sesión, mira si vienes de una pausa o de una semana mala. */
function revisarPlan() {
  if (!A.borrador && !A.sesiones.some(s => s.fecha === hoy())) {
    const r = L.revisar(A.cat, A.estado, A.sesiones, hoy());
    if (r.cambia) { A.estado = P.rehacer(r.estado); guardarEstado(); }
  }
}
/** Los hitos de esta semana, si aún no están o si ha cambiado el plan. */
function prepararSemana() {
  const r = P.prepararSemana(A.cat, A.estado, A.sesiones, hoy());
  if (r.cambia) { A.estado = r.estado; guardarEstado(); }
}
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
      A.estado = L.elegirFigura(A.cat, L.estadoInicial(A.cat, A.alta), A.alta.figura);
      A.alta = null;
      await guardarEstado();
      DB.pedirPersistencia();
      return ir("plan");
    case "tiempo": {
      const m = +el.dataset.min;
      if (A.estado) { A.estado.config.minutos = m; await guardarEstado(); } else A.alta.minutos = m;
      el.parentElement.querySelectorAll("button").forEach(b => { b.classList.toggle("on", b === el); b.setAttribute("aria-pressed", b === el); });
      return;
    }
    case "sin-pierna": case "con-pierna":
      A.estado = P.ajustarPierna(A.cat, { ...A.estado, sinPierna: acc === "sin-pierna" ? hoy() : null, conPierna: acc === "con-pierna" ? hoy() : null }, A.sesiones, hoy());
      await guardarEstado(); return pintar();
    case "empezar": nuevoBorrador(); return ir("sesion");
    case "empezar-guia": nuevoBorrador(); return ir("entrenador");
    case "empezar-corta": nuevoBorrador(true); return ir("entrenador");
    case "entrenador": A.borrador.descanso = null; await guardarBorrador(); return ir("entrenador");
    case "guia": return pulsar(el.dataset.q);
    case "salir-guia": return ir("hoy");
    case "seguir": case "ver-lista": return ir("sesion");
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
      e.pruebas.push({ paso: e.paso, pasoId: e.pasoId, nombre: e.nombre, valor: Number(e.valores[0]) });
      const p = L.paso(A.cat, e.cadena, e.paso + 1), sig = L.siguienteNombre(A.cat, A.estado, e.cadena, e.paso + 1);
      const v = L.variante(p, A.estado.config.equipo);
      Object.assign(e, { paso: e.paso + 1, pasoId: p.id, pasoNombre: p.nombre, nombre: v.nombre, nota: v.nota, tecnica: p.tecnica,
        unidad: p.unidad, lado: !!p.lado, rango: p.rango, descanso: L.descansoDe(A.cat, e.cadena, e.paso + 1), valores: [""], hechas: [], lados: {}, camara: [],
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
      A.estado = P.rehacer(L.deshacerAjuste(A.estado)); await guardarEstado(); aviso("Hecho: plan normal."); return pintar();
    case "musculo": return leerMusculo(el.dataset.m);
    case "nodo": case "ficha": return abrirFicha(el.dataset.cadena, +el.dataset.paso);
    case "cerrar-ficha": return document.getElementById("ficha").close();
    case "elegir-figura": {
      const id = el.dataset.figura || null;
      A.estado = L.elegirFigura(A.cat, A.estado, id);
      await guardarEstado();
      aviso(!id ? "Hecho. Lo avanzado se conserva." : A.borrador ? "Elegida. Entrará en tu próxima sesión, no en la que tienes a medias." : "Elegida. Entrará en tus próximas sesiones.");
      return pintar();
    }
    case "peso-guardar": {
      const kg = Peso.leerKg(document.getElementById("peso").value);
      if (kg === null) return aviso("Escribe tu peso en kilos, por ejemplo 72,5.");
      A.estado.pesos = Peso.apuntar(A.estado.pesos, hoy(), kg);
      await guardarEstado(); return repintar();
    }
    case "peso-quitar":
      if (!confirm("¿Borrar este peso? No se puede deshacer.")) return;
      A.estado.pesos = Peso.quitar(A.estado.pesos, el.dataset.fecha);
      await guardarEstado(); return repintar();
    case "para-plato": return paraPlato();
    case "exportar": return exportar();
    case "borrar":
      if (!confirm("Se borrará tu configuración, tu nivel y todas tus sesiones de este móvil. No se puede deshacer. ¿Seguir?")) return;
      await DB.borrarTodo();
      Object.assign(A, { estado: null, sesiones: [], borrador: null, alta: altaNueva() });
      return ir("alta");
  }
});
document.addEventListener("keydown", ev => { if (ev.key === "Enter" && ev.target.id === "peso") document.querySelector("[data-acc=peso-guardar]").click(); });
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
  if (el.dataset.voz !== undefined) { A.estado.config.voz = el.checked; await guardarEstado(); }
  if (el.dataset.calentar !== undefined) { A.estado.config.calentar = el.checked; await guardarEstado(); }
  if (el.dataset.objetivo !== undefined) A.alta.figura = el.dataset.objetivo || null;
  if (el.dataset.nivel) A.alta.niveles[el.dataset.nivel] = +el.value;
  if (el.dataset.recolocar) {
    A.estado.cadenas[el.dataset.recolocar] = L.colocar(A.cat, el.dataset.recolocar, +el.value);
    A.estado = P.rehacer(A.estado);  // los hitos salen del nivel nuevo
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
iniciar().catch(err => { $app.innerHTML = `<p class="nota">No se ha podido abrir Dominada: ${esc(err.message)}</p>`; });
