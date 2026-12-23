/* Dominada · récords y resumen de cada semana. Todo sale de las sesiones guardadas. Sin DOM ni almacenamiento, como logica.js. */
import * as L from "./logica.js";

const nums = xs => (xs || []).map(Number).filter(x => Number.isFinite(x) && x > 0);
const enOrden = sesiones => [...sesiones].sort((a, b) => (a.fecha === b.fecha ? (a.id < b.id ? -1 : 1) : a.fecha < b.fecha ? -1 : 1));

/** Lo mejor de cada ejercicio en una sesión. Dos variantes de un paso (barra o anillas) son ejercicios distintos. */
function mejores(cat, sesion) {
  const res = new Map();
  const mira = (cadena, pasoId, nombre, valor) => {
    const i = L.cadena(cat, cadena)?.pasos.findIndex(p => p.id === pasoId) ?? -1;
    if (i < 0 || !nombre || !(valor > 0)) return;
    const clave = `${cadena}:${pasoId}:${nombre}`, p = L.paso(cat, cadena, i);
    if (valor > (res.get(clave)?.valor ?? 0)) res.set(clave, { clave, cadena, paso: i, nombre, unidad: p.unidad, lado: !!p.lado, valor });
  };
  for (const e of sesion.ejercicios) {
    const pasoId = e.pasoId ?? L.paso(cat, e.cadena, e.paso).id;
    mira(e.cadena, pasoId, e.nombre, Math.max(0, ...nums(e.series)));
    for (const p of e.pruebas || []) mira(e.cadena, p.pasoId, p.nombre, Number(p.valor));   // lo que superó antes de probar el siguiente
  }
  return [...res.values()];
}

/**
 * Tu mejor serie en cada ejercicio, del paso más avanzado al más básico de cada cadena:
 * [{ cadena, paso, nombre, unidad, lado, valor, fecha, veces }]. `veces`: cuántas sesiones lo has mejorado.
 */
export function records(cat, sesiones) {
  const r = new Map();
  for (const s of enOrden(sesiones)) for (const m of mejores(cat, s)) {
    const antes = r.get(m.clave);
    if (!antes || m.valor > antes.valor) r.set(m.clave, { ...m, fecha: s.fecha, veces: antes ? antes.veces + 1 : 0 });
  }
  return [...r.values()].sort((a, b) => b.paso - a.paso || (a.fecha < b.fecha ? 1 : -1));
}

/** Récords batidos en una sesión: [{ ...marca, antes }]. La primera vez que haces un ejercicio no es récord: es el punto de partida. */
export function batidos(cat, sesiones, sesion) {
  const orden = enOrden(sesiones), k = orden.findIndex(s => s.id === sesion.id);
  const previos = new Map(records(cat, k < 0 ? orden : orden.slice(0, k)).map(m => [m.clave, m.valor]));
  return mejores(cat, sesion).filter(m => previos.has(m.clave) && m.valor > previos.get(m.clave)).map(m => ({ ...m, antes: previos.get(m.clave) }));
}

const seriesDe = sesiones => sesiones.flatMap(s => s.ejercicios).reduce((n, e) => n + nums(e.series).length, 0);
const deSemana = (sesiones, lunes) => sesiones.filter(s => s.fecha >= lunes && s.fecha <= L.sumarDias(lunes, 6));

/**
 * Una semana: { sesiones, series, antes (series de la anterior), records, estrenos, logros }.
 *  - records: el mejor de cada ejercicio, con `antes` = tu marca al empezar la semana.
 *  - estrenos: pasos a los que has llegado por primera vez en una cadena que ya entrenabas.
 */
export function semana(cat, sesiones, lunes) {
  const suyas = enOrden(deSemana(sesiones, lunes)), previas = sesiones.filter(s => s.fecha < lunes);
  const marcas = new Map(), tope = {}, estrenos = new Map();
  for (const s of suyas) for (const b of batidos(cat, sesiones, s)) marcas.set(b.clave, { ...b, antes: marcas.get(b.clave)?.antes ?? b.antes });
  const hechos = ss => ss.flatMap(s => s.ejercicios).filter(e => nums(e.series).length);
  for (const e of hechos(previas)) tope[e.cadena] = Math.max(tope[e.cadena] ?? 0, e.paso);
  for (const e of hechos(suyas)) if (tope[e.cadena] !== undefined && e.paso > tope[e.cadena]) { tope[e.cadena] = e.paso; estrenos.set(e.cadena, { cadena: e.cadena, paso: e.paso, nombre: e.nombre }); }
  return { sesiones: suyas, series: seriesDe(suyas), antes: seriesDe(deSemana(sesiones, L.sumarDias(lunes, -7))), records: [...marcas.values()], estrenos: [...estrenos.values()],
           logros: suyas.flatMap(s => s.cambios || []).filter(c => c.tipo === "logro").map(c => c.nombre) };
}

/** Series de las últimas n semanas, de la más antigua a la actual: [{ lunes, sesiones, series }]. Empieza en tu primera semana. */
export function ultimasSemanas(sesiones, lunes, n = 8) {
  const primera = sesiones.reduce((m, s) => (s.fecha < m ? s.fecha : m), lunes);
  return Array.from({ length: n }, (_, k) => L.sumarDias(lunes, -7 * (n - 1 - k))).filter(l => L.sumarDias(l, 6) >= primera)
    .map(l => { const s = deSemana(sesiones, l); return { lunes: l, sesiones: s.length, series: seriesDe(s) }; });
}
