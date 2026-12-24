// Pruebas de Dominada: node tests/run.js  (Node 18+, sin instalar nada)
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as L from "../js/logica.js";
import * as E from "../js/estado.js";
import * as P from "../js/plazos.js";
import * as Suite from "../js/suite.js";
import * as Pose from "../js/pose.js";
import * as Guion from "../js/guion.js";
import { frontalAmplia } from "../js/camara.js";
import * as M from "../js/marcas.js";
import * as Peso from "../js/peso.js";
import * as Dibujo from "../js/dibujo.js";
import { VIDEOS, videoDe } from "../js/videos.js";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const leer = f => JSON.parse(readFileSync(join(raiz, "data", f), "utf8"));
const cat = { ...leer("catalogo.json"), figuras: leer("figuras.json").figuras, movilidad: leer("movilidad.json"), musculos: leer("musculos.json") };
let ok = 0, ko = 0;
const t = (nombre, cond, detalle = "") => { if (cond) ok++; else { ko++; console.log(`✗ ${nombre} ${detalle}`); } };
const reg = (cadenaId, s, series, sensacion = "plan", modo = "normal") =>
  L.regular(cat, cadenaId, s, { paso: s.paso, series, sensacion, modo });

/* --- Catálogo --- */
const equipos = Object.keys(cat.equipos);
for (const c of [...cat.cadenas, ...cat.figuras]) {
  const ids = new Set();
  for (const p of c.pasos) {
    t(`${c.id}/${p.id}: id único`, !ids.has(p.id)); ids.add(p.id);
    t(`${c.id}/${p.id}: nunca bloquea (tiene variante sin equipo)`, p.variantes.some(v => v.equipo.length === 0));
    t(`${c.id}/${p.id}: rango válido`, p.rango[0] > 0 && p.rango[0] <= p.rango[1]);
    t(`${c.id}/${p.id}: unidad`, ["reps", "seg"].includes(p.unidad));
    t(`${c.id}/${p.id}: técnica`, !!p.tecnica);
    for (const v of p.variantes) t(`${c.id}/${p.id}: equipo conocido`, v.equipo.every(e => equipos.includes(e)), v.equipo.join());
  }
}
const vertical = cadenaIds => cat.cadenas.find(c => c.id === cadenaIds).pasos.map(p => p.id);
t("cadena de tirón vertical en el orden pedido", vertical("tiron_v").join() ===
  "dead_hang,active_hang,escapulares,supinas_asistidas,supinas,neutras,pronas,pecho_barra,lsit_pull,archer,typewriter,una_mano_asistida,una_mano");
for (const tipo of Object.values(L.TIPOS)) for (const id of tipo.cadenas) t(`tipo usa cadena existente ${id}`, !!L.cadena(cat, id));

/* --- Variantes según equipo --- */
const supAsist = L.paso(cat, "tiron_v", 3);
t("con barra y bandas: con banda", L.variante(supAsist, ["barra", "bandas"]).nombre === "Dominadas supinas con banda");
t("solo barra: negativas", L.variante(supAsist, ["barra"]).nombre.startsWith("Negativas"));
t("sin nada: variante de suelo y adaptada", L.variante(supAsist, []).equipo.length === 0 && L.variante(supAsist, []).adaptada);
t("variante ideal no está adaptada", !L.variante(supAsist, ["barra", "bandas"]).adaptada);

/* --- Rotación y plan de hoy --- */
t("2 días: cuerpo completo", L.rotacion(2).join() === "completa_a,completa_b");
t("3 días: cuerpo completo", L.rotacion(3).join() === "completa_a,completa_b");
t("5 días: tirón/empuje/pierna", L.rotacion(5).join() === "tiron,empuje,pierna");
/** Series por semana de cada grupo, de media, con 3 por cadena. */
const semanales = n => {
  const rot = L.rotacion(n), g = { tiron: 0, empuje: 0, pierna: 0, core: 0 };
  const de = { tiron_v: "tiron", tiron_h: "tiron", empuje: "empuje", fondos: "empuje", pierna: "pierna", bisagra: "pierna", core: "core" };
  for (const tipo of rot) for (const c of L.TIPOS[tipo].cadenas) g[de[c]] += (L.SERIES * n) / rot.length;
  return g;
};
t("3 días: 9 series por grupo", Object.values(semanales(3)).every(x => x === 9), JSON.stringify(semanales(3)));
for (let n = 1; n <= 7; n++) t(`${n} días: la pierna recibe al menos dos tercios que el tirón y el empuje`, semanales(n).pierna >= (2 / 3) * Math.max(semanales(n).tiron, semanales(n).empuje) - 1e-9, JSON.stringify(semanales(n)));
for (let n = 1; n <= 7; n++) for (const c of cat.cadenas) t(`${n} días: se entrena ${c.id}`, L.rotacion(n).some(x => L.TIPOS[x].cadenas.includes(c.id)));
// Lunes, miércoles, jueves, viernes y sábado: la rotación de tirón, empuje y pierna
const est = L.estadoInicial(cat, { equipo: ["barra"], dias: [0, 2, 3, 4, 5], niveles: { tiron_v: 4 } });
t("colocación: nivel elegido", est.cadenas.tiron_v.paso === 4 && est.cadenas.tiron_v.calibrar);
const lunes = "2026-12-14", martes = "2026-12-15";
t("2026-12-14 es lunes", L.diaSemana(lunes) === 0);
const pl = L.planDeHoy(cat, est, lunes);
t("lunes entrena tirón", pl.entrena && pl.tipo === "tiron", JSON.stringify([pl.entrena, pl.tipo]));
t("primera sesión: pruebas de 1 serie", pl.sesion.ejercicios.every(e => e.modo === "prueba" && e.series === 1));
const pm = L.planDeHoy(cat, est, martes);
t("martes descansa, próxima el miércoles", !pm.entrena && pm.proxima === "2026-12-16");

/* --- Regulador: prueba de nivel --- */
let s = L.colocar(cat, "tiron_v", 4); // supinas [3,10]
let r = reg("tiron_v", s, [8], "plan", "prueba");
t("prueba: objetivo 75 % del máximo", !r.cadena.calibrar && r.cadena.objetivo === 6, JSON.stringify(r.cadena));
r = reg("tiron_v", s, [12], "plan", "prueba");
t("prueba: si sobra, sube de paso y vuelve a probar", r.cadena.paso === 5 && r.cadena.calibrar && r.cambio.tipo === "sube");
r = reg("tiron_v", s, [1], "duro", "prueba");
t("prueba: si falta mucho, baja de paso", r.cadena.paso === 3 && r.cadena.calibrar && r.cambio.tipo === "baja");

/* --- Regulador: progresión --- */
s = { ...L.colocar(cat, "tiron_v", 4), calibrar: false, objetivo: 6 };
r = reg("tiron_v", s, [6, 6, 6], "plan");
t("en plan y cumplido: +1", r.cadena.objetivo === 7 && r.cambio.tipo === "progresa");
r = reg("tiron_v", s, [7, 7, 6], "facil");
t("fácil y cumplido: +2", r.cadena.objetivo === 8 && r.cambio.tipo === "sube");
r = reg("tiron_v", { ...s, objetivo: 10 }, [10, 10, 10], "plan");
t("arriba del rango y cumplido: sube de paso", r.cadena.paso === 5 && r.cadena.objetivo === 5 && !r.cadena.calibrar);
r = reg("tiron_v", { ...s, objetivo: 7 }, [10, 10, 10], "facil");
t("fácil de verdad (todas ≥ máximo): sube de paso aunque el objetivo fuera menor", r.cadena.paso === 5);
r = reg("tiron_v", s, [6, 6, 6], "duro");
t("cumplido pero duro: repite", r.cadena.objetivo === 6 && r.cambio.tipo === "repite");
r = reg("tiron_v", s, [6, 6, 5], "plan");
t("casi (≥ 85 %): repite sin contar fallo", r.cadena.objetivo === 6 && r.cadena.fallos === 0);
r = reg("tiron_v", s, [5, 3, 2], "duro");
t("fallo: repite y cuenta", r.cadena.objetivo === 6 && r.cadena.fallos === 1);
r = reg("tiron_v", r.cadena, [4, 3, 2], "duro");
t("segundo fallo: baja el objetivo", r.cadena.objetivo === 3 && r.cambio.tipo === "baja", JSON.stringify(r.cadena));
r = reg("tiron_v", { ...s, objetivo: 3, fallos: 1 }, [2, 1, 1], "duro");
t("segundo fallo abajo del rango: baja un paso", r.cadena.paso === 3 && r.cambio.tipo === "baja");
r = reg("tiron_v", s, [], "plan");
t("ejercicio saltado: sin cambios", r.cambio === null && r.cadena === s);
r = reg("tiron_v", { ...s, objetivo: 10 }, [10, 10, 10], "facil");
t("tras subir de paso no queda descarga ni fallos", r.cadena.fallos === 0 && !r.cadena.descarga);
const ultimo = { ...L.colocar(cat, "tiron_v", 12), calibrar: false, objetivo: 3 };
r = reg("tiron_v", ultimo, [3, 3, 3], "facil");
t("último paso: tope", r.cadena.paso === 12 && r.cambio.tipo === "tope");

/* --- Segundos --- */
const plancha = { ...L.colocar(cat, "core", 0), calibrar: false, objetivo: 30 };
r = reg("core", plancha, [30, 30, 30], "plan");
t("segundos: en plan +5 s", r.cadena.objetivo === 35);

/* --- Estancamiento y descarga --- */
let e = s;
for (let i = 0; i < 3; i++) e = reg("tiron_v", e, [6, 6, 6], "duro").cadena;
t("3 sesiones sin avanzar: descarga", e.descarga === true);
const estD = { ...est, cadenas: { ...est.cadenas, tiron_v: e } };
const ej = L.ejercicio(cat, estD, "tiron_v");
t("sesión de descarga: 2 series y ~70 %", ej.modo === "descarga" && ej.series === 2 && ej.objetivo === 4, JSON.stringify(ej));
r = reg("tiron_v", e, [4, 4], "facil", "descarga");
t("tras descarga: vuelve al objetivo", !r.cadena.descarga && r.cadena.objetivo === 6);

