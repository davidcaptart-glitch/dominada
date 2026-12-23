/* Dominada · lógica pura: variantes por equipo, colocación inicial, sesión de hoy y regulador.
   Sin DOM ni almacenamiento: todo entra por parámetros y sale como objetos nuevos, para poder probarlo con Node. */

export const SERIES = 3;              // series normales por ejercicio
export const SERIES_CORTAS = 2;       // series cuando la sesión no cabe en tu tiempo
export const SERIES_DESCARGA = 2;     // series en una sesión de descarga
export const TIEMPOS = [30, 45, 60];  // minutos por sesión entre los que se elige; 60 no recorta
export const SESIONES_ESTANCADO = 3;  // sesiones seguidas sin avanzar que disparan una descarga
export const DIAS_ENTRE_PASOS = 7;    // figuras con `ritmo`: días mínimos entre una subida de paso y la siguiente

/* ---------- Fechas (siempre locales, lunes = 0) ---------- */
export const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
export const DIAS_CORTOS = ["L", "M", "X", "J", "V", "S", "D"];
export const diasTxt = n => (n === 1 ? "1 día" : `${n} días`);
export const hoyISO = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const deISO = iso => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };
export const diaSemana = iso => (deISO(iso).getDay() + 6) % 7;
export const sumarDias = (iso, n) => { const d = deISO(iso); d.setDate(d.getDate() + n); return hoyISO(d); };

/* ---------- Catálogo ---------- */
/** Una cadena o una figura: las figuras (cat.figuras) también son una lista de pasos y usan el mismo regulador. */
export const cadena = (cat, id) => cat.cadenas.find(c => c.id === id) || figura(cat, id);
export const figura = (cat, id) => (cat.figuras || []).find(f => f.id === id);
export const paso = (cat, cadenaId, i) => cadena(cat, cadenaId).pasos[i];
const incremento = unidad => (unidad === "seg" ? 5 : 1);
const conSuelo = equipo => new Set([...(equipo || []), "suelo"]);

/** La primera variante del paso que se puede hacer con el equipo que tienes. Siempre hay una (equipo: []). */
export function variante(p, equipo) {
  const tengo = conSuelo(equipo);
  let i = p.variantes.findIndex(v => v.equipo.every(e => tengo.has(e)));
  if (i < 0) i = p.variantes.length - 1;
  const v = p.variantes[i];
  // adaptada: no es la variante ideal del paso, porque te falta equipo para ella
  return { nombre: v.nombre || p.nombre, nota: v.nota || "", equipo: v.equipo, adaptada: i > 0, sustituto: !!v.sustituto };
}

/* ---------- Sesiones: plantillas y rotación ---------- */
export const TIPOS = {
  tiron:        { nombre: "Tirón",              cadenas: ["tiron_v", "tiron_h", "core"] },
  empuje:       { nombre: "Empuje",             cadenas: ["empuje", "fondos"] },
  pierna:       { nombre: "Pierna y core",      cadenas: ["pierna", "bisagra", "core"] },
  tiron_empuje: { nombre: "Tirón y empuje",     cadenas: ["tiron_v", "empuje"] },
  completa_a:   { nombre: "Cuerpo completo A",  cadenas: ["tiron_v", "empuje", "pierna", "core"] },
  completa_b:   { nombre: "Cuerpo completo B",  cadenas: ["tiron_h", "fondos", "bisagra", "core"] }
};

/** Cadenas que cargan las piernas: las que se aplazan si Plato avisa de una carrera dura. */
export const PIERNA = ["pierna", "bisagra"];

/** El orden de sesiones según cuántos días entrenas. Se avanza solo al terminar una sesión,
    así que un día perdido no rompe nada: la próxima vez toca la que quedó pendiente. */
export function rotacion(nDias) {
  if (nDias <= 3) return ["completa_a", "completa_b"];
  if (nDias === 4) return ["tiron", "empuje", "pierna", "tiron_empuje"];
  return ["tiron", "empuje", "pierna"];
}

/** Cambia los días sin perder el hilo: sigue tocando la misma sesión o, si la rotación nueva no la tiene, la más parecida. */
export function cambiarDias(estado, dias) {
  const antes = rotacion(estado.config.dias.length), despues = rotacion(dias.length);
  const pendiente = antes[estado.turno % antes.length];
  const parecido = t => (t === pendiente ? 99 : TIPOS[t].cadenas.filter(c => TIPOS[pendiente].cadenas.includes(c)).length);
  const turno = despues.reduce((mejor, t, i) => (parecido(t) > parecido(despues[mejor]) ? i : mejor), 0);
  return { ...estado, config: { ...estado.config, dias: [...dias].sort((a, b) => a - b) }, turno, adelantada: null };
}

