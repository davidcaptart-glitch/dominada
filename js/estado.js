/* Dominada · forma de los datos guardados: poner al día los de versiones anteriores y comprobar las copias.
   Sin DOM ni almacenamiento, como logica.js.

   En memoria, `paso` es la posición en la cadena. Guardado lleva además `pasoId`, y al abrir manda `pasoId`:
   así se pueden añadir pasos al catálogo sin mover a nadie de ejercicio. */
import * as L from "./logica.js";
import { MIN, MAX } from "./peso.js";

export const VERSION_ESTADO = 2;   // 1: solo posición · 2: con pasoId
export const FORMATO_COPIA = 1;

/** Orden de los pasos cuando solo se guardaba la posición. NO CAMBIAR aunque cambie el catálogo. */
export const PASOS_V1 = {
  tiron_v: "dead_hang active_hang escapulares supinas_asistidas supinas neutras pronas pecho_barra lsit_pull archer typewriter una_mano_asistida una_mano".split(" "),
  tiron_h: "remo_inclinado australiano_rodillas australiano australiano_elevado remo_arquero remo_una_mano_asistido remo_una_mano".split(" "),
  empuje: "flex_pared flex_inclinadas flex_rodillas flexiones flex_diamante flex_declinadas flex_arquero pseudo_planche una_mano_inclinada flex_una_mano".split(" "),
  fondos: "banco_rodillas banco apoyo_paralelas negativas_fondos fondos fondos_pausa apoyo_anillas fondos_anillas".split(" "),
  pierna: "sentadilla_asistida sentadilla zancada_atras bulgara pistol_caja pistol_asistida pistol shrimp".split(" "),
  core: "plancha hollow_tuck hollow elev_rodillas tuck_lsit lsit_una_pierna lsit toes_bar dragon_negativa dragon_flag".split(" "),
  muscle_up: "mu_remo_explosivo mu_explosivas mu_transicion mu_negativo mu_asistido mu_completo".split(" "),
  front_lever: "fl_brazos_rectos fl_tuck fl_tuck_av fl_una_pierna fl_straddle fl_completo".split(" "),
  back_lever: "bl_extension bl_german bl_skin_cat bl_tuck bl_tuck_av bl_straddle bl_completo".split(" "),
  planche: "pl_inclinacion pl_rana pl_tuck pl_tuck_av pl_straddle pl_completa".split(" "),
  bandera: "ba_lateral ba_lateral_estrella ba_apoyo ba_tuck ba_negativa ba_straddle ba_completa".split(" "),
  handstand: "hs_pica hs_l_pared hs_pared hs_toques hs_despegues hs_libre".split(" ")
};

const esObjeto = x => !!x && typeof x === "object" && !Array.isArray(x);
const esEntero = (x, min = 0, max = Infinity) => Number.isInteger(x) && x >= min && x <= max;
const esNumero = x => typeof x === "number" && Number.isFinite(x) && x >= 0;

/** Posición actual de un paso guardado, o -1 si no se reconoce. */
function posicion(cat, cadenaId, { paso, pasoId }) {
  const id = pasoId ?? PASOS_V1[cadenaId]?.[paso];
  return L.cadena(cat, cadenaId)?.pasos.findIndex(p => p.id === id) ?? -1;
}

/* ---------- Abrir y guardar ---------- */
function abrirCadenas(cat, guardadas) {
  const res = {};
  for (const [id, s] of Object.entries(guardadas || {})) {
    const c = L.cadena(cat, id);
    if (!c || !esObjeto(s)) continue;
    const { pasoId, ...resto } = s;
    const i = posicion(cat, id, s);
    // Un paso que ya no existe: el más cercano, y se vuelve a medir
    res[id] = i >= 0 ? { ...resto, paso: i } : L.colocar(cat, id, Math.min(esEntero(s.paso) ? s.paso : 0, c.pasos.length - 1));
  }
  return res;
}