/* --- Cerrar sesión y semana mala --- */
const ses = L.planDeHoy(cat, est, lunes).sesion;
const hecho = { fecha: lunes, tipo: ses.tipo, ejercicios: ses.ejercicios.map(x => ({ ...x, series: [8], sensacion: "plan" })) };
const c1 = L.cerrarSesion(cat, est, hecho);
t("cerrar sesión avanza turno", c1.estado.turno === 1 && c1.cambios.length === 3);
t("cerrar sesión no muta el estado original", est.turno === 0 && est.cadenas.tiron_v.calibrar);
const semanaPerdida = L.planDeHoy(cat, c1.estado, "2026-12-21");
t("semana perdida: toca la sesión pendiente, no se acumula", semanaPerdida.tipo === "empuje");

/* --- Figuras: catálogo --- */
t("las ocho figuras", cat.figuras.map(f => f.id).join() === "muscle_up,front_lever,back_lever,planche,bandera,handstand,hspu,v_sit");
t("cada figura tiene grupos y calentamiento", cat.figuras.every(f => L.gruposDe([f.id]).length && cat.movilidad.prepara[f.id]?.length));
t("un estado antiguo, sin las figuras nuevas, se abre y puede elegirlas", ["hspu", "v_sit"].every(id => { const e = E.abrirEstado(cat, E.sellarEstado(cat, L.estadoInicial(cat, { equipo: [], dias: [0] }))); return !e.cadenas[id] && L.elegirFigura(cat, e, id).cadenas[id].paso === 0; }));
for (const f of cat.figuras) {
  t(`${f.id}: textos`, f.resumen && f.cuidado);
  t(`${f.id}: empieza sin pedir base`, !f.pasos[0].pide);
  t(`${f.id}: tipos conocidos`, f.tipos.every(x => L.TIPOS[x]));
  for (let n = 1; n <= 7; n++) t(`${f.id}: se entrena con ${n} días`, L.rotacion(n).some(x => f.tipos.includes(x)));
  for (const e of f.equipo) t(`${f.id}: equipo conocido y explicado`, e.para && e.ids.every(x => equipos.includes(x)));
  for (const p of f.pasos) for (const [c, id] of Object.entries(p.pide || {}))
    t(`${f.id}/${p.id}: pide un paso que existe (${c}/${id})`, cat.cadenas.find(x => x.id === c)?.pasos.some(q => q.id === id));
  t(`${f.id}: explica cada cadena que pide, y solo esas`, Object.keys(L.requisitos(cat, f.id)).sort().join() === Object.keys(f.construye).sort().join());
  t(`${f.id}: tiene carga para el contrato`, L.cargaDelDia({ fecha: lunes, tipo: "tiron", ejercicios: [{ cadena: f.id, series: [5] }] }).grupos.length > 0);
}

/* --- Figuras: objetivo y sesión --- */
const eF = L.elegirFigura(cat, est, "front_lever");
t("elegir figura no muta el estado", !est.figura && !est.cadenas.front_lever && eF.figura === "front_lever");
t("la figura va primero en tirón", L.sesionDeTipo(cat, eF, "tiron").ejercicios[0].cadena === "front_lever");
t("la figura no entra en empuje", !L.sesionDeTipo(cat, eF, "empuje").ejercicios.some(x => x.cadena === "front_lever"));
const cambiada = L.elegirFigura(cat, { ...eF, cadenas: { ...eF.cadenas, front_lever: { ...eF.cadenas.front_lever, paso: 2 } } }, "planche");
t("cambiar de figura conserva lo avanzado", L.elegirFigura(cat, cambiada, "front_lever").cadenas.front_lever.paso === 2);
t("quitar la figura", !L.sesionDeTipo(cat, L.elegirFigura(cat, eF, null), "tiron").ejercicios.some(x => x.cadena === "front_lever"));

/* --- Figuras: qué me falta --- */
let g = L.progresoFigura(cat, eF, "front_lever");
const rTiron = g.requisitos.find(x => x.cadena === "tiron_v");
t("falta: pasos que quedan hasta pecho a barra", !rTiron.cumplido && rTiron.faltan === 3, JSON.stringify(rTiron));
t("con barra no sugiere barra, sí bandas", g.compras.length === 1 && g.compras[0].ids[0] === "bandas");
t("sin medir no cuenta como llegado", L.pideFalta(cat, est.cadenas, { pide: { tiron_v: "supinas" } }).length === 1);
const alto = (id, paso) => ({ ...L.colocar(cat, id, paso), calibrar: false });
const base = { ...eF, cadenas: { ...eF.cadenas, tiron_v: alto("tiron_v", 7), tiron_h: alto("tiron_h", 4), core: alto("core", 2) } };
g = L.progresoFigura(cat, base, "front_lever");
t("toda la base cumplida, pero la figura no está al 100 %", g.requisitos.every(x => x.cumplido) && g.pct < 100);

/* --- Figuras: el regulador espera a la base y nunca bloquea --- */
const una = (e0, e1) => L.cerrarSesion(cat, e0, { fecha: lunes, tipo: "tiron", ejercicios: [{ cadena: "front_lever", nombre: "x", sensacion: "plan", modo: "normal", ...e1 }] });
let f1 = una(eF, { paso: 0, modo: "prueba", series: [15] });
t("sin base: espera en el paso superado", f1.estado.cadenas.front_lever.paso === 0 && !f1.estado.cadenas.front_lever.calibrar && f1.cambios[0].tipo === "espera", JSON.stringify(f1.cambios));
t("sin base: no ofrece probar el siguiente", L.ejercicio(cat, eF, "front_lever").siguiente === null);
f1 = una({ ...f1.estado, cadenas: { ...base.cadenas, front_lever: { ...f1.estado.cadenas.front_lever, sesiones: 2 } } }, { paso: 0, series: [12, 12, 12] });
t("al llegar la base: sube", f1.estado.cadenas.front_lever.paso === 1 && f1.cambios[0].tipo === "sube");
f1 = L.cerrarSesion(cat, { ...eF, cadenas: { ...eF.cadenas, core: alto("core", 1), tiron_v: L.colocar(cat, "tiron_v", 4) } }, { fecha: lunes, tipo: "tiron", ejercicios: [
  { cadena: "front_lever", paso: 0, modo: "prueba", series: [15] }, { cadena: "tiron_v", paso: 4, modo: "prueba", series: [6] }] });
t("cuenta la base conseguida en la misma sesión", f1.estado.cadenas.front_lever.paso === 1);

/* --- Figuras: conseguida --- */
const casi = { ...base, cadenas: { ...base.cadenas, front_lever: alto("front_lever", 5) } };
f1 = una(casi, { paso: 5, series: [3, 3, 3] });
t("figura conseguida con el mínimo del último paso", f1.estado.logros.front_lever === lunes && f1.cambios[0].tipo === "logro" && L.progresoFigura(cat, f1.estado, "front_lever").pct === 100);
t("el logro solo se anuncia una vez", !una(f1.estado, { paso: 5, series: [4, 4, 4] }).cambios.some(x => x.tipo === "logro"));
t("con un ejercicio sustituto no se da por conseguida", !una({ ...casi, config: { ...casi.config, equipo: [] } }, { paso: 5, series: [9, 9, 9] }).estado.logros.front_lever);

/* --- Figuras de brazos rectos: ritmo mínimo --- */
t("tienen ritmo solo las de brazos rectos", cat.figuras.filter(f => f.ritmo).map(f => f.id).join() === "front_lever,back_lever,planche");
const conBase = id => { const e0 = L.elegirFigura(cat, est, id); return { ...e0, cadenas: { ...Object.fromEntries(cat.cadenas.map(c => [c.id, alto(c.id, c.pasos.length - 1)])), [id]: e0.cadenas[id] } }; };
/** Entrena la figura cada `cada` días, siempre al tope y marcando «Fácil». Devuelve los días y sesiones de cada paso. */
const alTope = (id, cada) => {
  let e0 = conBase(id); e0.cadenas[id] = { ...e0.cadenas[id], calibrar: false };
  const pasos = L.figura(cat, id).pasos, subidas = [];
  for (let n = 0; n < 200 && e0.cadenas[id].paso < pasos.length - 1; n++) {
    const i = e0.cadenas[id].paso, fecha = L.sumarDias(lunes, n * cada);
    e0 = L.cerrarSesion(cat, e0, { fecha, tipo: "tiron", ejercicios: [{ cadena: id, paso: i, modo: "normal", series: Array(3).fill(pasos[i].rango[1]), sensacion: "facil" }] }).estado;
    if (e0.cadenas[id].paso > i) subidas.push({ n: n + 1, dia: n * cada });
  }
  return subidas;
};
for (const id of ["front_lever", "back_lever", "planche"]) {
  for (const cada of [1, 3]) {
    const ss = alTope(id, cada);
    t(`${id} cada ${cada} días: llega al final`, ss.length === L.figura(cat, id).pasos.length - 1, JSON.stringify(ss));
    t(`${id} cada ${cada} días: mínimo 3 sesiones por paso`, ss.every((x, k) => x.n - (ss[k - 1]?.n ?? 0) >= 3));
    t(`${id} cada ${cada} días: mínimo una semana entre subidas`, ss.every((x, k) => !k || x.dia - ss[k - 1].dia >= 7));
  }
}
t("handstand no lleva freno", alTope("handstand", 1).at(-1).n === 5);
const cierra = (e0, x, fecha = lunes) => L.cerrarSesion(cat, e0, { fecha, tipo: "tiron", ejercicios: [{ cadena: "front_lever", nombre: "x", sensacion: "facil", modo: "normal", ...x }] });
let fr = cierra(conBase("front_lever"), { paso: 0, modo: "prueba", series: [15] });
t("primera prueba libre: quien tiene nivel sube", fr.estado.cadenas.front_lever.paso === 1 && fr.estado.cadenas.front_lever.calibrar);
t("primera prueba: ofrece probar el siguiente", !!L.ejercicio(cat, conBase("front_lever"), "front_lever").siguiente);
fr = cierra(fr.estado, { paso: 3, modo: "prueba", series: [8] });
t("y puede medir varios pasos el mismo día", fr.estado.cadenas.front_lever.paso === 3 && fr.estado.cadenas.front_lever.sesiones === 0);
const vuelta = { ...fr.estado, cadenas: { ...fr.estado.cadenas, front_lever: { ...fr.estado.cadenas.front_lever, calibrar: true } } };
t("prueba tras una pausa: no ofrece saltar", L.ejercicio(cat, vuelta, "front_lever").siguiente === null);
fr = cierra(vuelta, { paso: 3, modo: "prueba", series: [20] });
t("prueba tras una pausa: no se salta el ritmo", fr.estado.cadenas.front_lever.paso === 3 && fr.cambios[0].tipo === "espera" && !fr.estado.cadenas.front_lever.calibrar);
t("el aviso dice cuántas sesiones quedan", fr.cambios[0].texto.includes("3 sesiones más"), fr.cambios[0].texto);