/* ---------- Estado inicial ---------- */
/** Estado de una cadena al empezar en el paso i. Siempre empieza con una prueba (calibrar) para medir el nivel real. */
export function colocar(cat, cadenaId, i = 0) {
  const p = paso(cat, cadenaId, i);
  return { paso: i, objetivo: p.rango[0], calibrar: true, fallos: 0, sinMejora: 0, descarga: false, mejor: 0 };
}

export function estadoInicial(cat, { equipo, dias, niveles = {}, minutos }) {
  const cadenas = {};
  for (const c of cat.cadenas) cadenas[c.id] = colocar(cat, c.id, Math.min(niveles[c.id] || 0, c.pasos.length - 1));
  return { version: 2, config: { equipo: [...equipo], dias: [...dias].sort((a, b) => a - b), ...(minutos && { minutos }) }, cadenas, turno: 0 };
}

/* ---------- Figuras ---------- */
const indicePaso = (cat, cadenaId, pasoId) => cadena(cat, cadenaId).pasos.findIndex(p => p.id === pasoId);

/** ¿Has llegado a ese paso de la cadena? Estar en él solo cuenta si ya lo has medido con la prueba. */
const haLlegado = (s, i) => s.paso > i || (s.paso === i && !s.calibrar);

/** Lo que pide un paso de una figura y aún no tienes: [{ cadena, nombre, paso, pasoNombre }] */
export function pideFalta(cat, cadenas, p) {
  return Object.entries(p.pide || {}).map(([id, pasoId]) => ({ id, i: indicePaso(cat, id, pasoId) }))
    .filter(({ id, i }) => !haLlegado(cadenas[id], i))
    .map(({ id, i }) => ({ cadena: id, nombre: cadena(cat, id).nombre, paso: i, pasoNombre: paso(cat, id, i).nombre }));
}

/** Hasta dónde hay que llegar en cada cadena para la figura: lo más alto que pide alguno de sus pasos. */
export function requisitos(cat, figuraId) {
  const max = {};
  for (const p of figura(cat, figuraId).pasos)
    for (const [id, pasoId] of Object.entries(p.pide || {})) max[id] = Math.max(max[id] ?? 0, indicePaso(cat, id, pasoId));
  return max;
}

/** Todo lo que hace falta para la figura y cuánto llevas. */
export function progresoFigura(cat, estado, figuraId) {
  const f = figura(cat, figuraId);
  const pasoActual = estado.cadenas[figuraId]?.paso ?? 0;
  const conseguida = estado.logros?.[figuraId] || null;
  let hecho = pasoActual, total = f.pasos.length;
  const reqs = Object.entries(requisitos(cat, figuraId)).map(([id, i]) => {
    const s = estado.cadenas[id];
    const cumplido = haLlegado(s, i);
    hecho += Math.min(s.paso, i); total += i;
    return { cadena: id, nombre: cadena(cat, id).nombre, porque: f.construye[id], paso: i, cumplido, faltan: Math.max(0, i - s.paso), actual: s.paso };
  });
  const tengo = conSuelo(estado.config.equipo);
  return {
    paso: pasoActual, conseguida, requisitos: reqs,
    pct: conseguida ? 100 : Math.min(99, Math.round((hecho / total) * 100)),
    compras: f.equipo.filter(e => !e.ids.some(id => tengo.has(id))),
    sesiones: [...new Set(rotacion(estado.config.dias.length))].filter(t => f.tipos.includes(t))
  };
}

/** Elige la figura objetivo (o ninguna, con null). Conserva lo avanzado en las que hayas entrenado antes. */
export function elegirFigura(cat, estado, figuraId) {
  if (!figuraId) return { ...estado, figura: null };
  const cadenas = estado.cadenas[figuraId] ? estado.cadenas : { ...estado.cadenas, [figuraId]: colocar(cat, figuraId, 0) };
  return { ...estado, figura: figuraId, cadenas };
}

/** Nombre del paso i+1 si existe y se puede probar ya (en las figuras, si las cadenas acompañan). */
export function siguienteNombre(cat, estado, cadenaId, i) {
  const p = cadena(cat, cadenaId).pasos[i + 1];
  if (figura(cat, cadenaId)?.ritmo && !primeraColocacion(estado.cadenas[cadenaId])) return null;   // sin saltar pasos en el día
  return p && !pideFalta(cat, estado.cadenas, p).length ? variante(p, estado.config.equipo).nombre : null;
}

/** Aún se está buscando el nivel con las primeras pruebas: `sesiones` no existe hasta que se mide. */
const primeraColocacion = s => !!s?.calibrar && s.sesiones === undefined;

