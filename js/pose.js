/* Dominada · qué hace el cuerpo según los 33 puntos que ve la cámara: cuenta repeticiones, mide aguantes y detecta fallos.
   Sin DOM ni cámara, como logica.js. Los puntos los da MediaPipe Pose: `puntos` en la imagen (0 a 1, y hacia abajo)
   y `mundo` en metros. Los ángulos salen de `mundo`; la postura y la línea del cuerpo, de la imagen. */

const LADOS = [{ hombro: 11, codo: 13, muneca: 15, cadera: 23, rodilla: 25, tobillo: 27 }, { hombro: 12, codo: 14, muneca: 16, cadera: 24, rodilla: 26, tobillo: 28 }];
const ANGULO = { codo: ["hombro", "codo", "muneca"], rodilla: ["cadera", "rodilla", "tobillo"], cadera: ["hombro", "cadera", "rodilla"] };
export const HUESOS = [[11, 13], [13, 15], [12, 14], [14, 16], [11, 12], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];

/** Lo que se dice al ver cada fallo. En las sesiones se guarda la clave, no la frase. */
export const CONSEJOS = {
  sube: "Sube más: barbilla por encima de las manos.",
  tira: "Tira más: pecho hacia las manos.",
  baja: "Baja más, sin perder la postura.",
  bajaPierna: "Baja más la cadera, con el talón apoyado.",
  gluteo: "Sube más la cadera y aprieta el glúteo.",
  rodillas: "Sube más las piernas, sin balanceo.",
  estira: "Estira del todo antes de la siguiente.",
  despacio: "Más despacio: controla el movimiento.",
  hundida: "Se te hunde la cadera. Aprieta abdomen y glúteo.",
  alta: "Baja un poco la cadera: cuerpo en línea."
};

/* inicio y meta: ángulo de partida y ángulo al que hay que llegar. Se cuenta al volver al inicio. */
const empuje = { art: "codo", inicio: 150, meta: 100, corta: "baja", linea: true, coloca: "lado" };
const colgado = { art: "codo", inicio: 145, meta: 80, corta: "sube", postura: "colgado", coloca: "frente" };
const remo = { art: "codo", inicio: 145, meta: 95, corta: "tira", postura: "manos", coloca: "lado" };
const fondo = { art: "codo", inicio: 150, meta: 105, corta: "baja", coloca: "lado" };
const pierna = { art: "rodilla", inicio: 155, meta: 105, corta: "bajaPierna", coloca: "lado" };
const REGLAS = {
  supinas_asistidas: colgado, supinas: colgado, neutras: colgado, pronas: colgado, lsit_pull: colgado, pecho_barra: { ...colgado, meta: 70 },
  mu_explosivas: { ...colgado, explosivo: true }, mu_remo_explosivo: { ...remo, explosivo: true },
  remo_inclinado: remo, australiano_rodillas: remo, australiano: remo, australiano_elevado: remo,
  flex_pared: { ...empuje, linea: false }, flex_inclinadas: { ...empuje, postura: "inclinado" }, flex_rodillas: { ...empuje, postura: "suelo" },
  flexiones: { ...empuje, postura: "suelo" }, flex_diamante: { ...empuje, postura: "suelo" }, flex_declinadas: { ...empuje, postura: "suelo" },
  pseudo_planche: { ...empuje, postura: "suelo" },
  banco_rodillas: fondo, banco: fondo, fondos: fondo, fondos_pausa: fondo, fondos_anillas: fondo,
  sentadilla_asistida: pierna, sentadilla: pierna,
  zancada_atras: { ...pierna, una: true }, pistol_caja: { ...pierna, una: true }, pistol_asistida: { ...pierna, una: true }, pistol: { ...pierna, una: true },
  puente: { art: "cadera", inicio: 135, meta: 158, corta: "gluteo", postura: "tumbado", coloca: "lado" },
  elev_rodillas: { art: "cadera", inicio: 150, meta: 100, corta: "rodillas", coloca: "lado" },
  toes_bar: { art: "cadera", inicio: 150, meta: 75, corta: "rodillas", coloca: "lado" },
  plancha: { aguante: true, postura: "suelo", linea: true, coloca: "lado" },
  dead_hang: { aguante: true, postura: "colgado", coloca: "frente" }, active_hang: { aguante: true, postura: "colgado", coloca: "frente" }
};
/** La regla de un ejercicio, o null si la cámara no sabe contarlo: entonces la voz marca el ritmo. */
export function reglaDe({ pasoId, nombre }) {
  const r = REGLAS[pasoId];
  if (!r || /negativ|una mano|arquer|isom[eé]tric|depresi|vela/i.test(nombre)) return null;   // variantes con otro movimiento
  return r.postura === "colgado" && /remo/i.test(nombre) ? (r.aguante ? null : { ...remo, explosivo: r.explosivo }) : r;
}