/* --- Calentamiento --- */
const mov = cat.movilidad, zonas = Object.keys(mov.zonas);
t("si hay que apoyar las manos, prepara las muñecas con apoyo", ["empuje", "completa_a"].every(x => L.calentamiento(cat, L.sesionDeTipo(cat, est, x)).movimientos.some(m => m.id === "munecas_suelo")));
t("movimientos con id único", new Set(mov.movimientos.map(m => m.id)).size === mov.movimientos.length);
for (const m of mov.movimientos) t(`${m.id}: completo`, m.nombre && m.tecnica && ["reps", "seg"].includes(m.unidad) && m.cantidad > 0 && m.dura > 0 && m.zonas.every(z => zonas.includes(z)));
for (const c of [...cat.cadenas, ...cat.figuras]) t(`${c.id}: sabe qué zonas preparar`, mov.prepara[c.id]?.length > 0 && mov.prepara[c.id].every(z => mov.movimientos.some(m => m.zonas.includes(z))));
for (const tipo of Object.keys(L.TIPOS)) for (const id of [null, ...cat.figuras.map(f => f.id)]) {
  const se = L.sesionDeTipo(cat, L.elegirFigura(cat, est, id), tipo), ca = L.calentamiento(cat, se), n = `calentamiento ${tipo} + ${id || "sin figura"}`;
  const pide = new Set(se.ejercicios.flatMap(e => mov.prepara[e.cadena]));
  t(`${n}: de 3 a 5 min`, ca.segundos >= 180 && ca.segundos <= 300 && ca.segundos === ca.movimientos.reduce((a, m) => a + m.dura, 0), ca.segundos);
  t(`${n}: prepara todas las zonas`, [...pide].every(z => ca.movimientos.some(m => m.zonas.includes(z))), ca.movimientos.map(m => m.id).join());
  t(`${n}: nada que no haga falta`, ca.movimientos.every(m => m.id === mov.general || m.zonas.some(z => pide.has(z))));
}

/* --- Descanso --- */
t("descanso: cadenas de 1 a 3 min", L.descansoDe(cat, "tiron_v", 0) === 60 && L.descansoDe(cat, "tiron_v", 12) === 180);
t("descanso: figuras de 1,5 a 3 min", L.descansoDe(cat, "planche", 0) === 90 && L.descansoDe(cat, "planche", 5) === 180);
for (const c of [...cat.cadenas, ...cat.figuras]) t(`descanso de ${c.id}: nunca baja y va de 30 en 30`,
  c.pasos.every((p, i) => { const d = L.descansoDe(cat, c.id, i); return d % 30 === 0 && (!i || d >= L.descansoDe(cat, c.id, i - 1)); }));
t("la sesión usa ese descanso", L.ejercicio(cat, est, "tiron_v").descanso === L.descansoDe(cat, "tiron_v", 4));

/* --- Datos guardados: versiones anteriores y catálogo que crece --- */
const v1 = JSON.parse(JSON.stringify({ ...est, version: 1, cadenas: { ...est.cadenas, front_lever: alto("front_lever", 2) }, figura: "front_lever",
  aviso: { tipo: "pausa", texto: "x", antes: { tiron_v: alto("tiron_v", 4) } } }));
delete v1.cadenas.bisagra;   // entonces no existía
const nuevo = structuredClone(cat);   // catálogo futuro: un paso nuevo delante y una cadena más
nuevo.cadenas.find(c => c.id === "tiron_v").pasos.splice(2, 0, { ...cat.cadenas[0].pasos[0], id: "nuevo" });
nuevo.cadenas.push({ ...cat.cadenas[0], id: "futura" });
let ab = E.abrirEstado(cat, v1);
t("v1 se abre igual", Object.entries(v1.cadenas).every(([id, x]) => JSON.stringify(ab.cadenas[id]) === JSON.stringify(x)) && ab.version === 2);
ab = E.abrirEstado(nuevo, v1);
t("v1 con un paso nuevo delante: mismo ejercicio", L.paso(nuevo, "tiron_v", ab.cadenas.tiron_v.paso).id === "supinas" && ab.aviso.antes.tiron_v.paso === 5);
t("cadena nueva: empieza en su primer paso con prueba", ["bisagra", "futura"].every(id => ab.cadenas[id].paso === 0 && ab.cadenas[id].calibrar));
t("y el plan funciona", !!L.planDeHoy(nuevo, ab, lunes).sesion);
const v2 = JSON.parse(JSON.stringify(E.sellarEstado(cat, E.abrirEstado(cat, v1))));
t("v2 con un paso nuevo delante: mismo ejercicio", E.abrirEstado(nuevo, v2).cadenas.tiron_v.paso === 5 && v2.cadenas.tiron_v.pasoId === "supinas");
t("guardar y abrir no cambia nada", JSON.stringify(E.abrirEstado(cat, v2)) === JSON.stringify(E.abrirEstado(cat, v1)));
t("un paso retirado: el más cercano y se mide otra vez", E.abrirEstado(cat, { ...v2, cadenas: { ...v2.cadenas, core: { ...v2.cadenas.core, paso: 99, pasoId: "ya_no_existe" } } }).cadenas.core.calibrar);
const sv = [{ id: "a", fecha: lunes, ejercicios: [{ cadena: "tiron_v", paso: 4, pasoId: "supinas", series: [5] }, { cadena: "retirada", paso: 0, series: [5] }] }];
t("el historial también sigue al ejercicio", L.historial(nuevo, E.abrirSesiones(nuevo, sv), "tiron_v")[0].paso === 5 && E.abrirSesiones(nuevo, sv)[0].ejercicios.length === 1);
const bor = { fecha: lunes, ejercicios: [{ cadena: "tiron_v", paso: 4, pasoId: "supinas", pruebas: [{ paso: 3, valor: 9 }] }] };
t("la sesión a medias también", E.abrirBorrador(nuevo, bor).ejercicios[0].paso === 5 && E.abrirBorrador(nuevo, bor).ejercicios[0].pruebas[0].paso === 4 && E.abrirBorrador(cat, undefined) === null);
for (const c of [...cat.cadenas, ...cat.figuras]) for (const id of E.PASOS_V1[c.id] || []) t(`el paso antiguo ${c.id}/${id} sigue existiendo`, c.pasos.some(p => p.id === id));

/* --- Copias de seguridad --- */
const copia = JSON.parse(JSON.stringify({ app: "dominada", formato: 1, estado: v1, sesiones: [{ id: "a", ...hecho, minutos: 30, cambios: c1.cambios }] }));
const lee = (cambiar = () => {}, catalogo = cat) => { const d = structuredClone(copia); cambiar(d, d.estado); try { return E.leerCopia(catalogo, d); } catch (err) { return err.message; } };
t("copia antigua: se acepta y se pone al día", lee().estado?.version === 2 && lee().estado.cadenas.tiron_v.pasoId === "supinas" && lee().sesiones.length === 1, JSON.stringify(lee()).slice(0, 200));
t("copia nueva: ida y vuelta", JSON.stringify(E.leerCopia(cat, { ...copia, ...lee() })) === JSON.stringify(lee()));
t("copia antigua con catálogo nuevo", lee(undefined, nuevo).estado?.cadenas.tiron_v.paso === 5 && !!lee(undefined, nuevo).estado.cadenas.futura);
t("copia de antes de la cadena de isquios: se acepta y la añade", !copia.estado.cadenas.bisagra && lee().estado?.cadenas.bisagra.calibrar === true);
t("copia sin sesiones hechas", lee(d => { d.sesiones = []; }).sesiones?.length === 0);
const malas = {
  "vacía": d => { delete d.estado; }, "de otra app": d => { d.app = "taper"; }, "de una versión más nueva": (d, x) => { x.version = 99; },
  "sin configuración": (d, x) => { delete x.config; }, "sin días": (d, x) => { x.config.dias = []; }, "día imposible": (d, x) => { x.config.dias = [7]; },
  "sin una cadena": (d, x) => { delete x.cadenas.core; }, "paso inexistente": (d, x) => { x.cadenas.tiron_v.paso = 99; },
  "objetivo nulo": (d, x) => { x.cadenas.empuje.objetivo = null; }, "cadena desconocida": (d, x) => { x.cadenas.otra = x.cadenas.core; },
  "figura sin nivel": (d, x) => { x.figura = "planche"; }, "turno negativo": (d, x) => { x.turno = -1; }, "aviso roto": (d, x) => { x.aviso = { tipo: "pausa" }; },
  "logro sin fecha": (d, x) => { x.logros = { planche: "ayer" }; }, "sin lista de sesiones": d => { delete d.sesiones; },
  "sesión sin fecha": d => { delete d.sesiones[0].fecha; }, "fecha imposible": d => { d.sesiones[0].fecha = "2026-02-31"; },
  "serie que no es número": d => { d.sesiones[0].ejercicios[0].series = ["<b>8</b>"]; }, "minutos con código": d => { d.sesiones[0].minutos = "<img>"; },
  "sesiones repetidas": d => { d.sesiones.push(d.sesiones[0]); }
};
for (const [que, f] of Object.entries(malas)) t(`copia ${que}: se rechaza con un mensaje claro`, typeof lee(f) === "string" && /copia/.test(lee(f)), JSON.stringify(lee(f)).slice(0, 120));
for (const x of [null, [], 3, "hola", { app: "dominada", estado: 5 }]) { let m = ""; try { E.leerCopia(cat, x); } catch (err) { m = err.message; } t(`copia que es ${JSON.stringify(x)}: se rechaza`, /copia/.test(m), m); }