/** Del estado guardado, de cualquier versión, al que usa la app. Añade las cadenas nuevas del catálogo desde su primer paso. */
export function abrirEstado(cat, guardado) {
  if (!guardado) return null;
  const cadenas = abrirCadenas(cat, guardado.cadenas);
  for (const c of cat.cadenas) cadenas[c.id] ??= L.colocar(cat, c.id, 0);
  const aviso = guardado.aviso ? { ...guardado.aviso, antes: abrirCadenas(cat, guardado.aviso.antes) } : guardado.aviso;
  const { semana, semanaPasada, planDesde, pesos, ...resto } = guardado;
  return { ...resto, version: VERSION_ESTADO, cadenas, aviso,
           ...(esFecha(planDesde) && { planDesde }), ...(semanaValida(cat, semana) && { semana }), ...(pasadaValida(semanaPasada) && { semanaPasada }), ...(pesosValidos(pesos) && { pesos }) };
}

/** Un peso por día, en orden. */
const pesosValidos = ps => Array.isArray(ps) && ps.every((p, i) => esObjeto(p) && esFecha(p.fecha) && esNumero(p.kg) && p.kg >= MIN && p.kg <= MAX && (!i || ps[i - 1].fecha < p.fecha));
const pasadaValida = s => esObjeto(s) && esFecha(s.lunes) && [s.previstas, s.hitos, s.cumplidos].every(n => esEntero(n));
/** Los hitos de la semana. Si algo no cuadra se descartan, porque la app los vuelve a calcular. */
const semanaValida = (cat, s) => esObjeto(s) && esFecha(s.lunes) && esFecha(s.desde) && typeof s.clave === "string" && esEntero(s.previstas) &&
  Array.isArray(s.hitos) && s.hitos.every(h => esObjeto(h) && L.cadena(cat, h.cadena)?.pasos.some(p => p.id === h.pasoId) &&
    ["objetivo", "prueba", "descarga"].includes(h.tipo) && (h.objetivo === null || esNumero(h.objetivo)) && esEntero(h.series, 1, 9));

/** El estado listo para guardar: cada cadena con el identificador de su paso. */
export function sellarEstado(cat, estado) {
  const sellar = cadenas => Object.fromEntries(Object.entries(cadenas).map(([id, s]) => [id, { ...s, pasoId: L.paso(cat, id, s.paso).id }]));
  const aviso = estado.aviso ? { ...estado.aviso, antes: sellar(estado.aviso.antes) } : estado.aviso;
  return { ...estado, version: VERSION_ESTADO, cadenas: sellar(estado.cadenas), aviso };
}

/** Sesiones con la posición actual de cada paso. Lo que ya no está en el catálogo no se muestra, pero sigue guardado. */
export const abrirSesiones = (cat, sesiones) => sesiones.map(s => ({ ...s, ejercicios: abrirEjercicios(cat, s.ejercicios) }));
const abrirEjercicios = (cat, ejercicios) => ejercicios.map(e => ({ ...e, paso: posicion(cat, e.cadena, e) })).filter(e => e.paso >= 0);

/** La sesión a medias; si algún ejercicio ya no existe, no se puede seguir y se descarta. */
export function abrirBorrador(cat, b) {
  if (!b) return null;
  const ejercicios = abrirEjercicios(cat, b.ejercicios)
    .map(e => ({ ...e, pruebas: (e.pruebas || []).map(p => ({ ...p, paso: posicion(cat, e.cadena, p) })).filter(p => p.paso >= 0) }));
  return ejercicios.length === b.ejercicios.length ? { ...b, ejercicios } : null;
}

/* ---------- Copias de seguridad ---------- */
const esFecha = f => typeof f === "string" && /^\d{4}-\d{2}-\d{2}$/.test(f) && L.hoyISO(L.deISO(f)) === f;

function cadenaValida(cat, id, s) {
  return esObjeto(s) && !!L.cadena(cat, id) && posicion(cat, id, s) >= 0 && esNumero(s.objetivo) && s.objetivo > 0 &&
    typeof s.calibrar === "boolean" && [s.fallos, s.sinMejora].every(n => esEntero(n)) &&
    (s.sesiones === undefined || esEntero(s.sesiones)) && (s.subio === undefined || esFecha(s.subio));
}