/* ---------- Geometría ---------- */
export function angulo(a, b, c) {
  const u = [a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)], v = [c.x - b.x, c.y - b.y, (c.z || 0) - (b.z || 0)];
  const largo = w => Math.hypot(...w);
  const cos = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (largo(u) * largo(v) || 1);
  return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
}
const VISIBLE = 0.5;
const seVe = (puntos, lado, partes) => Math.min(...partes.map(p => puntos[lado[p]]?.visibility ?? 0));

/** ¿Está en la postura del ejercicio? Evita contar mientras te colocas. */
function enPostura(postura, p, l, aspecto) {
  if (!postura) return true;
  const { hombro, cadera, muneca, rodilla } = Object.fromEntries(Object.entries(l).map(([k, i]) => [k, p[i]]));
  if (postura === "colgado") return muneca.y < (hombro.y + cadera.y) / 2;
  if (postura === "manos") return muneca.y < cadera.y;
  if (postura === "tumbado") return hombro.y > rodilla.y;
  const inclinacion = Math.atan2(Math.abs(hombro.y - cadera.y), Math.abs(hombro.x - cadera.x) * aspecto) * 180 / Math.PI;   // 0: tumbado · 90: de pie
  return inclinacion < (postura === "suelo" ? 45 : 70);
}
/** Cadera fuera de la línea hombro-rodilla, visto de lado: "hundida", "alta" o null. */
function fueraDeLinea(p, l, aspecto) {
  const en = i => ({ x: p[i].x * aspecto, y: p[i].y }), h = en(l.hombro), c = en(l.cadera), r = en(l.rodilla);
  const ancho = Math.abs(p[11].x - p[12].x) * aspecto, tronco = Math.hypot(h.x - c.x, h.y - c.y);
  if (ancho > tronco * 0.6 || Math.abs(h.x - r.x) < tronco * 0.8 || angulo(h, c, r) > 153) return null;   // de frente no se puede saber
  const recta = h.y + (r.y - h.y) * (c.x - h.x) / (r.x - h.x);
  return c.y > recta ? "hundida" : "alta";
}

/** ¿Se te ve entero? "" si sí; si no, qué hacer. Sirve para acercar el móvil todo lo posible. */
export function encuadre(p) {
  if (!p) return "No te veo. Ponte delante de la cámara.";
  const l = seVe(p, LADOS[0], ["hombro", "cadera", "tobillo"]) >= seVe(p, LADOS[1], ["hombro", "cadera", "tobillo"]) ? LADOS[0] : LADOS[1];
  const falta = i => p[i].visibility < VISIBLE || p[i].x < 0.01 || p[i].x > 0.99 || p[i].y < 0.01 || p[i].y > 0.99;
  const no = [[0, "la cabeza"], [l.muneca, "las manos"], [l.tobillo, "los pies"]].filter(([i]) => falta(i)).map(x => x[1]);
  return no.length ? `No te veo ${no.join(" ni ")}. Aleja o mueve el móvil.` : "";
}

/* ---------- Analizador de una serie ---------- */
const PERDIDO = 2500, FUERA = 1500, TORCIDO = 1200, REP_RAPIDA = 900;
/**
 * ver(puntos, mundo, ms) se llama con cada imagen y devuelve lo que acaba de pasar:
 *  { tipo: "rep", n, avisos } · { tipo: "corta", aviso } · { tipo: "aviso", aviso } · { tipo: "perdido" } · { tipo: "fuera", ms } (aguantes)
 */