/* --- Pausas y semana mala --- */
const listo = { ...est, cadenas: Object.fromEntries(Object.keys(est.cadenas).map(id => [id, { ...est.cadenas[id], calibrar: false, fallos: 1 }])) };
const sesF = (fecha, sensacion, series = [6, 6, 6]) => ({ id: fecha, fecha, tipo: "tiron", ejercicios: ["tiron_v", "tiron_h", "core"].map(c => ({ cadena: c, paso: 0, modo: "normal", objetivo: 6, series, sensacion })) });
const rev = (e0, ss, f) => L.revisar(cat, e0, ss, f);
t("sin sesiones: nada", !rev(listo, [], lunes).cambia);
t("una semana perdida: nada, retoma donde estaba", !rev(listo, [sesF("2026-12-05", "plan")], lunes).cambia);
let p1 = rev(listo, [sesF("2026-12-02", "plan")], lunes);
t("12 días sin entrenar: vuelta suave en todas, mismo paso", p1.cambia && Object.entries(p1.estado.cadenas).every(([id, x]) => x.descarga && x.fallos === 0 && x.paso === listo.cadenas[id].paso));
t("la misma pausa no se aplica dos veces", !rev(p1.estado, [sesF("2026-12-02", "plan")], martes).cambia);
t("deshacer devuelve el plan normal", JSON.stringify(L.deshacerAjuste(p1.estado).cadenas) === JSON.stringify(listo.cadenas));
t("tras deshacer no vuelve a insistir", !rev(L.deshacerAjuste(p1.estado), [sesF("2026-12-02", "plan")], martes).cambia);
const p2 = rev(p1.estado, [sesF("2026-12-02", "plan")], "2026-12-26");
t("si la pausa se alarga: prueba de nivel, sin cambiar de paso", p2.estado.cadenas.tiron_v.calibrar && !p2.estado.cadenas.tiron_v.descarga && p2.estado.cadenas.tiron_v.paso === 4);
t("y deshacer vuelve al plan original", !L.deshacerAjuste(p2.estado).cadenas.tiron_v.descarga && !L.deshacerAjuste(p2.estado).cadenas.tiron_v.calibrar);
t("una figura elegida durante la pausa no se pierde si se alarga", !!rev(L.elegirFigura(cat, p1.estado, "planche"), [sesF("2026-12-02", "plan")], "2026-12-26").estado.cadenas.planche);
const mala = [sesF("2026-12-10", "duro"), sesF("2026-12-12", "plan", [3, 2, 2])];
const p3 = rev(listo, mala, lunes);
t("semana mala: próxima suave", p3.estado.aviso?.tipo === "semana_mala" && p3.estado.cadenas.empuje.descarga);
t("una sola sesión mala no es una semana mala", !rev(listo, mala.slice(0, 1), lunes).cambia);
t("semana normal: nada", !rev(listo, [sesF("2026-12-10", "plan"), sesF("2026-12-12", "duro")], lunes).cambia);
t("la semana mala ya tratada no cuenta otra vez", !rev(p3.estado, [...mala, sesF("2026-12-15", "duro")], "2026-12-16").cambia);
const trasSuave = L.cerrarSesion(cat, p3.estado, { fecha: lunes, tipo: "tiron", ejercicios: [{ cadena: "tiron_v", paso: 4, modo: "descarga", series: [2, 2] }] }).estado;
t("al entrenar se va el aviso y la cadena vuelve a su objetivo", !trasSuave.aviso && !trasSuave.cadenas.tiron_v.descarga && trasSuave.cadenas.tiron_v.objetivo === listo.cadenas.tiron_v.objetivo);

/* --- Cambio de días --- */
const conTurno = (n, turno) => ({ ...est, config: { ...est.config, dias: [0, 1, 2, 3, 4, 5, 6].slice(0, n) }, turno });
const toca = e0 => { const rr = L.rotacion(e0.config.dias.length); return rr[e0.turno % rr.length]; };
t("de 5 a 4 días: sigue tocando pierna", toca(L.cambiarDias(conTurno(5, 5), [0, 1, 3, 4])) === "pierna");
t("de 4 a 5 días: sigue tocando empuje", toca(L.cambiarDias(conTurno(4, 5), [0, 1, 2, 3, 4])) === "empuje");
t("de 5 a 3 días: de empuje a cuerpo completo", L.rotacion(3).includes(toca(L.cambiarDias(conTurno(5, 1), [0, 2, 4]))));
t("de 3 a 2 días: sigue tocando la misma", toca(L.cambiarDias(conTurno(3, 1), [0, 3])) === "completa_b");
t("ordena los días y no muta", L.cambiarDias(est, [4, 0]).config.dias.join() === "0,4" && est.config.dias.length === 5);

/* --- Historial para la gráfica --- */
const hh = L.historial(cat, [
  { id: "b", fecha: "2026-12-12", ejercicios: [{ cadena: "tiron_v", paso: 5, series: [5, 4], modo: "normal" }] },
  { id: "a", fecha: "2026-12-10", ejercicios: [{ cadena: "tiron_v", paso: 4, series: [12], modo: "prueba" }, { cadena: "core", paso: 0, series: [30] }] },
  { id: "c", fecha: "2026-12-13", ejercicios: [{ cadena: "tiron_v", paso: 5, series: [] }] }], "tiron_v");
t("historial: orden, sin saltados", hh.map(x => x.id).join() === "a,b");
t("historial: nivel comparable entre pasos", hh[0].nivel === 5 && hh[1].nivel === 5.5, JSON.stringify(hh));

/* --- Contrato --- */
const carga = L.cargaDelDia(hecho);
t("carga: isquios cuentan como pierna", (x => x.piernaDura && x.grupos.join() === "pierna")(L.cargaDelDia({ fecha: lunes, tipo: "completa_b", ejercicios: [{ cadena: "bisagra", series: [5], sensacion: "duro" }] })));
t("carga: formato", carga.origen === "dominada" && carga.fecha === lunes && carga.seriesEfectivas === 3 && carga.intensidad === "dura");

/* --- Músculos y fichas --- */
const musculos = Object.keys(cat.musculos.nombres), silueta = cat.musculos.silueta;
for (const c of [...cat.cadenas, ...cat.figuras]) for (const p of c.pasos) {
  const n = `${c.id}/${p.id}`;
  t(`${n}: 2 errores comunes`, p.errores?.length === 2 && p.errores.every(x => x.length > 10));
  for (const v of [p, ...p.variantes.filter(x => x.musculos || x.ayudan)])
    t(`${n}: músculos conocidos y sin repetir`, v.musculos?.length && v.ayudan?.length && [...v.musculos, ...v.ayudan].every(m => musculos.includes(m)) && new Set([...v.musculos, ...v.ayudan]).size === v.musculos.length + v.ayudan.length);
  // Ni con todo «fácil» se puede ir más rápido que el plazo rápido del paso (la dosis de referencia es entrenar 3 días)
  const inc = p.unidad === "seg" ? 5 : 1, veces = L.figura(cat, c.id) ? 3 : 1.5, r = (p.rango[1] - p.rango[0]) / inc;
  t(`${n}: plazo creíble`, p.semanas?.length === 2 && p.semanas[0] < p.semanas[1] && p.semanas[0] >= (r / 2 + 1) / veces - 1e-9, p.semanas?.join());
}
t("cada músculo está en la silueta", musculos.every(m => silueta.frente[m] || silueta.espalda[m]));
const puesta = (fecha, cadena, paso, series, nombre = "") => ({ id: fecha, fecha, tipo: "completa_a", ejercicios: [{ cadena, paso, nombre, series, modo: "normal", sensacion: "plan" }] });
const ss = P.seriesSemana(cat, [puesta("2026-01-05", "empuje", 3, [8, 8, 8]), puesta("2026-01-11", "empuje", 3, [8, 0]), puesta("2026-01-04", "empuje", 3, [8])], "2026-01-11");
t("series: 7 días, entera la principal y media la que ayuda", ss.pecho === 4 && ss.hombro === 2 && !ss.dorsal, JSON.stringify(ss));
t("series: una variante que es otro ejercicio cuenta sus músculos", (x => x.oblicuos === 3 && !x.dorsal)(P.seriesSemana(cat, [puesta("2026-01-11", "bandera", 3, [5, 5, 5], "Plancha lateral con pies en una silla y pierna elevada")], "2026-01-11")));

/* --- Plazos --- */
const inicio = (dias, extra = {}) => L.estadoInicial(cat, { equipo: ["barra", "paralelas", "anillas", "poste"], dias, ...extra });
const cero = inicio([0, 2, 4]);
for (const f of cat.figuras) {
  const p = P.prevision(cat, cero, f.id), etapas = p.etapas;
  t(`plazo ${f.id}: horquilla con sentido`, p.semanas[0] >= 12 && p.semanas[1] > p.semanas[0] && p.semanas.every(Number.isFinite), p.semanas.join());
  t(`plazo ${f.id}: todas las etapas, en orden`, etapas.length === f.pasos.length && etapas.every((e, i) => e.hasta[0] > e.desde[0] && (!i || (e.desde[0] >= etapas[i - 1].hasta[0] && e.desde[1] >= etapas[i - 1].hasta[1]))));
  t(`plazo ${f.id}: ninguna etapa empieza sin su base`, etapas.every(e => e.base.every(b => e.desde[0] >= b.semanas[0] && e.desde[1] >= b.semanas[1])));
  t(`plazo ${f.id}: con 1 día se tarda más`, P.prevision(cat, inicio([0]), f.id).semanas[0] > p.semanas[0]);
  t(`plazo ${f.id}: con más nivel se tarda menos`, P.prevision(cat, inicio([0, 2, 4], { niveles: { tiron_v: 7, tiron_h: 4, empuje: 7, fondos: 5, core: 7 } }), f.id).semanas[1] < p.semanas[1]);
  t(`refuerzo ${f.id}: 5 músculos con series`, P.refuerzo(cat, L.elegirFigura(cat, cero, f.id), f.id).every(r => musculos.includes(r.id) && r.series > 0));
}
t("plazo: la planche tarda más que el pino", P.prevision(cat, cero, "planche").semanas[0] > P.prevision(cat, cero, "handstand").semanas[0]);
t("plazo: avisa si falta el equipo de la figura", P.prevision(cat, inicio([0, 2, 4], { equipo: [] }), "front_lever").sinEquipo === true && !P.prevision(cat, cero, "front_lever").sinEquipo);
t("metas generales: una por cadena", P.metas(cat, cero).length === cat.cadenas.length && P.metas(cat, cero).every(m => m.semanas[1] > 0));