/* ---------- La sesión de hoy ---------- */
/** Descanso en segundos, de 30 en 30: crece con el paso. Cadenas, de 1 a 3 min; figuras, de 1,5 a 3 min. */
export function descansoDe(cat, cadenaId, i) {
  const desde = figura(cat, cadenaId) ? 90 : 60, ultimo = cadena(cat, cadenaId).pasos.length - 1;
  return Math.round((desde + (180 - desde) * (i / ultimo)) / 30) * 30;
}

/** Qué ejercicio toca para una cadena: nombre según el equipo, series y objetivo (o prueba / descarga). */
export function ejercicio(cat, estado, cadenaId) {
  const c = cadena(cat, cadenaId), s = estado.cadenas[cadenaId], p = c.pasos[s.paso];
  const v = variante(p, estado.config.equipo);
  const inc = incremento(p.unidad);
  let series = SERIES, objetivo = s.objetivo, modo = "normal";
  if (s.calibrar) { series = 1; objetivo = null; modo = "prueba"; }
  else if (s.descarga) { series = SERIES_DESCARGA; objetivo = Math.max(inc, Math.round((s.objetivo * 0.7) / inc) * inc); modo = "descarga"; }
  return {
    cadena: cadenaId, cadenaNombre: figura(cat, cadenaId) ? `Figura: ${c.nombre}` : c.nombre, paso: s.paso, pasoId: p.id, pasoNombre: p.nombre,
    nombre: v.nombre, nota: v.nota, tecnica: p.tecnica, unidad: p.unidad, lado: !!p.lado, rango: p.rango,
    series, previstas: SERIES, objetivo, modo, descanso: descansoDe(cat, cadenaId, s.paso),
    siguiente: siguienteNombre(cat, estado, cadenaId, s.paso)
  };
}

/** Minutos que se tarda, con unos 5 de calentamiento. */
export const minutosDe = ejercicios => Math.round(ejercicios.reduce((a, e) => a + e.series * (e.descanso + 45), 0) / 60 / 5) * 5 + 5;

/**
 * Ajusta la sesión al tiempo que tienes (config.minutos): pasa ejercicios de 3 a 2 series hasta que quepa. No quita ninguno.
 * Empieza por lo que menos ayuda a tu figura; la figura no se toca. Con 60 minutos o sin límite no recorta.
 */
function ajustarTiempo(cat, estado, ejercicios) {
  const tope = estado.config.minutos, f = estado.figura && figura(cat, estado.figura);
  if (!tope || tope >= 60) return ejercicios;
  const res = [...ejercicios], orden = res.map((_, i) => i).reverse().filter(i => !figura(cat, res[i].cadena) && res[i].modo === "normal");
  for (const i of [...orden.filter(i => !f?.construye[res[i].cadena]), ...orden.filter(i => f?.construye[res[i].cadena])]) {
    if (minutosDe(res) <= tope) break;
    res[i] = { ...res[i], series: SERIES_CORTAS, previstas: SERIES_CORTAS };
  }
  return res;
}

/* ---------- Sesión corta ---------- */
export const CORTA = 15;                                  // minutos en total
const CORTA_CALENTAR = 130, CORTA_DESCANSO = 90, CORTA_DESCANSO_FIGURA = 120;   // segundos
/** Segundos de una sesión sin contar el descanso tras la última serie. */
const segundosDe = ejercicios => ejercicios.reduce((a, e) => a + e.series * (e.descanso + (e.lado ? 80 : 45)), 0) - (ejercicios.at(-1)?.descanso || 0);

/**
 * Versión de 15 minutos de una sesión: 2 series, descansos algo más cortos y solo los ejercicios que caben.
 * Va primero la figura y después lo que llevas más tiempo sin entrenar, para que varias cortas seguidas no dejen siempre lo mismo fuera.
 * Devuelve la sesión con `corta`, `fuera` (lo que hoy no entra) y `minutos` contando el calentamiento.
 */
export function sesionCorta(cat, sesion, sesiones, calienta = true) {
  const ultima = id => sesiones.reduce((m, s) => (s.fecha > m && s.ejercicios.some(e => e.cadena === id && nums(e.series).length) ? s.fecha : m), "");
  const cortos = sesion.ejercicios.map(e => ({ ...e, series: Math.min(e.series, SERIES_CORTAS), previstas: SERIES_CORTAS, normales: e.previstas,
    descanso: Math.min(e.descanso, figura(cat, e.cadena) ? CORTA_DESCANSO_FIGURA : CORTA_DESCANSO) }));
  const turno = cortos.map((e, i) => ({ e, i, f: figura(cat, e.cadena) ? 0 : 1, u: ultima(e.cadena) })).sort((a, b) => a.f - b.f || (a.u < b.u ? -1 : a.u > b.u ? 1 : a.i - b.i));
  const tope = CORTA * 60 - (calienta ? CORTA_CALENTAR : 0);
  let van = [];
  for (const { e } of turno) {
    const con = cortos.filter(x => van.includes(x) || x === e);   // en el orden de siempre
    if (!van.length || segundosDe(con) <= tope) van = con;
  }
  const c = calienta ? calentamiento(cat, { ejercicios: van }, CORTA_CALENTAR) : null;
  return { ...sesion, corta: true, nombre: `${sesion.nombre} · corta`, ejercicios: van, fuera: cortos.filter(e => !van.includes(e)), calentamiento: c,
           minutos: Math.max(5, Math.ceil((segundosDe(van) + (c?.segundos || 0)) / 60)) };
}

