/* Dominada · el plan a medio plazo: músculos y series por semana, plazos estimados, etapas de una figura e hitos semanales.
   Sin DOM ni almacenamiento, como logica.js.

   Los plazos salen de `semanas` [rápido, lento] de cada paso del catálogo. Son una estimación prudente para quien entrena
   3 días, no una promesa: por eso siempre se dan como horquilla y se vuelven a calcular desde tu nivel real. */
import * as L from "./logica.js";

/* ---------- Músculos ---------- */
/** Qué músculos trabaja un ejercicio. Algunas variantes sin equipo son otro ejercicio y llevan los suyos. */
export function musculosDe(cat, { cadena, paso, nombre }) {
  const p = L.paso(cat, cadena, paso), v = p.variantes.find(x => x.musculos && x.nombre === nombre) || p;
  return { principales: v.musculos, ayudan: v.ayudan };
}
/** Suma series a cada músculo: entera si es principal, media si solo ayuda. */
function sumar(cat, total, e, series) {
  const m = musculosDe(cat, e);
  for (const id of m.principales) total[id] = (total[id] || 0) + series;
  for (const id of m.ayudan) total[id] = (total[id] || 0) + series / 2;
  return total;
}
const conSeries = e => (e.series || []).filter(x => Number(x) > 0).length;

/** Series hechas por músculo en los últimos 7 días, contando hoy. */
export function seriesSemana(cat, sesiones, fecha) {
  const desde = L.sumarDias(fecha, -6), total = {};
  for (const s of sesiones) if (s.fecha >= desde && s.fecha <= fecha) for (const e of s.ejercicios) sumar(cat, total, e, conSeries(e));
  return total;
}
/** Series por músculo que da tu plan en una semana normal, de media. */
export function seriesPrevistas(cat, estado) {
  const rot = L.rotacion(estado.config.dias.length), veces = estado.config.dias.length / rot.length, total = {};
  const medido = { ...estado, cadenas: Object.fromEntries(Object.entries(estado.cadenas).map(([id, s]) => [id, { ...s, calibrar: false, descarga: false }])) };
  for (const t of rot) for (const e of L.sesionDeTipo(cat, medido, t).ejercicios) sumar(cat, total, e, e.series * veces);
  return total;
}
/** Tramos, para no aparentar más precisión de la que hay: 0 nada, 1 menos de 4, 2 menos de 9, 3 el resto. */
export const tramo = n => (!n ? 0 : n < 4 ? 1 : n < 9 ? 2 : 3);

/* ---------- Plazos ---------- */
const sumaH = (a, b) => [a[0] + b[0], a[1] + b[1]];
const maxH = (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1])];

/** Cuánto se alargan (o acortan) los plazos según las veces por semana que toca una cadena. 1 = entrenar 3 días. */
export function factorDias(cat, estado, id) {
  const n = estado.config.dias.length, rot = L.rotacion(n), f = L.figura(cat, id);
  const veces = (n * rot.filter(t => (f ? f.tipos.includes(t) : L.TIPOS[t].cadenas.includes(id))).length) / rot.length;
  return Math.min(2.5, Math.max(0.7, (f ? 3 : 1.5) / veces));
}
/** Semanas que quedan en un paso; si ya estás en él, se descuenta lo que llevas del rango. */
function semanasPaso(cat, estado, id, i) {
  const p = L.paso(cat, id, i), s = estado.cadenas[id], k = factorDias(cat, estado, id);
  const llevas = s?.paso === i && !s.calibrar ? Math.max(0, Math.min(1, (s.objetivo - p.rango[0]) / (p.rango[1] - p.rango[0]))) : 0;
  return p.semanas.map(x => x * k * (1 - llevas));
}
/** Semanas hasta llegar a un paso de una cadena: [rápido, lento]. */
export function semanasHasta(cat, estado, id, i) {
  let t = [0, 0];
  for (let k = estado.cadenas[id].paso; k < i; k++) t = sumaH(t, semanasPaso(cat, estado, id, k));
  return t;
}