/* --- Tiempo por sesión --- */
const medidas = e => ({ ...e, cadenas: Object.fromEntries(Object.entries(e.cadenas).map(([id, s]) => [id, { ...s, calibrar: false }])) });
const conNivel = { tiron_v: 7, tiron_h: 4, empuje: 7, fondos: 5, pierna: 5, bisagra: 6, core: 7 };
const conTiempo = (minutos, figura) => L.sesionDeTipo(cat, medidas(L.elegirFigura(cat, inicio([0, 2, 4], { minutos, niveles: conNivel }), figura)), "completa_a").ejercicios;
t("60 min o sin límite: 3 series", [60, undefined].every(m => conTiempo(m, "front_lever").every(e => e.series === 3)));
t("30 min: recorta sin quitar ejercicios y sin tocar la figura", (x => x.length === 5 && x[0].series === 3 && x.some(e => e.series === 2) && L.minutosDe(x) < L.minutosDe(conTiempo(60, "front_lever")))(conTiempo(30, "front_lever")));
t("45 min: primero recorta lo que no ayuda a la figura", (x => x.find(e => e.cadena === "tiron_v").series >= x.find(e => e.cadena === "pierna").series && x.some(e => e.series === 2))(conTiempo(45, "front_lever")));
t("con 2 series previstas también se progresa", L.regular(cat, "empuje", { ...L.colocar(cat, "empuje", 3), calibrar: false }, { paso: 3, series: [5, 5], previstas: 2, sensacion: "plan", modo: "normal" }).cadena.objetivo === 6);
t("con 3 previstas, hacer 2 no cumple", L.regular(cat, "empuje", { ...L.colocar(cat, "empuje", 3), calibrar: false }, { paso: 3, series: [5, 5], sensacion: "plan", modo: "normal" }).cadena.objetivo === 5);

/* --- Hitos semanales --- */
const lun = "2026-01-05", conFig = medidas(L.elegirFigura(cat, cero, "handstand"));
const sem = P.prepararSemana(cat, conFig, [], lun);
t("semana: se fija una vez", sem.cambia && sem.estado.semana.previstas === 3 && !P.prepararSemana(cat, sem.estado, [], "2026-01-08").cambia && P.prepararSemana(cat, sem.estado, [], "2026-01-12").cambia);
t("semana: un hito por cadena que toca", new Set(sem.estado.semana.hitos.map(h => h.cadena)).size === cat.cadenas.length + 1 && sem.estado.semana.hitos.length === cat.cadenas.length + 1);
t("semana: sin medir, el hito es medir", P.prepararSemana(cat, cero, [], lun).estado.semana.hitos.every(h => h.tipo === "prueba"));
t("semana: cambia si cambian los días, el tiempo o la figura", [L.cambiarDias(sem.estado, [0, 1]), { ...sem.estado, config: { ...sem.estado.config, minutos: 30 } }, L.elegirFigura(cat, sem.estado, "planche")].every(e => P.prepararSemana(cat, e, [], lun).cambia));
t("semana: a mitad de semana solo cuenta lo que queda", P.prepararSemana(cat, conFig, [], "2026-01-08").estado.semana.previstas === 1 && P.prepararSemana(cat, conFig, [], "2026-01-10").estado.semana.hitos.length === 0);
{ // Hacer la semana tal como se pide cumple todos los hitos; no hacerla no cumple ninguno
  let e = sem.estado; const hechas = [];
  for (const fecha of [lun, "2026-01-07", "2026-01-09"]) {
    const ejercicios = L.planDeHoy(cat, e, fecha).sesion.ejercicios.map(x => ({ ...x, series: Array(x.series).fill(x.objetivo), sensacion: "plan" }));
    hechas.unshift({ id: fecha, fecha, tipo: "completa_a", ejercicios }); e = L.cerrarSesion(cat, e, { fecha, ejercicios }).estado;
  }
  const v = P.verSemana(cat, e, hechas);
  t("semana cumplida: todos los hitos", v.numero === 1 && v.hechas === 3 && v.hitos.every(h => h.cumplido), JSON.stringify(v.hitos.filter(h => !h.cumplido)));
  t("semana sin entrenar: ninguno", P.verSemana(cat, sem.estado, []).hitos.every(h => !h.cumplido));
  t("semana siguiente: es la 2", P.verSemana(cat, P.prepararSemana(cat, e, hechas, "2026-01-12").estado, hechas).numero === 2);
  t("los hitos sobreviven a guardar y abrir", JSON.stringify(E.abrirEstado(cat, JSON.parse(JSON.stringify(E.sellarEstado(cat, e)))).semana) === JSON.stringify(e.semana));
  t("hitos dañados: se descartan y se recalculan", !E.abrirEstado(cat, { ...E.sellarEstado(cat, e), semana: { lunes: "x" } }).semana);
}
const prox = P.proximasSemanas(cat, conFig, [], lun);
t("próximas 4 semanas, de lunes a lunes", prox.map(s => s.lunes).join() === "2026-01-12,2026-01-19,2026-01-26,2026-02-02" && prox.every(s => s.hitos.length));
/* --- Conexión con Plato --- */
{
  const lun = "2026-12-14", mas = n => L.sumarDias(lun, n);
  const con = (dias, extra = {}) => ({ ...L.estadoInicial(cat, { equipo: ["barra"], dias }), ...extra });
  const ses = (fecha, tipo, mas = {}) => ({ fecha, tipo, minutos: 45, ejercicios: L.TIPOS[tipo].cadenas.map(c => ({ cadena: c, paso: 0, nombre: c, modo: "normal", objetivo: 5, series: [5, 5, 5], sensacion: "plan" })), ...mas });
  const deDia = (d, f) => d.find(x => x.fecha === f);

  const est4 = con([0, 1, 3, 4]);
  const c = Suite.carga(cat, est4, [ses(mas(-1), "tiron"), ses(mas(-40), "tiron"), ses(mas(-3), "empuje", { minutos: 600 }), ses(mas(-4), "empuje", { minutos: 1 })], lun);
  t("suite: lo hecho lleva minutos si son creíbles", deDia(c, mas(-1)).minutos === 45 && deDia(c, mas(-1)).estado === "realizada" && !deDia(c, mas(-3)).minutos && !deDia(c, mas(-4)).minutos);
  t("suite: no manda lo antiguo", !deDia(c, mas(-40)));
  const m = deDia(c, mas(-1)).marcas;
  t("suite: lo hecho lleva el nivel de cada ejercicio, el de la gráfica", m.length > 0 && m.every(x => x.nombre && Math.abs(x.nivel - Math.max(...L.historial(cat, [ses(mas(-1), "tiron")], x.cadena).map(h => h.nivel))) < 0.01), JSON.stringify(m));
  t("suite: lo previsto no lleva marcas", c.filter(x => x.estado === "planificada").every(x => !x.marcas));
  t("suite: previstos en el orden de la rotación", [0, 1, 3, 4, 7].map(n => deDia(c, mas(n)).sesion).join() === "tiron,empuje,pierna,tiron_empuje,tiron");
  t("suite: los días sin entreno son descanso", deDia(c, mas(2)).tipo === "descanso" && c.filter(x => x.estado === "planificada").length === 14);
  t("suite: avisa de la pierna prevista", deDia(c, mas(3)).grupos.includes("pierna") && !deDia(c, mas(0)).grupos.includes("pierna"));
  t("suite: con la sesión de hoy hecha, hoy no se prevé", Suite.carga(cat, est4, [ses(lun, "tiron")], lun).filter(x => x.fecha === lun).length === 1);
  t("suite: ni peso ni notas", !/peso|nota|sensacion/.test(JSON.stringify(c)));

  const semana = Suite.leerSemana({ esquema: "plato.semana.v1", datos: [{ fecha: lun, evita_pierna: true, carrera: "no", deficit: true }, { fecha: mas(1), carrera: "larga", evita_pierna: true }, null, { fecha: "x" }] });
  t("suite: lee la semana y descarta lo raro", Object.keys(semana).length === 2 && semana[lun].deficit && Object.keys(Suite.leerSemana({ esquema: "otro", datos: [] })).length === 0 && Object.keys(Suite.leerSemana(undefined)).length === 0);

  const completa = con([0, 2, 4]);
  t("suite: propone aplazar y dice por qué", Suite.consejo(cat, completa, [ses(mas(-3), "completa_b")], semana, lun)?.texto.startsWith("Mañana tienes tirada larga"));
  t("suite: sin pierna hoy no molesta", Suite.consejo(cat, est4, [], semana, lun) === null);
  t("suite: no deja la pierna olvidada", Suite.consejo(cat, completa, [ses(mas(-9), "completa_b"), ses(mas(-2), "tiron")], semana, lun) === null);
  t("suite: si dices que no, no insiste", Suite.consejo(cat, { ...completa, conPierna: lun }, [], semana, lun) === null);
  t("suite: sin Plato, el plan es el de siempre", Suite.consejo(cat, completa, [], {}, lun) === null);

  const sin = L.planDeHoy(cat, { ...completa, sinPierna: lun }, lun);
  t("sin pierna: cuerpo completo sin pierna", sin.sesion.ejercicios.map(e => e.cadena).join() === "tiron_v,empuje,core");
  t("sin pierna: solo vale para ese día", L.planDeHoy(cat, { ...completa, sinPierna: lun }, mas(2)).sesion.ejercicios.length === 4);

  // Rotación de 4: toca pierna, se aplaza, y después salen pierna y tirón sin repetir ni perder ninguna
  let e4 = { ...est4, turno: 2, sinPierna: lun };
  t("sin pierna: se adelanta la siguiente", L.planDeHoy(cat, e4, lun).tipo === "tiron_empuje");
  t("sin pierna: lo previsto cuenta el cambio", (x => deDia(x, lun).sesion === "tiron_empuje" && deDia(x, mas(1)).sesion === "pierna" && deDia(x, mas(3)).sesion === "tiron")(Suite.carga(cat, e4, [], lun)));
  e4 = L.cerrarSesion(cat, e4, ses(lun, "tiron_empuje")).estado;
  const orden = [];
  for (const n of [1, 3, 4]) {
    if (n === 1) t("sin pierna: lo previsto tras aplazar", [1, 3, 4].map(k => deDia(Suite.carga(cat, e4, [ses(lun, "tiron_empuje")], lun), mas(k)).sesion).join() === "pierna,tiron,empuje");
    const p = L.planDeHoy(cat, e4, mas(n)); orden.push(p.tipo); e4 = L.cerrarSesion(cat, e4, ses(mas(n), p.tipo)).estado;
  }
  t("sin pierna: no se pierde ni se repite ninguna", orden.join() === "pierna,tiron,empuje", orden.join());

  const s0 = { paso: 4, objetivo: 5, calibrar: false, fallos: 0, sinMejora: 0, descarga: false, mejor: 5 };
  const sube = deficit => L.regular(cat, "tiron_v", s0, { paso: 4, series: [5, 5, 5], sensacion: "facil", modo: "normal", deficit }).cadena.objetivo;
  t("déficit: fácil suma la mitad", sube(false) - 5 === 2 * (sube(true) - 5), `${sube(false)} ${sube(true)}`);
  const estanca = deficit => L.regular(cat, "tiron_v", { ...s0, sinMejora: 1 }, { paso: 4, series: [5, 5, 5], sensacion: "duro", modo: "normal", deficit }).cadena.descarga;
  t("déficit: la descarga llega antes", estanca(true) && !estanca(false));
}