export function sesionDeTipo(cat, estado, tipo, sinPierna = false) {
  // La figura va primero: pide técnica y hay que hacerla descansado
  const conFigura = estado.figura && figura(cat, estado.figura)?.tipos.includes(tipo) ? [estado.figura] : [];
  return { tipo, nombre: TIPOS[tipo].nombre, ejercicios: ajustarTiempo(cat, estado, [...conFigura, ...TIPOS[tipo].cadenas.filter(id => !sinPierna || !PIERNA.includes(id))].map(id => ejercicio(cat, estado, id))) };
}

/* ---------- Calentamiento ---------- */
export const CALENTAR_MIN = 180, CALENTAR_MAX = 300;   // segundos

/**
 * Calentamiento para una sesión: { segundos, zonas: [nombres], movimientos: [...] }, o null si no hay catálogo.
 * Empieza por el general y va eligiendo el movimiento que prepara más zonas de las que aún faltan. Las de la figura
 * pesan el doble. No forma parte de la progresión: es opcional y no cambia el plan.
 */
export function calentamiento(cat, sesion, max = CALENTAR_MAX) {
  const m = cat.movilidad;
  if (!m) return null;
  const peso = {};
  for (const e of sesion.ejercicios) for (const z of m.prepara[e.cadena] || []) peso[z] = (peso[z] || 0) + (figura(cat, e.cadena) ? 2 : 1);
  const elegidos = [m.movimientos.find(x => x.id === m.general)], faltan = new Set(Object.keys(peso));
  let segundos = elegidos[0].dura;
  for (;;) {
    const quedan = m.movimientos.filter(x => !elegidos.includes(x) && segundos + x.dura <= max);
    const valor = x => x.zonas.reduce((a, z) => a + (!faltan.size || faltan.has(z) ? peso[z] || 0 : 0), 0);
    const mejor = quedan.reduce((a, x) => (valor(x) > (a ? valor(a) : 0) ? x : a), null);
    if (!mejor || (!faltan.size && segundos >= CALENTAR_MIN)) break;
    elegidos.push(mejor); segundos += mejor.dura;
    mejor.zonas.forEach(z => faltan.delete(z));
  }
  const movimientos = m.movimientos.filter(x => elegidos.includes(x));   // en el orden del catálogo: de brazos a piernas
  return { segundos, movimientos, zonas: Object.keys(m.zonas).filter(z => peso[z]).map(z => m.zonas[z]) };
}

/** ¿Toca la sesión de pierna y hoy se ha aplazado? Entonces se hace la siguiente y pierna queda pendiente. */
export const aplazaPierna = (estado, fecha) => {
  const rot = rotacion(estado.config.dias.length);
  return estado.sinPierna === fecha && rot[estado.turno % rot.length] === "pierna";
};
/** Turno tras una sesión normal. Se salta la que ya se adelantó por aplazar pierna. */
export const turnoSiguiente = estado => estado.turno + (estado.adelantada === estado.turno + 1 ? 2 : 1);

/** Lo que toca hoy: entrenar (y qué) o descansar (y cuándo es la próxima). */
export function planDeHoy(cat, estado, fecha) {
  const dias = estado.config.dias;
  const rot = rotacion(dias.length);
  const tipo = rot[(estado.turno + (aplazaPierna(estado, fecha) ? 1 : 0)) % rot.length];
  const entrena = dias.includes(diaSemana(fecha));
  let proxima = null;
  for (let n = entrena ? 0 : 1; n <= 7 && dias.length; n++) {
    const f = sumarDias(fecha, n);
    if (dias.includes(diaSemana(f))) { proxima = f; break; }
  }
  const sesion = sesionDeTipo(cat, estado, tipo, estado.sinPierna === fecha);   // antes de ajustar el tiempo: así no recorta de más
  return { entrena, tipo, nombre: TIPOS[tipo].nombre, proxima, sesion };
}

/* ---------- Regulador ---------- */
const nums = arr => (arr || []).map(Number).filter(v => Number.isFinite(v) && v >= 0);
const unidadTxt = (u, n) => (u === "seg" ? `${n} s` : `${n} reps`);
const fmt = (series, obj, u) => `${series} × ${unidadTxt(u, obj)}`;