/**
 * Camino hasta una figura: cada etapa empieza cuando terminas la anterior y ya tienes la base que pide.
 * Las cadenas avanzan a la vez, así que manda la más lenta (`freno`).
 * { semanas: [rápido, lento], etapas: [{ paso, nombre, desde, hasta, base: [{ cadena, nombre, pasoNombre, semanas }], freno }], sinEquipo }
 */
export function prevision(cat, estado, figuraId) {
  const f = L.figura(cat, figuraId), eq = estado.config.equipo;
  const etapas = [];
  let t = [0, 0];
  for (let i = estado.cadenas[figuraId]?.paso ?? 0; i < f.pasos.length; i++) {
    const p = f.pasos[i];
    const base = L.pideFalta(cat, estado.cadenas, p).map(x => ({ ...x, semanas: semanasHasta(cat, estado, x.cadena, x.paso) }));
    const lenta = base.reduce((m, x) => (x.semanas[1] > (m?.semanas[1] ?? t[1]) ? x : m), null);
    const desde = base.reduce((m, x) => maxH(m, x.semanas), t);
    t = sumaH(desde, semanasPaso(cat, estado, figuraId, i));
    etapas.push({ paso: i, nombre: L.variante(p, eq).nombre, desde, hasta: t, base, freno: lenta?.nombre || null });
  }
  return { semanas: t, etapas, sinEquipo: L.variante(f.pasos.at(-1), eq).sustituto };
}

/** Metas de quien no busca una figura: un ejercicio reconocible por cadena. */
const METAS = { empuje: "flexiones", tiron_v: "supinas", tiron_h: "australiano", fondos: "fondos", pierna: "pistol", bisagra: "nordico_negativo", core: "lsit" };
export function metas(cat, estado) {
  return Object.entries(METAS).map(([id, pasoId]) => {
    const c = L.cadena(cat, id);
    let i = c.pasos.findIndex(p => p.id === pasoId);
    if (estado.cadenas[id].paso >= i) i = Math.min(c.pasos.length - 1, estado.cadenas[id].paso + 1);   // ya la tienes: la siguiente
    return { cadena: id, cadenaNombre: c.nombre, paso: i, nombre: L.variante(c.pasos[i], estado.config.equipo).nombre,
             tope: estado.cadenas[id].paso >= i, semanas: semanasHasta(cat, estado, id, i) };
  }).sort((a, b) => a.semanas[1] - b.semanas[1]);
}

/** Los músculos que más pide lo que queda de la figura, y con qué los trabajas ahora: [{ id, series, ejercicios: [nombres] }] */
export function refuerzo(cat, estado, figuraId) {
  const f = L.figura(cat, figuraId), peso = {}, previstas = seriesPrevistas(cat, estado);
  for (const p of f.pasos.slice(estado.cadenas[figuraId]?.paso ?? 0)) {
    for (const m of p.musculos) peso[m] = (peso[m] || 0) + 2;
    for (const m of p.ayudan) peso[m] = (peso[m] || 0) + 1;
  }
  const usados = [...new Set(L.rotacion(estado.config.dias.length).flatMap(t => L.TIPOS[t].cadenas))];
  const ahora = usados.map(id => L.ejercicio(cat, estado, id)).map(e => ({ nombre: e.nombre, ...musculosDe(cat, e) }));
  return Object.keys(peso).sort((a, b) => peso[b] - peso[a]).slice(0, 5).map(id => {
    const directos = ahora.filter(e => e.principales.includes(id)), con = directos.length ? directos : ahora.filter(e => e.ayudan.includes(id));
    return { id, series: previstas[id] || 0, ejercicios: con.map(e => e.nombre) };
  });
}

/* ---------- Hitos semanales ---------- */
export const lunesDe = fecha => L.sumarDias(fecha, -L.diaSemana(fecha));

