/* Dominada · el guion del entrenador: qué toca ahora y cómo se apunta. Sin DOM. Todo sale del borrador,
   así que se puede salir, apuntar a mano y volver por donde ibas. */
export const RITMO = 3, RITMO_NEGATIVA = 6;   // segundos por repetición cuando la voz marca el ritmo
export const ritmoDe = e => (/negativ/i.test(`${e.pasoId} ${e.nombre}`) ? RITMO_NEGATIVA : RITMO);

/** La próxima serie sin hacer: { i, s, lado (0, 1 o 2), ultima } o null si no queda nada. */
export function siguiente(b) {
  for (const [i, e] of b.ejercicios.entries()) {
    if (e.saltado) continue;
    const s = e.valores.findIndex((_, k) => !e.hechas?.[k]);
    if (s >= 0) return { i, s, lado: !e.lado ? 0 : e.lados?.[s] === undefined ? 1 : 2, ultima: s === e.valores.length - 1 };
  }
  return null;
}
/** Apunta una serie (n = null si no se sabe cuántas). Por lados cuenta el más débil. Devuelve false si falta el otro lado. */
export function apuntar(e, s, n) {
  if (e.lado && e.lados?.[s] === undefined) { (e.lados ||= {})[s] = n; return false; }
  const otro = e.lado ? e.lados[s] : n;
  e.valores[s] = n === null || otro === null ? "" : Math.min(n, otro);
  delete e.lados?.[s];
  (e.hechas ||= [])[s] = true;
  return true;
}
/** Deja un ejercicio: lo que ya has hecho se conserva; si no has hecho nada, queda saltado. */
export function dejar(e) {
  const hechas = e.valores.filter((_, k) => e.hechas?.[k]);
  if (!hechas.length) { e.saltado = true; return; }
  Object.assign(e, { valores: hechas, hechas: hechas.map(() => true), lados: {} });
}
/** Suma lo que ha visto la cámara en una serie (o en un lado). */
export function apuntarCamara(e, s, r) {
  const a = (e.camara ||= [])[s] || { buenas: 0, cortas: 0, avisos: {} }, avisos = { ...a.avisos };
  for (const [k, n] of Object.entries(r.avisos)) avisos[k] = (avisos[k] || 0) + n;
  e.camara[s] = { buenas: a.buenas + r.buenas, cortas: a.cortas + r.cortas, avisos };
}
/** Pruebas o series hechas sin número: se preguntan al final. */
export const sinNumero = b => b.ejercicios.flatMap((e, i) => (e.saltado ? [] : e.valores.flatMap((v, s) => (v === "" && e.hechas?.[s] ? [{ i, s }] : []))));
