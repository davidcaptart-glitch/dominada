// Pruebas de Dominada: node tests/run.js  (Node 18+, sin instalar nada)
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as L from "../js/logica.js";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const leer = f => JSON.parse(readFileSync(join(raiz, "data", f), "utf8"));
const cat = { ...leer("catalogo.json"), figuras: leer("figuras.json").figuras };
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
t("3 días: tirón/empuje/pierna", L.rotacion(3).join() === "tiron,empuje,pierna");
const est = L.estadoInicial(cat, { equipo: ["barra"], dias: [0, 2, 4], niveles: { tiron_v: 4 } });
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
f1 = una({ ...f1.estado, cadenas: { ...base.cadenas, front_lever: f1.estado.cadenas.front_lever } }, { paso: 0, series: [12, 12, 12] });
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

/* --- Contrato --- */
const carga = L.cargaDelDia(hecho);
t("carga: formato", carga.origen === "dominada" && carga.fecha === lunes && carga.seriesEfectivas === 3 && carga.intensidad === "dura");

/* --- PWA: todo lo de la app está en el service worker --- */
const sw = readFileSync(join(raiz, "sw.js"), "utf8");
const archivos = ["index.html", "manifest.webmanifest", ...readdirSync(join(raiz, "data")).map(f => "data/" + f),
  ...readdirSync(join(raiz, "js")).map(f => "js/" + f), ...readdirSync(join(raiz, "css")).map(f => "css/" + f)];
for (const f of archivos) t(`sw.js guarda ${f}`, sw.includes(`"${f}"`));

const vSw = sw.match(/VERSION = "dominada-v(\d+)"/)?.[1];
const vApp = readFileSync(join(raiz, "js/app.js"), "utf8").match(/VERSION_APP = (\d+)/)?.[1];
t("misma versión en sw.js y app.js", vSw && vSw === vApp, `${vSw} / ${vApp}`);

console.log(`\n✓ ${ok} comprobaciones · ✗ ${ko} fallos`);
process.exit(ko ? 1 : 0);