/**
 * Aplica el resultado de un ejercicio al estado de su cadena.
 * registro = { paso, series: [valores], sensacion: "facil"|"plan"|"duro", modo, previstas, deficit } (previstas: series normales, 3 si falta)
 * Con `deficit` (Plato avisa de que comes menos de lo que gastas) es más prudente: «Fácil» suma como «En plan»
 * y la descarga llega una sesión antes.
 * Devuelve { cadena: estadoNuevo, cambio: { tipo, texto } | null }.
 *  - Prueba: mide el máximo y fija el objetivo (o sube / baja de paso si sobra o falta mucho).
 *  - Fácil y cumplido: +2 (o +10 s), o sube de paso si ya está arriba del rango.
 *  - En plan y cumplido: +1 (o +5 s); al llegar arriba del rango, sube de paso.
 *  - Duro o no cumplido: repite. Dos fallos seguidos: baja el objetivo y, si ya está abajo del rango, baja un paso.
 *  - Tres sesiones seguidas sin avanzar: la siguiente es de descarga.
 */
export function regular(cat, cadenaId, estadoCadena, registro) {
  const c = cadena(cat, cadenaId);
  const s = { ...estadoCadena, paso: registro.paso ?? estadoCadena.paso };
  const p = c.pasos[s.paso];
  const [min, max] = p.rango;
  const inc = incremento(p.unidad);
  const v = nums(registro.series), N = registro.previstas || SERIES;
  const T = registro.normales || N;   // series de la próxima: tras una corta vuelven a ser las de siempre
  if (!v.length) return { cadena: estadoCadena, cambio: null };   // ejercicio saltado: nada cambia
  const mejorHoy = Math.max(...v);
  const sig = c.pasos[s.paso + 1], ant = c.pasos[s.paso - 1];
  const subirPaso = (texto) => {
    const np = c.pasos[s.paso + 1];
    return { cadena: { ...s, paso: s.paso + 1, objetivo: np.rango[0], fallos: 0, sinMejora: 0, descarga: false, mejor: 0 },
             cambio: { tipo: "sube", texto } };
  };

  // 1) Prueba de nivel
  if (registro.modo === "prueba" || s.calibrar) {
    if (mejorHoy >= max && sig)
      return { cadena: { ...s, paso: s.paso + 1, objetivo: sig.rango[0], calibrar: true, mejor: 0, fallos: 0, sinMejora: 0, descarga: false },
               cambio: { tipo: "sube", texto: `Te sobra (${unidadTxt(p.unidad, mejorHoy)}): la próxima vez pruebas ${sig.nombre}.` } };
    if (mejorHoy < Math.ceil(min / 2) && ant)
      return { cadena: { ...s, paso: s.paso - 1, objetivo: ant.rango[0], calibrar: true, mejor: 0, fallos: 0, sinMejora: 0, descarga: false },
               cambio: { tipo: "baja", texto: `Aún no (${unidadTxt(p.unidad, mejorHoy)}): la próxima vez pruebas ${ant.nombre}.` } };
    const obj = Math.min(max, Math.max(inc, Math.floor((mejorHoy * 0.75) / inc) * inc));
    return { cadena: { ...s, objetivo: obj, calibrar: false, mejor: mejorHoy, fallos: 0, sinMejora: 0, descarga: false },
             cambio: { tipo: "medido", texto: `Nivel medido: ${unidadTxt(p.unidad, mejorHoy)} como máximo. Empiezas con ${fmt(T, obj, p.unidad)}.` } };
  }

  const mejor = Math.max(s.mejor || 0, mejorHoy);

  // 2) Sesión de descarga: no se juzga, solo se vuelve al objetivo normal
  if (registro.modo === "descarga" || s.descarga)
    return { cadena: { ...s, descarga: false, sinMejora: 0, fallos: 0, mejor },
             cambio: { tipo: "descarga", texto: `Descarga hecha. Vuelves a ${fmt(T, s.objetivo, p.unidad)}.` } };

  const obj = s.objetivo;
  const cumplido = v.length >= N && v.every(x => x >= obj);
  // En una corta se descansa menos: si no sale, no cuenta como fallo
  if (registro.corta && !(cumplido && registro.sensacion !== "duro"))
    return { cadena: { ...s, mejor }, cambio: { tipo: "repite", texto: `Sesión corta: sigues en ${fmt(T, obj, p.unidad)}.` } };
  const total = v.reduce((a, b) => a + b, 0);
  const sens = registro.sensacion || "plan";
  let r;

  if (cumplido && sens !== "duro") {
    const facilDeVerdad = sens === "facil" && Math.min(...v) >= max;
    if ((obj >= max || facilDeVerdad) && sig) r = subirPaso(`Paso superado. Ahora: ${sig.nombre}, ${fmt(T, sig.rango[0], sig.unidad)}.`);
    else {
      const nuevo = Math.min(max, obj + (sens === "facil" && !registro.deficit ? 2 * inc : inc));
      if (nuevo === obj) r = { cadena: { ...s, fallos: 0, sinMejora: 0, mejor }, cambio: { tipo: "tope", texto: `Tope de la cadena: mantienes ${fmt(T, obj, p.unidad)}.` } };
      else r = { cadena: { ...s, objetivo: nuevo, fallos: 0, sinMejora: 0, mejor },
                 cambio: { tipo: sens === "facil" ? "sube" : "progresa", texto: `${sens === "facil" ? "Fácil" : "Cumplido"}: la próxima, ${fmt(T, nuevo, p.unidad)}.` } };
    }
  } else if (cumplido) {
    r = { cadena: { ...s, fallos: 0, sinMejora: s.sinMejora + 1, mejor },
          cambio: { tipo: "repite", texto: `Cumplido pero duro: repites ${fmt(T, obj, p.unidad)} para consolidarlo.` } };
  } else if (sens !== "duro" && total >= 0.85 * obj * N) {
    r = { cadena: { ...s, sinMejora: s.sinMejora + 1, mejor },
          cambio: { tipo: "repite", texto: `Casi: repites ${fmt(T, obj, p.unidad)}.` } };
  } else if (s.fallos + 1 < 2) {
    r = { cadena: { ...s, fallos: s.fallos + 1, sinMejora: s.sinMejora + 1, mejor },
          cambio: { tipo: "repite", texto: `Repites ${fmt(T, obj, p.unidad)}. Si vuelve a costar, bajamos un poco.` } };
  } else if (obj <= min && ant) {
    const o = Math.max(ant.rango[0], ant.rango[1] - 2 * incremento(ant.unidad));
    r = { cadena: { ...s, paso: s.paso - 1, objetivo: o, fallos: 0, sinMejora: 0, mejor: 0 },
          cambio: { tipo: "baja", texto: `Vuelves un paso atrás un tiempo: ${ant.nombre}, ${fmt(T, o, ant.unidad)}.` } };
  } else {
    const media = Math.floor(total / N / inc) * inc;
    const o = Math.max(inc, Math.min(obj - inc, media));
    r = { cadena: { ...s, objetivo: o, fallos: 0, sinMejora: 0, mejor },
          cambio: { tipo: "baja", texto: `Bajamos a ${fmt(T, o, p.unidad)} para coger ritmo.` } };
  }

  const aguante = SESIONES_ESTANCADO - (registro.deficit ? 1 : 0);
  if (r.cadena.sinMejora >= aguante) {
    r.cadena = { ...r.cadena, descarga: true, sinMejora: 0 };
    r.cambio = { tipo: "descarga", texto: `${r.cambio.texto} Llevas ${aguante} sesiones sin avanzar: la próxima es de descarga (menos series y reps).` };
  }
  return r;
}