/* --- Plato con el plan semanal --- */
{
  const lun = "2026-12-14", conHitos = (dias, extra = {}) => P.prepararSemana(cat, { ...medidas(inicio(dias)), ...extra }, [], lun).estado;
  const tiene = (e, id) => e.semana.hitos.some(h => h.cadena === id);
  const ajusta = (e, sinPierna) => P.ajustarPierna(cat, { ...e, sinPierna }, [], lun);
  const uno = conHitos([0, 2]);   // A el lunes y B el miércoles: la sentadilla solo toca el lunes
  t("aplazar pierna: su hito sale de la semana si ya no cabe", tiene(uno, "pierna") && !tiene(ajusta(uno, lun), "pierna") && tiene(ajusta(uno, lun), "bisagra"));
  t("aplazar pierna: los demás hitos no cambian", (f => f(uno) === f(ajusta(uno, lun)))(e => JSON.stringify(e.semana.hitos.filter(h => h.cadena !== "pierna" && h.cadena !== "bisagra"))));
  t("aplazar pierna: si te arrepientes, vuelve", tiene(ajusta(ajusta(uno, lun), null), "pierna"));
  t("aplazar pierna: si toca otra vez esa semana, sigue", tiene(ajusta(conHitos([0, 2, 4]), lun), "pierna"));
  const corta = { ...medidas(L.elegirFigura(cat, inicio([0, 2, 4], { minutos: 30, niveles: conNivel }), "front_lever")), sinPierna: lun };
  const libres = xs => xs.filter(e => e.series === 3).length;
  t("sin pierna y con poco tiempo: no recorta de más", libres(L.planDeHoy(cat, corta, lun).sesion.ejercicios) >= libres(L.planDeHoy(cat, { ...corta, sinPierna: null }, lun).sesion.ejercicios));
  t("con déficit y 2 series previstas también progresa", L.cerrarSesion(cat, medidas(inicio([0, 2, 4])), { fecha: lun, tipo: "completa_a", deficit: true, ejercicios: [{ cadena: "empuje", paso: 0, nombre: "x", modo: "normal", series: [10, 10], previstas: 2, sensacion: "facil" }] }).estado.cadenas.empuje.objetivo === 11);
}

/* --- Entrenador: cámara --- */
{
  const todos = [...cat.cadenas, ...cat.figuras].flatMap(c => c.pasos.flatMap(p => p.variantes.map(v => ({ p, pasoId: p.id, nombre: v.nombre || p.nombre }))));
  const con = todos.filter(x => Pose.reglaDe(x));
  t("cámara: las reglas encajan con la unidad del paso", con.length > 40 && con.every(x => (x.p.unidad === "seg") === !!Pose.reglaDe(x).aguante));
  t("cámara: cada fallo tiene su consejo", con.every(x => Pose.reglaDe(x).aguante || Pose.CONSEJOS[Pose.reglaDe(x).corta]));
  t("cámara: no cuenta variantes con otro movimiento", !Pose.reglaDe({ pasoId: "supinas_asistidas", nombre: "Negativas supinas (bajar en 5 s)" }) && !Pose.reglaDe({ pasoId: "dead_hang", nombre: "Remo isométrico con toalla en la puerta" }) && !Pose.reglaDe({ pasoId: "flex_arquero", nombre: "x" }));

  // Cuerpo de lado en posición de flexión, con el codo a los grados que se pidan y la cadera desplazada
  const cuerpo = (codo, cadera = 0, vis = 1, ruido = 0) => {
    const p = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: vis })), r = (codo + ruido) * Math.PI / 180;
    const pon = (i, x, y) => { for (const k of [i, i + 1]) p[k] = { x, y, z: 0, visibility: vis }; };
    pon(11, 0.3, 0.5); pon(13, 0.3, 0.6); pon(15, 0.3 + 0.1 * Math.sin(r), 0.6 - 0.1 * Math.cos(r)); pon(23, 0.55, 0.52 + cadera); pon(25, 0.75, 0.54); pon(27, 0.9, 0.56);
    return p;
  };
  const rep = (abajo, n = 30) => [...Array(n)].map((_, i) => 170 - (170 - abajo) * Math.sin(i / n * Math.PI)).concat(170, 170, 170, 170);
  const mira = (angulos, haz = a => cuerpo(a), regla = Pose.reglaDe({ pasoId: "flexiones", nombre: "Flexiones" })) => {
    const a = Pose.crearAnalizador(regla, 1), ev = []; let ms = 0;
    for (const x of angulos) { const p = haz(x); ev.push(...a.ver(p, p, ms)); ms += 66; }
    return { ...a.resultado, ev, a, ms };
  };
  const bien = mira([...rep(80), ...rep(80), ...rep(80)]);
  t("cámara: cuenta tres repeticiones limpias", bien.buenas === 3 && !bien.cortas && !Object.keys(bien.avisos).length, JSON.stringify(bien.avisos));
  t("cámara: la numeración va seguida", bien.ev.map(e => e.n).join() === "1,2,3");
  const corta = mira([...rep(125), ...rep(80)]);
  t("cámara: una repetición corta no cuenta y dice por qué", corta.buenas === 1 && corta.cortas === 1 && corta.avisos.baja === 1);
  let semilla = 1; const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647 - 0.5;
  t("cámara: el temblor de los puntos no inventa repeticiones", (x => x.buenas === 5 && !x.cortas)(mira([1, 2, 3, 4, 5].flatMap(() => rep(80)), a => cuerpo(a, 0, 1, azar() * 16))));
  t("cámara: quieto no cuenta nada", (x => !x.buenas && !x.cortas)(mira(Array(200).fill(168), a => cuerpo(a, 0, 1, azar() * 16))));
  t("cámara: cadera hundida", mira(rep(80), a => cuerpo(a, 0.1)).avisos.hundida === 1);
  t("cámara: cadera alta", mira(rep(80), a => cuerpo(a, -0.1)).avisos.alta === 1);
  t("cámara: demasiado rápida", mira(rep(70, 10)).avisos.despacio === 1);
  const media = [...rep(80).slice(0, 25), ...rep(80).slice(5)];
  t("cámara: sin estirar los brazos cuenta, pero avisa", (x => x.buenas === 2 && x.avisos.estira === 1)(mira(media)), JSON.stringify(mira(media).avisos));
  t("cámara: si no te ve, lo dice una vez y no cuenta", (x => x.ev.map(e => e.tipo).join() === "perdido" && !x.buenas)(mira([...rep(80), ...rep(80)], a => cuerpo(a, 0, 0.1))));
  t("cámara: de pie no cuenta flexiones", !mira([...rep(80), ...rep(80)], a => cuerpo(a).map(p => ({ ...p, x: p.y, y: p.x }))).buenas);
  t("cámara: sabe cuándo has parado", bien.a.quieto(bien.ms + 9000) > 8000 && mira([170, 170]).a.quieto(60000) === 0);
  const plancha = Pose.reglaDe({ pasoId: "plancha", nombre: "Plancha" });
  t("plancha: avisa de la cadera sin parar el tiempo", (x => x.avisos.hundida >= 1 && !x.ev.some(e => e.tipo === "fuera"))(mira(Array(60).fill(90), a => cuerpo(a, 0.1), plancha)));
  t("plancha: nota que te has levantado", mira([...Array(40).fill(0), ...Array(40).fill(1)], x => (x ? cuerpo(90).map(p => ({ ...p, x: p.y, y: p.x })) : cuerpo(90)), plancha).ev.some(e => e.tipo === "fuera"));
  t("encuadre: entero", Pose.encuadre(cuerpo(170)) === "");
  t("encuadre: dice qué falta", /los pies/.test(Pose.encuadre(cuerpo(170).map((p, i) => (i === 27 || i === 28 ? { ...p, y: 1.1 } : p)))) && /No te veo\./.test(Pose.encuadre(null)));
  const cam = (label, kind = "videoinput") => ({ kind, label });
  t("cámara: elige la frontal gran angular, nunca la trasera", frontalAmplia([cam("camera2 0, facing back ultra wide"), cam("Front Camera"), cam("Front Ultra Wide Camera")])?.label === "Front Ultra Wide Camera"
    && !frontalAmplia([cam("camera2 1, facing front"), cam("Back Ultra Wide Camera"), cam("")]));
  t("resumen de la cámara", Pose.tecnicaTxt([{ buenas: 7, cortas: 1, avisos: { baja: 1, x: 9 } }]) === "7 completas y 1 corta. Baja más, sin perder la postura." && Pose.tecnicaTxt([{ buenas: 1, cortas: 0, avisos: {} }]) === "1 completa. Buena técnica." && Pose.tecnicaTxt(undefined) === "");
}

