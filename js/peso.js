/* Dominada · peso corporal, opcional. No cambia el plan ni se comparte con otras apps: solo ayuda a entender el progreso.
   Sin DOM ni almacenamiento, como logica.js. pesos = [{ fecha, kg }], uno por día y del más antiguo al más nuevo. */
import * as L from "./logica.js";

export const MIN = 25, MAX = 300;
/** Lo escrito, con coma o punto, en kg con un decimal; o null si no puede ser un peso. */
export function leerKg(texto) {
  const t = String(texto).trim().replace(",", ".");
  const n = /^\d+(\.\d+)?$/.test(t) ? Math.round(Number(t) * 10) / 10 : NaN;
  return n >= MIN && n <= MAX ? n : null;
}
export const kgTxt = n => `${n.toFixed(1).replace(/\.0$/, "").replace(".", ",")} kg`;

export const apuntar = (pesos, fecha, kg) => [...(pesos || []).filter(p => p.fecha !== fecha), { fecha, kg }].sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
export const quitar = (pesos, fecha) => (pesos || []).filter(p => p.fecha !== fecha);

/** Media de los 7 días que acaban en esa fecha: el peso de un día suelto sube y baja por el agua y la comida. */
function media(pesos, hasta) {
  const desde = L.sumarDias(hasta, -6), xs = pesos.filter(p => p.fecha >= desde && p.fecha <= hasta);
  return xs.length ? xs.reduce((a, p) => a + p.kg, 0) / xs.length : null;
}
const dias = (a, b) => Math.round((L.deISO(b) - L.deISO(a)) / 864e5);

const VENTANA = 42, MINIMO = 14, ESTABLE = 0.7;   // días que mira, días mínimos para comparar y kg que se consideran ruido
/**
 * Compara el último peso con el de hace unas semanas y lo junta con lo que has avanzado en las cadenas en ese tiempo.
 * { desde, hasta, cambio (kg), avanzan, texto, aviso } o null si aún no hay datos para decir nada.
 */
export function lectura(cat, sesiones, pesos = []) {
  const ult = pesos.at(-1);
  const pri = ult && pesos.find(p => p.fecha >= L.sumarDias(ult.fecha, -VENTANA));
  if (!pri || dias(pri.fecha, ult.fecha) < MINIMO) return null;
  // La primera media mira hacia delante, para usar también su semana
  const a = media(pesos, L.sumarDias(pri.fecha, 6)), b = media(pesos, ult.fecha), cambio = Math.round((b - a) * 10) / 10;
  const avanzan = [...cat.cadenas, ...cat.figuras].filter(c => {
    const h = L.historial(cat, sesiones, c.id).filter(p => p.modo !== "descarga" && p.fecha <= ult.fecha);
    const antes = h.filter(p => p.fecha <= L.sumarDias(pri.fecha, 6)), luego = h.filter(p => p.fecha > L.sumarDias(pri.fecha, 6));
    return antes.length && luego.length && Math.max(...luego.map(p => p.nivel)) > Math.max(...antes.map(p => p.nivel));
  }).length;
  const en = `${avanzan} ${avanzan === 1 ? "cadena" : "cadenas"}`;
  const texto = Math.abs(cambio) < ESTABLE ? (avanzan ? `Pesas más o menos lo mismo y has avanzado en ${en}: es fuerza y técnica.` : "Tu peso está estable.")
    : cambio > 0 ? (avanzan ? `Pesas más y aun así has avanzado en ${en}: ahora mueves más peso en cada repetición.` : "Pesas más, así que cada repetición cuesta más. Mantener tus marcas también es progresar.")
    : avanzan ? `Pesas menos y has avanzado en ${en}. Mover menos peso también ayuda en la calistenia.` : "Pesas menos. Que las marcas tarden en subir es normal mientras el cuerpo se adapta.";
  const semanas = dias(pri.fecha, ult.fecha) / 7;
  const aviso = -cambio / semanas > a * 0.01 ? "Estás bajando rápido. Puede costarte fuerza y recuperación: si no lo buscas o te encuentras mal, consulta con un profesional." : "";
  return { desde: pri.fecha, hasta: ult.fecha, cambio, avanzan, texto, aviso };
}