/**
 * Cierra una sesión: regula cada cadena y avanza el turno de la rotación.
 * sesion = { fecha, tipo, ejercicios: [{ cadena, paso, modo, series: [...], sensacion }] }
 * Devuelve { estado, cambios: [{ cadena, nombre, tipo, texto }] }.
 * Las figuras se calculan al final, porque su siguiente paso puede depender de lo que hayan subido hoy las cadenas.
 */
export function cerrarSesion(cat, estado, sesion) {
  const cadenas = { ...estado.cadenas };
  const cambios = [];
  const logros = { ...estado.logros };
  const esFigura = e => !!figura(cat, e.cadena);
  for (const e of [...sesion.ejercicios.filter(x => !esFigura(x)), ...sesion.ejercicios.filter(esFigura)]) {
    let r = regular(cat, e.cadena, cadenas[e.cadena], { ...e, ...(sesion.deficit && { deficit: true }), ...(sesion.corta && { corta: true }) });
    if (r.cambio && esFigura(e)) r = regularFigura(cat, cadenas, e, r, sesion.fecha);
    cadenas[e.cadena] = r.cadena;
    if (r.cambio) cambios.push({ cadena: e.cadena, nombre: e.nombre, ...r.cambio });
    if (r.cambio && esFigura(e) && !logros[e.cadena] && figuraHecha(cat, estado.config.equipo, e)) {
      logros[e.cadena] = sesion.fecha;
      const nombre = figura(cat, e.cadena).nombre;
      cambios.unshift({ cadena: e.cadena, nombre, tipo: "logro", texto: `¡Figura conseguida! Ya haces ${nombre}.` });
    }
  }
  // Si se aplazó pierna, sigue pendiente y la que se ha hecho hoy no se repite después
  const aplazada = aplazaPierna(estado, sesion.fecha) && sesion.tipo !== "pierna";
  const turnos = aplazada ? { turno: estado.turno, adelantada: estado.turno + 1 }
    : { turno: turnoSiguiente(estado), adelantada: null };
  return { estado: { ...estado, cadenas, logros, ...turnos, sinPierna: null, aviso: null }, cambios };
}

