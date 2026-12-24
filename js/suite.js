/* Dominada · conexión con Plato, que coordina la suite (Dominada, Zancada y Táper).
   Dominada le cuenta sus entrenos y lee de él la semana. Con las demás apps no habla.
   Contrato: docs/contrato.md. Si Plato no está, todo funciona igual. */
import * as L from "./logica.js";

export const CARGA = "dominada.carga.v1", SEMANA = "plato.semana.v1";
const ATRAS = 28, ADELANTE = 14;
const DIAS_SIN_PIERNA = 8;   // si hace más que no entrenas pierna, ya no se propone aplazarla

/* ---------- Lo que se cuenta a Plato ---------- */
const conPierna = cadenas => cadenas.some(c => L.PIERNA.includes(c));

/** Hasta dónde llegó cada ejercicio (el mismo `nivel` de la gráfica de progreso), para que Plato vea si subes. */
function marcas(cat, sesion) {
  const l = [...new Set(sesion.ejercicios.map(e => e.cadena))].flatMap(c => {
    const h = L.historial(cat, [sesion], c);
    return h.length ? [{ cadena: c, nombre: L.cadena(cat, c).nombre, nivel: Math.round(Math.max(...h.map(x => x.nivel)) * 100) / 100 }] : [];
  });
  return l.length ? { marcas: l } : {};
}

/** Los días con entreno, hechos y previstos, y los de descanso que vienen. */
export function carga(cat, estado, sesiones, hoy) {
  const datos = sesiones.filter(s => s.fecha <= hoy && s.fecha >= L.sumarDias(hoy, -ATRAS)).map(s => {
    const c = { ...L.cargaDelDia(s), ...marcas(cat, s) };
    // Si se apuntó todo al final o se quedó abierta, el reloj de la sesión no vale: Plato lo calcula por las series
    const fiable = s.minutos >= Math.max(5, c.seriesEfectivas) && s.minutos <= 30 + c.seriesEfectivas * 8;
    return fiable ? { ...c, minutos: s.minutos } : c;
  }).filter(c => c.seriesEfectivas);
  const rot = L.rotacion(estado.config.dias.length);
  let { turno, adelantada } = estado;
  for (let n = sesiones.some(s => s.fecha === hoy) ? 1 : 0; n < ADELANTE; n++) {
    const fecha = L.sumarDias(hoy, n);
    if (!estado.config.dias.includes(L.diaSemana(fecha))) { datos.push({ fecha, origen: "dominada", tipo: "descanso", estado: "planificada" }); continue; }
    const sesion = n ? L.sesionDeTipo(cat, estado, rot[turno % rot.length]) : L.planDeHoy(cat, estado, hoy).sesion;
    // Si hoy se cambia pierna por la siguiente, el próximo día vuelve a tocar pierna
    if (!n && L.aplazaPierna(estado, hoy)) adelantada = turno + 1;
    else turno = L.turnoSiguiente({ turno, adelantada });
    const lleva = sesion.ejercicios.map(e => e.cadena);
    datos.push({ fecha, origen: "dominada", tipo: "fuerza", sesion: sesion.tipo, estado: "planificada", grupos: L.gruposDe(lleva),
      seriesEfectivas: sesion.ejercicios.reduce((a, e) => a + e.series, 0), intensidad: "media", piernaDura: false, minutos: L.minutosDe(sesion.ejercicios) });
  }
  return datos.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
}

export const sobre = (datos, version, hoy, generado) =>
  ({ esquema: CARGA, origen: "dominada", versionApp: version, generado, desde: L.sumarDias(hoy, -ATRAS), hasta: L.sumarDias(hoy, ADELANTE - 1), datos });

/* ---------- Lo que dice Plato ---------- */
const CARRERAS = ["no", "suave", "dura", "larga"];
/** { fecha: { deficit, carrera, evitaPierna } }, solo con lo que se entiende. */
export function leerSemana(v) {
  if (v?.esquema !== SEMANA || !Array.isArray(v.datos)) return {};
  return Object.fromEntries(v.datos.slice(0, 60).filter(d => d && /^\d{4}-\d{2}-\d{2}$/.test(d.fecha))
    .map(d => [d.fecha, { deficit: d.deficit === true, evitaPierna: d.evita_pierna === true, carrera: CARRERAS.includes(d.carrera) ? d.carrera : "no" }]));
}

/**
 * Qué enseñar hoy sobre la pierna: null, { tipo: "propone", texto } o { tipo: "aplazada", texto }.
 * Solo propone: nada cambia hasta que lo aceptas, y no deja la pierna olvidada.
 */
export function consejo(cat, estado, sesiones, semana, hoy) {
  if (estado.sinPierna === hoy) return { tipo: "aplazada", texto: "Hoy vas sin pierna, para llegar descansado a la carrera." };
  const dia = semana[hoy];
  if (!dia?.evitaPierna || estado.conPierna === hoy) return null;
  if (!conPierna(L.planDeHoy(cat, estado, hoy).sesion.ejercicios.map(e => e.cadena))) return null;
  const fechas = xs => xs.map(s => s.fecha).sort();
  const ultima = fechas(sesiones.filter(s => conPierna(s.ejercicios.filter(e => e.series?.length).map(e => e.cadena)))).at(-1) ?? fechas(sesiones)[0];
  if (ultima && ultima < L.sumarDias(hoy, -DIAS_SIN_PIERNA)) return null;
  const nombre = c => (c === "larga" ? "tirada larga" : "carrera dura");
  const cual = dia.carrera === "dura" || dia.carrera === "larga" ? `Hoy tienes ${nombre(dia.carrera)}`
    : `Mañana tienes ${nombre(semana[L.sumarDias(hoy, 1)]?.carrera)}`;
  return { tipo: "propone", texto: `${cual}. ¿Dejamos la pierna para otro día?` };
}

/* ---------- Buzón: base «suite», almacén «buzon», una clave por mensaje ---------- */
function abrir() {
  return new Promise((ok, mal) => {
    const r = indexedDB.open("suite");   // sin versión: la comparten todas las apps
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains("buzon")) r.result.createObjectStore("buzon"); };
    r.onsuccess = () => ok(r.result);
    r.onerror = r.onblocked = () => mal(r.error);
  });
}
async function tx(modo, fn) {
  const db = await abrir();
  try {
    return await new Promise((ok, mal) => {
      const t = db.transaction("buzon", modo), r = fn(t.objectStore("buzon"));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => mal(t.error);
    });
  } finally { db.close(); }   // abierta bloquearía a las demás
}

/** La semana de Plato, o {} si no hay o no se puede leer. */
export const semana = () => tx("readonly", s => s.get(SEMANA)).then(leerSemana, () => ({}));

let ultimo = "";
/** Deja los entrenos en el buzón si han cambiado. Sin estado (datos borrados), los retira. */
export async function publicar(cat, estado, sesiones, version, hoy) {
  try {
    const datos = estado ? carga(cat, estado, sesiones, hoy) : null, clave = JSON.stringify(datos);
    if (clave === ultimo) return;
    await tx("readwrite", s => (datos ? s.put(sobre(datos, version, hoy, new Date().toISOString()), CARGA) : s.delete(CARGA)));
    ultimo = clave;
  } catch { /* sin buzón, Dominada sigue igual */ }
}