/* --- Entrenador: guion --- */
{
  const b = { ejercicios: [{ valores: [8, 8] }, { valores: [5], lado: true }, { valores: [3], saltado: true }] }, [uno, dos] = b.ejercicios, s = () => { const x = Guion.siguiente(b); return x && [x.i, x.s, x.lado].join(); };
  t("guion: empieza por la primera", s() === "0,0,0");
  Guion.apuntar(uno, 0, 8); t("guion: sigue la serie 2", s() === "0,1,0" && Guion.siguiente(b).ultima);
  Guion.apuntar(uno, 1, null); t("guion: sin número, se pregunta al final", uno.valores[1] === "" && Guion.sinNumero(b).length === 1);
  t("guion: por lados, primero uno", s() === "1,0,1" && Guion.apuntar(dos, 0, 6) === false);
  const guardado = JSON.parse(JSON.stringify(b));
  t("guion: se puede salir entre lados", (x => x.i === 1 && x.lado === 2)(Guion.siguiente(guardado)));
  t("guion: cuenta el lado más débil", s() === "1,0,2" && Guion.apuntar(dos, 0, 4) && dos.valores[0] === 4);
  t("guion: no propone lo saltado y sabe terminar", s() === null);
  Guion.apuntarCamara(uno, 0, { buenas: 8, cortas: 1, avisos: { baja: 1 } }); Guion.apuntarCamara(uno, 0, { buenas: 2, cortas: 0, avisos: { baja: 2 } });
  t("guion: la cámara suma los dos lados", uno.camara[0].buenas === 10 && uno.camara[0].avisos.baja === 3);
  const medio = { valores: [6, 6, 6], hechas: [true], lados: {} }, nada = { valores: [6, 6] };
  Guion.dejar(medio); Guion.dejar(nada);
  t("guion: dejar un ejercicio conserva lo hecho", medio.valores.join() === "6" && !medio.saltado && nada.saltado === true && Guion.siguiente({ ejercicios: [medio, nada] }) === null);
  const copia = camara => ({ app: "dominada", formato: 1, estado: E.sellarEstado(cat, L.estadoInicial(cat, { equipo: [], dias: [0] })), sesiones: [{ id: "a", fecha: "2026-12-14", ejercicios: [{ cadena: "empuje", paso: 0, pasoId: "flex_pared", series: [8], camara }] }] });
  t("copia: conserva lo que vio la cámara", E.leerCopia(cat, copia([uno.camara[0]])).sesiones[0].ejercicios[0].camara[0].buenas === 10);
  t("copia: rechaza datos raros de la cámara", (() => { try { E.leerCopia(cat, copia([{ buenas: "8" }])); return false; } catch { return true; } })());
}

/* --- Sesión corta --- */
{
  const lun = "2026-12-14", ses = (fecha, ejercicios, extra = {}) => ({ id: fecha, fecha, ejercicios, ...extra });
  const hecho = (cadena, paso, series, extra = {}) => ({ cadena, paso, pasoId: L.paso(cat, cadena, paso).id, nombre: L.paso(cat, cadena, paso).nombre, series, modo: "normal", ...extra });
  for (const n of [2, 3, 4, 5]) for (const figuraId of [null, ...cat.figuras.map(f => f.id)]) for (const alto of [0, 4, 99]) for (const calienta of [true, false]) {
    let e = L.elegirFigura(cat, medidas(inicio([...Array(n).keys()], { niveles: Object.fromEntries(cat.cadenas.map(c => [c.id, alto])) })), figuraId);
    e = medidas(e);
    for (const tipo of new Set(L.rotacion(n))) {
      const s = L.sesionDeTipo(cat, e, tipo), c = L.sesionCorta(cat, s, [], calienta);
      t(`corta ${n} ${figuraId} ${alto} ${tipo}: cabe en 15 min`, c.minutos <= L.CORTA && c.ejercicios.length >= 1, String(c.minutos));
      t(`corta ${n} ${figuraId} ${alto} ${tipo}: no pierde ni inventa ejercicios`, c.ejercicios.length + c.fuera.length === s.ejercicios.length && c.ejercicios.every(x => x.series <= 2 && s.ejercicios.some(y => y.cadena === x.cadena)));
      if (figuraId && s.ejercicios[0].cadena === figuraId) t(`corta ${n} ${figuraId} ${tipo}: la figura entra`, c.ejercicios[0].cadena === figuraId);
    }
  }
  const base = medidas(inicio([0, 2, 4], { niveles: { tiron_v: 6, empuje: 5, pierna: 5, core: 5 } })), s = L.sesionDeTipo(cat, base, "completa_a");
  const primera = L.sesionCorta(cat, s, []), dichas = primera.ejercicios.map(e => e.cadena);
  const segunda = L.sesionCorta(cat, s, [ses(lun, primera.ejercicios.map(e => ({ cadena: e.cadena, series: [5, 5] })))]);
  t("corta: la siguiente empieza por lo que quedó fuera", primera.fuera.length > 0 && segunda.ejercicios.some(e => !dichas.includes(e.cadena)));
  const cierra = (series, sensacion, corta = true) => { const e = L.ejercicio(cat, base, "empuje"); return L.cerrarSesion(cat, base, { fecha: lun, tipo: "completa_a", corta, ejercicios: [{ ...e, series, sensacion, previstas: 2 }] }); };
  const obj = base.cadenas.empuje.objetivo;
  t("corta: cumplida, progresa y avanza el turno", (r => r.estado.cadenas.empuje.objetivo === obj + 1 && r.estado.turno === base.turno + 1)(cierra([obj, obj], "plan")));
  t("corta: anuncia las series de la próxima sesión normal", (c => /3 × /.test(c))(L.cerrarSesion(cat, base, { fecha: lun, tipo: "completa_a", corta: true, ejercicios: [{ ...primera.ejercicios[0], series: [99, 99], sensacion: "plan" }] }).cambios[0].texto));
  t("corta: si no sale, no cuenta como fallo", (c => c.objetivo === obj && c.fallos === 0 && c.sinMejora === 0)(cierra([1, 1], "duro").estado.cadenas.empuje));
  t("normal: si no sale, sí cuenta", cierra([1, 1], "duro", false).estado.cadenas.empuje.fallos === 1);
  t("corta: lo que queda fuera no cambia", JSON.stringify(cierra([obj, obj], "plan").estado.cadenas.pierna) === JSON.stringify(base.cadenas.pierna));
  const malas = corta => ["2026-12-14", "2026-12-16"].map(f => ses(f, ["empuje", "core", "pierna"].map(c => hecho(c, 0, [1], { sensacion: "duro", objetivo: 8 })), corta ? { corta } : {}));
  t("corta: no cuenta para una semana mala", L.revisar(cat, base, malas(false), "2026-12-17").cambia && !L.revisar(cat, base, malas(true), "2026-12-17").cambia);

  /* --- Récords --- */
  const h = [ses("2026-12-07", [hecho("empuje", 3, [8, 7])]), ses("2026-12-14", [hecho("empuje", 3, [10, 6]), hecho("core", 0, [20])]), ses("2026-12-16", [hecho("empuje", 3, [12]), hecho("core", 0, [15])]), ses("2026-12-18", [hecho("empuje", 4, [5])])];
  const rec = M.records(cat, h);
  t("récords: tu mejor serie, con su fecha", (r => r.valor === 12 && r.fecha === "2026-12-16" && r.veces === 2)(rec.find(r => r.cadena === "empuje" && r.paso === 3)));
  t("récords: primero el paso más avanzado", rec.find(r => r.cadena === "empuje").paso === 4);
  t("récords: la primera vez no es récord", M.batidos(cat, h, h[0]).length === 0 && M.batidos(cat, h, h[3]).length === 0);
  t("récords: dice cuánto tenías", (b => b.length === 1 && b[0].antes === 8 && b[0].valor === 10)(M.batidos(cat, h, h[1])));
  t("récords: igualar o bajar no es récord", !M.batidos(cat, h, h[2]).some(b => b.cadena === "core"));
  t("récords: el orden de las sesiones da igual", JSON.stringify(M.records(cat, [...h].reverse())) === JSON.stringify(rec));
  t("récords: sin sesiones o saltadas, nada", M.records(cat, []).length === 0 && M.records(cat, [ses(lun, [hecho("empuje", 0, [])])]).length === 0);
  t("récords: cuenta lo superado en una prueba", M.records(cat, [ses(lun, [hecho("empuje", 4, [3], { pruebas: [{ paso: 3, pasoId: "flexiones", nombre: "Flexiones", valor: 18 }] })])]).some(r => r.paso === 3 && r.valor === 18));

  /* --- Resumen semanal --- */
  const w = M.semana(cat, h, lun);
  t("semana: sesiones y series", w.sesiones.length === 3 && w.series === 6 && w.antes === 2);
  t("semana: un récord por ejercicio, desde como empezaste", w.records.length === 1 && w.records[0].antes === 8 && w.records[0].valor === 12);
  t("semana: pasos nuevos", w.estrenos.length === 1 && w.estrenos[0].paso === 4 && M.semana(cat, h, "2026-12-07").estrenos.length === 0);
  t("semanas: empiezan en la primera", (x => x.length === 3 && x[0].series === 2 && x[2].series === 0)(M.ultimasSemanas(h, "2026-12-21")) && M.ultimasSemanas([], lun).length === 1);
  const uno = P.prepararSemana(cat, base, [], lun).estado, dos = P.prepararSemana(cat, uno, h, "2026-12-21").estado;
  t("semana: guarda cómo quedó la anterior", dos.semanaPasada?.lunes === lun && dos.semanaPasada.previstas === 3 && dos.semanaPasada.hitos === uno.semana.hitos.length);
  t("semana: rehacer los hitos no pierde el cierre", P.prepararSemana(cat, P.rehacer(uno), [], lun).cambia && P.prepararSemana(cat, P.rehacer(uno), h, "2026-12-21").estado.semanaPasada?.previstas === 3);
  t("semana: el cierre se conserva al guardar", E.abrirEstado(cat, JSON.parse(JSON.stringify(E.sellarEstado(cat, dos)))).semanaPasada?.previstas === 3 && !E.abrirEstado(cat, { ...E.sellarEstado(cat, dos), semanaPasada: { lunes: "x" } }).semanaPasada);
}