/** Hace como si entrenaras esos días cumpliendo todo «en plan». Devuelve el estado final y lo que tocaría cada día. */
function simular(cat, estado, fechas) {
  const sesiones = [];
  for (const fecha of fechas) {
    const { sesion } = L.planDeHoy(cat, estado, fecha);
    sesiones.push(sesion);
    const ejercicios = sesion.ejercicios.map(e => ({ ...e, sensacion: "plan",
      series: e.modo === "prueba" ? [Math.floor((e.rango[0] + e.rango[1]) / 2)] : Array(e.series).fill(e.objetivo) }));
    estado = L.cerrarSesion(cat, estado, { fecha, ejercicios }).estado;
  }
  return { estado, sesiones };
}
/** Un hito por cadena: lo último que se le pide en la semana, o medir su nivel si aún no se sabe. */
function hitosDe(sesiones) {
  const h = new Map();
  for (const e of sesiones.flatMap(s => s.ejercicios)) {
    if (h.get(e.cadena)?.tipo === "prueba") continue;
    h.set(e.cadena, { cadena: e.cadena, pasoId: e.pasoId, tipo: e.modo === "normal" ? "objetivo" : e.modo, objetivo: e.objetivo, series: e.series });
  }
  return [...h.values()];
}
const diasEntre = (estado, desde, hasta) => {
  const r = [];
  for (let f = desde; f <= hasta; f = L.sumarDias(f, 1)) if (estado.config.dias.includes(L.diaSemana(f))) r.push(f);
  return r;
};
const enSemana = (sesiones, lunes) => sesiones.filter(s => s.fecha >= lunes && s.fecha <= L.sumarDias(lunes, 6));
const pendientes = (estado, sesiones, fecha) =>
  diasEntre(estado, sesiones.some(s => s.fecha === fecha) ? L.sumarDias(fecha, 1) : fecha, L.sumarDias(lunesDe(fecha), 6));

/** Para rehacer los hitos sin perder el cierre de la semana: `prepararSemana` ve que la clave no cuadra. */
export const rehacer = estado => (estado.semana ? { ...estado, semana: { ...estado.semana, clave: "" } } : estado);

/**
 * Fija los hitos de la semana la primera vez que se abre la app en ella, o si cambian los días, el tiempo, el equipo o la figura.
 * Lo que no se cumple no se arrastra: la semana siguiente sale de tu nivel de ese momento.
 */
export function prepararSemana(cat, estado, sesiones, fecha) {
  const lunes = lunesDe(fecha), { dias, minutos, equipo } = estado.config;
  const clave = JSON.stringify([dias, minutos ?? null, equipo, estado.figura ?? null]);
  if (estado.semana?.lunes === lunes && estado.semana.clave === clave) return { estado, cambia: false };
  const quedan = pendientes(estado, sesiones, fecha);
  const semana = { lunes, desde: fecha, clave, previstas: enSemana(sesiones, lunes).length + quedan.length,
                   hitos: hitosDe(simular(cat, estado, quedan).sesiones) };
  // Al empezar otra semana se guarda cómo quedó la anterior, para el resumen
  let semanaPasada = estado.semanaPasada;
  if (estado.semana && estado.semana.lunes < lunes && estado.planDesde) {
    const v = verSemana(cat, estado, sesiones);
    semanaPasada = { lunes: estado.semana.lunes, previstas: v.previstas, hitos: v.hitos.length, cumplidos: v.hitos.filter(h => h.cumplido).length };
  }
  return { estado: { ...estado, semana, planDesde: estado.planDesde || lunes, ...(semanaPasada && { semanaPasada }) }, cambia: true };
}

/**
 * Al aplazar la pierna (o recuperarla), rehace solo sus hitos: los que ya no caben en la semana se quitan y el resto sigue igual.
 * Así no queda como pendiente algo que has dejado a propósito.
 */