/**
 * Frena la subida de una figura. Se queda en el paso actual, arriba del rango, si falta base para el siguiente o,
 * en las que tienen `ritmo` (brazos rectos), si aún no ha hecho ahí las sesiones y los días mínimos.
 * Las primeras pruebas quedan libres, para que quien ya tiene nivel llegue a su paso.
 * Lleva la cuenta en la cadena: `sesiones` hechas en el paso (sin contar pruebas) y `subio`, la fecha de la última subida.
 */
function regularFigura(cat, cadenas, e, r, fecha) {
  const s = cadenas[e.cadena], antes = e.paso ?? s.paso, { ritmo } = figura(cat, e.cadena);
  const libre = primeraColocacion(s);
  const hechas = (s.sesiones || 0) + (e.modo === "prueba" || s.calibrar ? 0 : 1);
  const contar = extra => ({ ...r, cadena: { ...r.cadena, ...extra } });
  if (r.cadena.paso === antes) return contar({ sesiones: hechas });
  if (r.cadena.paso < antes) return libre ? r : contar({ sesiones: 0 });

  const p = paso(cat, e.cadena, antes), destino = paso(cat, e.cadena, r.cadena.paso);
  const espera = motivo => ({
    cadena: { ...r.cadena, paso: antes, objetivo: p.rango[1], calibrar: false, mejor: Math.max(...nums(e.series)), sesiones: hechas },
    cambio: { tipo: "espera", texto: `Paso superado. ${motivo} Mientras, mantienes ${fmt(e.normales || e.previstas || SERIES, p.rango[1], p.unidad)}.` }
  });
  const falta = pideFalta(cat, cadenas, destino);
  if (falta.length) return espera(`Para ${destino.nombre} te falta base: llega a ${falta.map(f => `${f.pasoNombre} (${f.nombre.toLowerCase()})`).join(" y ")}.`);
  if (libre) return r;
  if (ritmo) {
    const quedan = ritmo - hechas, desde = s.subio && sumarDias(s.subio, DIAS_ENTRE_PASOS);
    if (quedan > 0) return espera(`Codos y hombros se adaptan más despacio que los músculos: ${quedan === 1 ? "1 sesión más" : `${quedan} sesiones más`} aquí antes de ${destino.nombre}.`);
    if (desde && fecha < desde) return espera(`Codos y hombros se adaptan más despacio que los músculos: al menos una semana en cada paso antes de ${destino.nombre}.`);
  }
  return contar({ sesiones: 0, subio: fecha });
}

/** Último paso, al menos el mínimo del rango y con la figura de verdad, no con un ejercicio sustituto. */
function figuraHecha(cat, equipo, e) {
  const pasos = figura(cat, e.cadena).pasos, p = pasos[pasos.length - 1];
  return pasos[e.paso] === p && Math.max(0, ...nums(e.series)) >= p.rango[0] && !variante(p, equipo).sustituto;
}

/* ---------- Pausas y semanas malas ---------- */
export const DIAS_PAUSA = 10;        // sin entrenar: se vuelve con una sesión suave por cadena
export const DIAS_PAUSA_LARGA = 21;  // sin entrenar: se vuelve a medir el nivel

const costo = e => e.sensacion === "duro" || nums(e.series).reduce((a, b) => a + b, 0) < 0.85 * e.objetivo * (e.previstas || SERIES);

/**
 * Mira el historial y, si vienes de una pausa o de una semana mala, recalcula el plan. No borra ni baja pasos.
 * Devuelve { estado, cambia }. El estado nuevo lleva `aviso` { tipo, texto, antes } para explicarlo y poder deshacerlo.
 * Cada pausa o semana mala se trata una sola vez (`ajustado`).
 */