export function crearAnalizador(regla, aspecto = 0.75) {
  const r = { buenas: 0, cortas: 0, avisos: {} };
  let ang = null, listo = false, mov = null, visto = null, avisadoPerdido = false, activo = null, fuera = null, torcido = null, ultimoTorcido = -Infinity;
  const apunta = a => { r.avisos[a] = (r.avisos[a] || 0) + 1; return a; };
  const partes = regla.aguante ? ["hombro", "cadera", ...(regla.postura === "colgado" ? ["muneca"] : ["rodilla"])] : [...new Set([...ANGULO[regla.art], "hombro", "cadera"])];

  function cerrar(t, estirado) {
    const { pico, desde, mal, total } = mov, avisos = [];
    mov = estirado ? null : { pico: 0, valle: 0, desde: t, mal: {}, total: 0 };
    if (pico < 0.4) return [];
    if (pico < 1) { r.cortas++; return [{ tipo: "corta", aviso: apunta(regla.corta) }]; }
    for (const [k, n] of Object.entries(mal)) if (n > total * 0.35) avisos.push(apunta(k));
    if (!estirado) avisos.push(apunta("estira"));
    if (!regla.explosivo && t - desde < REP_RAPIDA) avisos.push(apunta("despacio"));
    r.buenas++;
    return [{ tipo: "rep", n: r.buenas, avisos }];
  }
  function ver(puntos, mundo, t) {
    visto ??= t;
    const caras = LADOS.map(l => ({ l, v: puntos ? seVe(puntos, l, partes) : 0 })).filter(x => x.v >= VISIBLE).sort((a, b) => b.v - a.v);
    if (!caras.length) {
      if (t - visto > PERDIDO && !avisadoPerdido) { avisadoPerdido = true; return [{ tipo: "perdido" }]; }
      return [];
    }
    visto = t; avisadoPerdido = false;
    const l = caras[0].l, dentro = enPostura(regla.postura, puntos, l, aspecto), linea = dentro && regla.linea ? fueraDeLinea(puntos, l, aspecto) : null;

    if (regla.aguante) {
      if (!dentro) {
        fuera ??= t;
        return activo !== null && t - fuera > FUERA ? [{ tipo: "fuera", ms: fuera }] : [];
      }
      fuera = null; activo ??= t;
      if (!linea) { torcido = null; return []; }
      torcido ??= t;
      if (t - torcido < TORCIDO || t - ultimoTorcido < 6000) return [];
      ultimoTorcido = t;
      return [{ tipo: "aviso", aviso: apunta(linea) }];
    }

    if (!dentro) { mov = null; listo = false; ang = null; return []; }
    const mide = x => angulo(...ANGULO[regla.art].map(k => mundo[x.l[k]]));
    const nuevo = regla.una ? Math.min(...caras.map(mide)) : mide(caras[0]);   // a una pierna trabaja la más doblada
    ang = ang === null ? nuevo : ang + (nuevo - ang) * 0.6;                     // suaviza el temblor de los puntos
    const p = (regla.inicio - ang) / (regla.inicio - regla.meta);               // 0: posición de partida · 1: recorrido completo
    if (!listo) { listo = p <= 0; return []; }
    if (!mov) { if (p > 0.25) { mov = { pico: p, valle: p, desde: t, mal: {}, total: 0 }; activo = t; } return []; }
    activo = t;
    mov.total++; if (linea) mov.mal[linea] = (mov.mal[linea] || 0) + 1;
    if (p >= mov.pico) { mov.pico = p; mov.valle = p; return []; }
    mov.valle = Math.min(mov.valle, p);
    if (p <= 0.08) return cerrar(t, true);
    // Vuelve a bajar sin haber llegado al principio: la repetición acaba en el punto donde se dio la vuelta
    if (mov.valle < 0.6 && mov.pico - mov.valle > 0.4 && p - mov.valle > 0.3) { const e = cerrar(t, false); mov.pico = mov.valle = p; return e; }
    return [];
  }
  /** Milisegundos sin moverse desde la última repetición: sirve para saber que has terminado. */
  return { ver, resultado: r, quieto: t => (activo === null || !(r.buenas + r.cortas) ? 0 : t - activo) };
}

/** Una línea con lo que vio la cámara en un ejercicio, o "" si no miró. */
export function tecnicaTxt(camara) {
  const c = (camara || []).filter(Boolean);
  if (!c.length) return "";
  const suma = k => c.reduce((a, x) => a + (x[k] || 0), 0), veces = {};
  for (const x of c) for (const [k, n] of Object.entries(x.avisos || {})) if (CONSEJOS[k]) veces[k] = (veces[k] || 0) + n;
  const peor = Object.entries(veces).sort((a, b) => b[1] - a[1])[0]?.[0], buenas = suma("buenas"), cortas = suma("cortas");
  const cuenta = buenas + cortas ? `${buenas} ${buenas === 1 ? "completa" : "completas"}${cortas ? ` y ${cortas} ${cortas === 1 ? "corta" : "cortas"}` : ""}. ` : "";
  return cuenta + (peor ? CONSEJOS[peor] : "Buena técnica.");
}