/* --- Peso corporal --- */
{
  t("peso: coma, punto y límites", Peso.leerKg("72,5") === 72.5 && Peso.leerKg(" 72.46 ") === 72.5 && ["", "abc", "7", "500", "-70", "1e2", "72,5,1"].every(x => Peso.leerKg(x) === null) && Peso.kgTxt(72) === "72 kg" && Peso.kgTxt(72.5) === "72,5 kg");
  let ps = Peso.apuntar(undefined, "2026-12-10", 72); ps = Peso.apuntar(ps, "2026-12-01", 73); ps = Peso.apuntar(ps, "2026-12-10", 71);
  t("peso: uno por día y en orden", ps.map(p => p.fecha + p.kg).join() === "2026-12-0173,2026-12-1071" && Peso.quitar(ps, "2026-12-01").length === 1);
  const serie = (a, b) => [0, 3, 14, 25, 28].map(n => ({ fecha: L.sumarDias("2026-11-01", n), kg: a + (b - a) * (n < 7 ? 0 : n < 20 ? 0.5 : 1) }));
  const ses = (n, reps) => ({ id: "s" + n, fecha: L.sumarDias("2026-11-01", n), ejercicios: [{ cadena: "empuje", paso: 3, pasoId: "flexiones", nombre: "Flexiones", series: [reps], modo: "normal" }] });
  const lee = (a, b, sube) => Peso.lectura(cat, [ses(1, 8), ses(20, sube ? 12 : 8)], serie(a, b));
  t("peso: poco tiempo, no dice nada", Peso.lectura(cat, [], []) === null && Peso.lectura(cat, [], serie(70, 72).slice(0, 2)) === null);
  t("peso: más peso y avanza", (r => r.cambio === 2 && r.avanzan === 1 && /aun así/.test(r.texto) && !r.aviso)(lee(70, 72, true)));
  t("peso: más peso sin avanzar no riñe", /también es progresar/.test(lee(70, 72, false).texto));
  t("peso: estable", /lo mismo/.test(lee(70, 70.3, true).texto) && /estable/.test(lee(70, 69.7, false).texto));
  t("peso: solo avisa si baja muy rápido", !lee(80, 78, true).aviso && /rápido/.test(lee(80, 75, true).aviso));
  const base = E.sellarEstado(cat, L.estadoInicial(cat, { equipo: [], dias: [0] })), copia = pesos => ({ app: "dominada", formato: 1, estado: { ...base, pesos }, sesiones: [] });
  const falla = pesos => { try { E.leerCopia(cat, copia(pesos)); return false; } catch (e) { return /peso/.test(e.message); } };
  t("peso: va en la copia", E.leerCopia(cat, copia(ps)).estado.pesos.length === 2 && !E.leerCopia(cat, { ...copia(), estado: base }).estado.pesos);
  t("peso: rechaza copias dañadas", [[{ fecha: "x", kg: 70 }], [{ fecha: "2026-12-01", kg: "70" }], [{ fecha: "2026-12-01", kg: 5 }], [...ps].reverse(), {}].every(falla));
  t("peso: no se envía a Plato", !JSON.stringify(Suite.carga(cat, { ...L.estadoInicial(cat, { equipo: [], dias: [0] }), pesos: ps }, [], "2026-12-14")).match(/kg|peso/));
}

/* --- Lo que promete la página de privacidad --- */
{
  const lee = f => readFileSync(join(raiz, f), "utf8"), js = readdirSync(join(raiz, "js")).map(f => [f, lee("js/" + f)]);
  t("privacidad: la app solo se conecta a su sitio", /connect-src 'self'"/.test(lee("index.html")));
  t("privacidad: nada graba, envía ni llama fuera", js.every(([, s]) => !/https?:\/\/(?!www\.w3\.org)|sendBeacon|XMLHttpRequest|WebSocket|MediaRecorder|toDataURL|toBlob/.test(s)), js.filter(([, s]) => /https?:/.test(s)).map(x => x[0]).join());
  t("privacidad: a la tele no va la cámara ni el peso", !/video|lienzo|peso|foto/i.test(/function aTele\(\)[\s\S]*?\n}/.exec(lee("js/entrenador.js"))[0]) && /connect-src 'self'"/.test(lee("tele.html")));
  t("privacidad: la cámara va sin micrófono", js.every(([, s]) => (s.match(/getUserMedia\(\{[^}]*/g) || []).every(x => x.includes("audio: false"))));
}

/* --- Página de presentación --- */
{
  const h = readFileSync(join(raiz, "landing/index.html"), "utf8"), ids = [...h.matchAll(/data-dibujo="(\w+)"/g)].map(x => x[1]);
  const pasos = [...cat.cadenas, ...cat.figuras].flatMap(c => c.pasos);
  t("presentación: todas las figuras tienen dibujo", ids.length >= 8 && ids.every(id => pasos.some(p => p.id === id) && Dibujo.dibujoDe({ pasoId: id })), ids.join());
  t("presentación: las cifras son las de verdad", h.includes(`${pasos.length} ejercicios`) && h.includes(`En ${pasos.filter(p => Pose.reglaDe({ pasoId: p.id, nombre: p.nombre })).length} ejercicios cuenta`) && cat.figuras.length === 8);
  t("letras: están guardadas y van sin conexión", (fs => fs.length === 2 && fs.every(f => readFileSync(join(raiz, f)).subarray(0, 4).toString() === "wOF2" && readFileSync(join(raiz, "sw.js"), "utf8").includes(`"${f}"`)))([...readFileSync(join(raiz, "css/letras.css"), "utf8").matchAll(/url\("\.\.\/(.+?)"\)/g)].map(x => x[1])));
  t("presentación: no carga nada de fuera", !/(src|href)="https?:/.test(h) && !/https?:/.test(readFileSync(join(raiz, "landing/landing.css"), "utf8") + readFileSync(join(raiz, "css/letras.css"), "utf8")));
}

/* --- Figuras animadas --- */
for (const c of [...cat.cadenas, ...cat.figuras]) for (const p of c.pasos) for (const v of p.variantes) {
  const nombre = v.nombre || p.nombre, d = Dibujo.dibujoDe({ pasoId: p.id, nombre });
  t(`dibujo: ${nombre}`, d ? Dibujo.DIBUJOS.includes(d) : /rusos|arrastre/i.test(nombre), String(d));
}
for (const d of Dibujo.DIBUJOS) {
  const svg = Dibujo.dibujoHTML(d), ys = [...svg.matchAll(/points="([^"]+)"/g)].flatMap(m => m[1].split(" ").map(x => Number(x.split(",")[1])));
  t(`dibujo ${d}: números válidos y dentro del cuadro`, !/NaN|undefined/.test(svg) && ys.every(y => y >= -14 && y <= 128), String(Math.max(...ys)));
  const enMarcha = [...svg.matchAll(/values="([^"]+)" keyTimes="([^"]+)"/g)];
  t(`dibujo ${d}: tiempos bien repartidos`, enMarcha.every(m => m[1].split(";").length === m[2].split(";").length && m[2].startsWith("0;") && m[2].endsWith(";1")));
}

/* --- Clips de ejemplo --- */
{
  const sw = readFileSync(join(raiz, "sw.js"), "utf8"), lic = readFileSync(join(raiz, "LICENCIAS.txt"), "utf8"), hay = readdirSync(join(raiz, "videos")), usados = new Set(Object.values(VIDEOS));
  const nombres = new Set([...[...cat.cadenas, ...cat.figuras].flatMap(c => c.pasos).flatMap(p => p.variantes.map(v => v.nombre || p.nombre)), ...cat.movilidad.movimientos.map(m => m.nombre)]);
  for (const [nombre, v] of Object.entries(VIDEOS)) {
    t(`clip: «${nombre}» es un ejercicio que existe`, nombres.has(nombre));
    t(`clip ${v}: está, es mp4 y pesa poco`, hay.includes(v + ".mp4") && (b => b.subarray(4, 8).toString() === "ftyp" && b.length < 400000)(readFileSync(join(raiz, `videos/${v}.mp4`))));
    t(`clip ${v}: en sw.js y con su licencia`, sw.includes(`"videos/${v}.mp4"`) && lic.includes(`videos/${v}.mp4 `));
  }
  t("clips: ninguno sobra", hay.every(f => usados.has(f.replace(".mp4", ""))) && (sw.match(/"videos\//g) || []).length === usados.size, hay.join());
  t("clips: una variante no sale con el vídeo de otra", videoDe("Muscle-up en anillas") !== videoDe("Muscle-up") && videoDe("Muscle-up con banda") === null && videoDe("toString") === null && videoDe(undefined) === null);
  t("clips: una versión nueva no los borra", /k !== CLIPS/.test(sw));
}

/* --- PWA: todo lo de la app está en el service worker --- */
const sw = readFileSync(join(raiz, "sw.js"), "utf8");
const archivos = ["index.html", "tele.html", "LICENCIAS.txt", "manifest.webmanifest", ...readdirSync(join(raiz, "data")).map(f => "data/" + f),
  ...readdirSync(join(raiz, "js")).map(f => "js/" + f), ...readdirSync(join(raiz, "css")).map(f => "css/" + f)];
for (const f of archivos) t(`sw.js guarda ${f}`, sw.includes(`"${f}"`));

t("la página solo se conecta a su propio sitio", readFileSync(join(raiz, "index.html"), "utf8").includes(`content="connect-src 'self'"`));
t("los archivos de la cámara están", ["LICENSE", "pose_landmarker_lite.task", "vision_bundle.mjs", "vision_wasm_internal.js", "vision_wasm_internal.wasm"].every(f => readdirSync(join(raiz, "vendor/pose")).includes(f)));

const vSw = sw.match(/VERSION = "dominada-v(\d+)"/)?.[1];
const vApp = readFileSync(join(raiz, "js/comun.js"), "utf8").match(/VERSION_APP = (\d+)/)?.[1];
t("misma versión en sw.js y comun.js", vSw && vSw === vApp, `${vSw} / ${vApp}`);

console.log(`\n✓ ${ok} comprobaciones · ✗ ${ko} fallos`);
process.exit(ko ? 1 : 0);
