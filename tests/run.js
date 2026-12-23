// Pruebas de Dominada: node tests/run.js  (Node 18+, sin instalar nada)
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as L from "../js/logica.js";
import * as E from "../js/estado.js";
import * as P from "../js/plazos.js";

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
t("las seis figuras", cat.figuras.map(f => f.id).join() === "muscle_up,front_lever,back_lever,planche,bandera,handstand");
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

/* --- PWA: todo lo de la app está en el service worker --- */
const sw = readFileSync(join(raiz, "sw.js"), "utf8");
const archivos = ["index.html", "manifest.webmanifest", ...readdirSync(join(raiz, "data")).map(f => "data/" + f),
  ...readdirSync(join(raiz, "js")).map(f => "js/" + f), ...readdirSync(join(raiz, "css")).map(f => "css/" + f)];
for (const f of archivos) t(`sw.js guarda ${f}`, sw.includes(`"${f}"`));

const vSw = sw.match(/VERSION = "dominada-v(\d+)"/)?.[1];
const vApp = readFileSync(join(raiz, "js/comun.js"), "utf8").match(/VERSION_APP = (\d+)/)?.[1];
t("misma versión en sw.js y comun.js", vSw && vSw === vApp, `${vSw} / ${vApp}`);

console.log(`\n✓ ${ok} comprobaciones · ✗ ${ko} fallos`);
process.exit(ko ? 1 : 0);