const camaraValida = c => esObjeto(c) && esEntero(c.buenas) && esEntero(c.cortas) && esObjeto(c.avisos) && Object.values(c.avisos).every(n => esEntero(n));

function sesionValida(cat, s) {
  return esObjeto(s) && typeof s.id === "string" && !!s.id && esFecha(s.fecha) && Array.isArray(s.ejercicios) &&
    (s.minutos === undefined || esNumero(s.minutos)) && (s.corta === undefined || typeof s.corta === "boolean") &&
    (s.cambios === undefined || (Array.isArray(s.cambios) && s.cambios.every(c => esObjeto(c) && /^\w+$/.test(c.tipo)))) &&
    s.ejercicios.every(e => esObjeto(e) && !!L.cadena(cat, e.cadena) && posicion(cat, e.cadena, e) >= 0 &&
      Array.isArray(e.series) && e.series.every(esNumero) && (e.camara === undefined || (Array.isArray(e.camara) && e.camara.every(camaraValida))) && (e.previstas === undefined || esEntero(e.previstas, 1, 9)));
}

/**
 * Comprueba una copia ENTERA antes de tocar nada. Devuelve { estado, sesiones } listos para guardar
 * o lanza un error que dice qué falla.
 */
export function leerCopia(cat, datos) {
  const danada = que => new Error(`La copia está dañada (${que}). Tus datos no han cambiado.`);
  if (!esObjeto(datos) || datos.app !== "dominada" || !datos.estado) throw new Error("Este archivo no es una copia de Dominada.");
  const e = datos.estado;
  if (datos.formato > FORMATO_COPIA || e.version > VERSION_ESTADO)
    throw new Error("Esta copia es de una versión más nueva. Actualiza Dominada y vuelve a intentarlo.");

  const c = e.config;
  if (!esObjeto(c) || !Array.isArray(c.equipo) || !c.equipo.every(x => typeof x === "string") ||
      !Array.isArray(c.dias) || !c.dias.length || new Set(c.dias).size !== c.dias.length || !c.dias.every(d => esEntero(d, 0, 6)) ||
      (c.minutos !== undefined && !L.TIEMPOS.includes(c.minutos)))
    throw danada("configuración");
  if (!esEntero(e.turno) || (e.adelantada != null && !esEntero(e.adelantada))) throw danada("turno de las sesiones");

  if (!esObjeto(e.cadenas)) throw danada("niveles");
  // Las cadenas de siempre tienen que estar. Las que se añadan después pueden faltar en una copia antigua.
  const falta = cat.cadenas.find(x => PASOS_V1[x.id] && !e.cadenas[x.id]);
  if (falta) throw danada(`falta ${falta.nombre}`);
  for (const [id, s] of Object.entries(e.cadenas))
    if (!cadenaValida(cat, id, s)) throw danada(`nivel de ${L.cadena(cat, id)?.nombre || "una cadena desconocida"}`);
  if (e.figura && !(L.figura(cat, e.figura) && e.cadenas[e.figura])) throw danada("figura elegida");
  if (e.logros !== undefined && !(esObjeto(e.logros) && Object.entries(e.logros).every(([id, f]) => L.figura(cat, id) && esFecha(f)))) throw danada("figuras conseguidas");
  if (e.aviso && !(esObjeto(e.aviso) && esObjeto(e.aviso.antes) && Object.entries(e.aviso.antes).every(([id, s]) => cadenaValida(cat, id, s)))) throw danada("aviso del plan");

  if (e.pesos !== undefined && !pesosValidos(e.pesos)) throw danada("peso corporal");

  if (!Array.isArray(datos.sesiones)) throw danada("faltan las sesiones");
  const mala = datos.sesiones.findIndex(s => !sesionValida(cat, s));
  if (mala >= 0) throw danada(`sesión ${mala + 1} de ${datos.sesiones.length}`);
  if (new Set(datos.sesiones.map(s => s.id)).size !== datos.sesiones.length) throw danada("sesiones repetidas");

  return { estado: sellarEstado(cat, abrirEstado(cat, e)), sesiones: datos.sesiones };
}