export function ajustarPierna(cat, estado, sesiones, fecha) {
  if (!estado.semana) return estado;
  const hechos = new Set(verSemana(cat, estado, sesiones).hitos.filter(h => h.cumplido).map(h => h.cadena));
  const nuevos = hitosDe(simular(cat, estado, pendientes(estado, sesiones, fecha)).sesiones).filter(h => L.PIERNA.includes(h.cadena) && !hechos.has(h.cadena));
  const hitos = [...estado.semana.hitos.filter(h => !L.PIERNA.includes(h.cadena) || hechos.has(h.cadena)), ...nuevos];
  return { ...estado, semana: { ...estado.semana, hitos } };
}

/** La semana para enseñarla: { numero, previstas, hechas, hitos: [{ ...hito, cadenaNombre, nombre, unidad, cumplido }] } */
export function verSemana(cat, estado, sesiones) {
  const { semana } = estado, hechas = enSemana(sesiones, semana.lunes);
  const ejercicios = hechas.filter(s => s.fecha >= semana.desde).flatMap(s => s.ejercicios);
  return {
    numero: Math.round((L.deISO(semana.lunes) - L.deISO(estado.planDesde)) / (7 * 864e5)) + 1, previstas: semana.previstas, hechas: hechas.length,
    hitos: semana.hitos.map(h => {
      const c = L.cadena(cat, h.cadena), i = c.pasos.findIndex(p => p.id === h.pasoId);
      const suyos = ejercicios.filter(e => e.cadena === h.cadena && conSeries(e));
      const cumplido = h.tipo === "objetivo"
        ? suyos.some(e => e.paso > i || (e.paso === i && e.series.filter(x => Number(x) >= h.objetivo).length >= Math.min(h.series, e.previstas || h.series)))
        : suyos.length > 0;
      return { ...h, cadenaNombre: c.nombre, nombre: L.variante(c.pasos[i], estado.config.equipo).nombre, unidad: c.pasos[i].unidad, cumplido };
    })
  };
}

/** Las próximas semanas si cumples lo previsto: [{ lunes, hitos: [{ cadena, nombre, unidad, objetivo, series, tipo, nuevo }] }]. `nuevo`: cambia de ejercicio. */
export function proximasSemanas(cat, estado, sesiones, fecha, n = 4) {
  let e = simular(cat, estado, pendientes(estado, sesiones, fecha)).estado, lunes = L.sumarDias(lunesDe(fecha), 7);
  const antes = Object.fromEntries(Object.entries(estado.cadenas).map(([id, s]) => [id, s.paso])), semanas = [];
  for (let k = 0; k < n; k++, lunes = L.sumarDias(lunes, 7)) {
    const r = simular(cat, e, diasEntre(e, lunes, L.sumarDias(lunes, 6)));
    semanas.push({ lunes, hitos: hitosDe(r.sesiones).map(h => {
      const c = L.cadena(cat, h.cadena), i = c.pasos.findIndex(p => p.id === h.pasoId), nuevo = i > antes[h.cadena];
      antes[h.cadena] = Math.max(antes[h.cadena], i);
      return { ...h, nombre: L.variante(c.pasos[i], e.config.equipo).nombre, unidad: c.pasos[i].unidad, nuevo };
    }) });
    e = r.estado;
  }
  return semanas;
}

/** Minutos de una sesión normal, de media entre las de tu rotación. */
export function minutosSesion(cat, estado) {
  const medido = { ...estado, cadenas: Object.fromEntries(Object.entries(estado.cadenas).map(([id, s]) => [id, { ...s, calibrar: false, descarga: false }])) };
  const m = L.rotacion(estado.config.dias.length).map(t => L.minutosDe(L.sesionDeTipo(cat, medido, t).ejercicios));
  return Math.round(m.reduce((a, b) => a + b, 0) / m.length / 5) * 5;
}