export function revisar(cat, estado, sesiones, fecha) {
  const nada = { estado, cambia: false };
  if (!sesiones.length) return nada;
  const ultima = sesiones.reduce((m, s) => (s.fecha > m ? s.fecha : m), "");
  const dias = Math.round((deISO(fecha) - deISO(ultima)) / 864e5);
  const aplicar = (tipo, texto, cambio) => {
    const clave = `${tipo}:${ultima}`;
    if (estado.ajustado?.clave === clave) return nada;
    const antes = { ...estado.cadenas, ...estado.aviso?.antes };
    const cadenas = Object.fromEntries(Object.entries(antes).map(([id, s]) => [id, s.calibrar ? s : { ...s, fallos: 0, sinMejora: 0, ...cambio }]));
    return { estado: { ...estado, cadenas, ajustado: { clave, fecha }, aviso: { tipo, texto, antes } }, cambia: true };
  };

  if (dias >= DIAS_PAUSA_LARGA)
    return aplicar("pausa_larga", `Llevas ${dias} días sin entrenar. Conservas tus pasos, pero primero mides otra vez tu nivel con una prueba.`, { calibrar: true, descarga: false });
  if (dias >= DIAS_PAUSA)
    return aplicar("pausa", `Llevas ${dias} días sin entrenar. Vuelves suave: 2 series al 70 % en cada cadena. Después sigues donde estabas.`, { descarga: true });

  // Semana mala: en los últimos 7 días, 2 o más sesiones y la mayoría de los ejercicios en duro o sin llegar
  const desde = sumarDias(fecha, -6);
  const semana = sesiones.filter(s => !s.corta && s.fecha >= desde && s.fecha <= fecha && !(estado.ajustado && s.fecha <= estado.ajustado.fecha));
  const hechos = semana.flatMap(s => s.ejercicios).filter(e => e.modo === "normal" && nums(e.series).length);
  if (semana.length >= 2 && hechos.length >= 4 && hechos.filter(costo).length >= 0.6 * hechos.length)
    return aplicar("semana_mala", "Esta semana ha costado casi todo. Lo próximo es suave: 2 series al 70 % en cada cadena. Después sigues donde estabas.", { descarga: true });
  return nada;
}

/** Deshace el último ajuste: el plan vuelve a ser el que era. */
export function deshacerAjuste(estado) {
  return estado.aviso ? { ...estado, cadenas: { ...estado.cadenas, ...estado.aviso.antes }, aviso: null } : estado;
}

/* ---------- Historial de una cadena ---------- */
/**
 * Un punto por sesión, de la más antigua a la más nueva. `nivel` permite comparar pasos con unidades distintas:
 * paso (desde 0) + parte del estándar de subida conseguida (de 0 a 1). Así, 2,5 es estar a mitad del tercer paso.
 */
export function historial(cat, sesiones, cadenaId) {
  return sesiones.flatMap(s => s.ejercicios.filter(e => e.cadena === cadenaId && nums(e.series).length).map(e => {
    const p = paso(cat, cadenaId, e.paso), mejor = Math.max(...nums(e.series));
    return { id: s.id, fecha: s.fecha, paso: e.paso, nombre: e.nombre, unidad: p.unidad, series: nums(e.series), mejor,
             modo: e.modo, sensacion: e.sensacion, camara: e.camara, nivel: e.paso + Math.min(1, mejor / p.rango[1]) };
  })).sort((a, b) => (a.fecha === b.fecha ? (a.id < b.id ? -1 : 1) : a.fecha < b.fecha ? -1 : 1));
}

/* ---------- Contrato de datos (ver docs/contrato.md) ---------- */
const GRUPOS = { tiron_v: ["espalda", "biceps"], tiron_h: ["espalda", "biceps"], empuje: ["pecho", "triceps", "hombro"],
                 fondos: ["triceps", "pecho", "hombro"], pierna: ["pierna"], bisagra: ["pierna"], core: ["core"],
                 muscle_up: ["espalda", "biceps", "triceps", "pecho"], front_lever: ["espalda", "core"], back_lever: ["espalda", "hombro", "core"],
                 planche: ["hombro", "pecho", "core"], bandera: ["espalda", "hombro", "core"], handstand: ["hombro", "core"],
                 hspu: ["hombro", "triceps", "core"], v_sit: ["core", "triceps"] };

export const gruposDe = cadenas => [...new Set(cadenas.flatMap(c => GRUPOS[c] || []))];

/** Resumen de carga de una sesión registrada, en el formato dominada.carga.v1 */
export function cargaDelDia(sesion) {
  const hechos = sesion.ejercicios.filter(e => nums(e.series).length);
  const seriesEfectivas = hechos.reduce((a, e) => a + nums(e.series).filter(x => x > 0).length, 0);
  const duros = hechos.filter(e => e.sensacion === "duro" || e.modo === "prueba").length;
  const suave = hechos.length && hechos.every(e => e.modo === "descarga" || e.sensacion === "facil");
  return {
    fecha: sesion.fecha,
    origen: "dominada",
    tipo: "fuerza",
    sesion: sesion.tipo,
    estado: "realizada",
    grupos: gruposDe(hechos.map(e => e.cadena)),
    seriesEfectivas,
    intensidad: duros * 2 >= hechos.length && hechos.length ? "dura" : suave ? "suave" : "media",
    piernaDura: hechos.some(e => PIERNA.includes(e.cadena) && (e.sensacion === "duro" || e.modo === "prueba"))
  };
}
