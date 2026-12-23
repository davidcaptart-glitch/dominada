/* Dominada · figura animada de cada ejercicio. Sin DOM: devuelve un SVG que se mueve solo.
   Cada postura son ángulos (0 = derecha, 90 = abajo) y el cuerpo se construye desde el punto que no se mueve.
   Es un esquema del recorrido, no una medida exacta. */

const LARGO = { t: 30, b: 16, a: 15, m: 22, p: 22 };
const SUELO = 120;
const va = (p, g, l) => [p[0] + l * Math.cos(g * Math.PI / 180), p[1] + l * Math.sin(g * Math.PI / 180)];
/** tronco (de cadera a hombro), brazo, antebrazo, muslo, pierna; y si hacen falta, hacia dónde queda la cabeza (h), la otra pierna (m2, p2) y el otro brazo (b2, a2) */
const q = (t, b, a, m, p, otra = {}) => ({ t, b, a, m, p, ...otra });

/** Todas las articulaciones de una postura, con `punto` en (x, y). */
function cuerpo(o, punto, x, y) {
  const c0 = [0, 0], j = { cadera: c0, hombro: va(c0, o.t, LARGO.t) };
  j.cabeza = va(j.hombro, o.h ?? o.t, 13);
  j.codo = va(j.hombro, o.b, LARGO.b); j.mano = va(j.codo, o.a, LARGO.a);
  j.rodilla = va(c0, o.m, LARGO.m); j.pie = va(j.rodilla, o.p, LARGO.p);
  if (o.m2 !== undefined) { j.rodilla2 = va(c0, o.m2, LARGO.m); j.pie2 = va(j.rodilla2, o.p2, LARGO.p); }
  if (o.b2 !== undefined) { j.codo2 = va(j.hombro, o.b2, LARGO.b); j.mano2 = va(j.codo2, o.a2, LARGO.a); }
  const [dx, dy] = [x - j[punto][0], y - j[punto][1]];
  return Object.fromEntries(Object.entries(j).map(([k, [a, b]]) => [k, [a + dx, b + dy]]));
}

/* ---------- Posturas ---------- */
const colgado = q(-90, -90, -90, 92, 95), arriba = q(-84, 62, -100, 95, 115);
const tabla = q(-25, 90, 90, 155, 155), abajo = q(-6, 217, 75, 174, 174);
const deLado = q(192, 90, 180, 12, 12), hollow = m => q(200, -60, -60, m, m);
const pino = (m, p = m) => q(90, 90, 90, m, p);
const palanca = (m, p, m2, p2) => q(180, -60, -60, m, p, m2 === undefined ? {} : { m2, p2 });
const plancha = (t, m, p, m2, p2) => q(t, 108, 108, m, p, m2 === undefined ? {} : { m2, p2 });
const ensilla = { silla: [18, 98] };

/* Cada dibujo: [posturas, punto fijo, x, y, entorno] */
const D = {
  // Tirón
  colgado: [[colgado], "mano", 65, 14, { barra: 1 }],
  colgadoActivo: [[colgado, q(-90, -74, -106, 92, 95)], "mano", 65, 14, { barra: 1 }],
  dominada: [[colgado, arriba], "mano", 65, 14, { barra: 1 }],
  dominadaL: [[q(-88, -90, -90, 0, 0), q(-78, 62, -100, 0, 0)], "mano", 55, 14, { barra: 1 }],
  dominadaUna: [[q(-90, -90, -90, 92, 95, { b2: 95, a2: 80 }), q(-84, 62, -100, 95, 115, { b2: 95, a2: 70 })], "mano", 65, 14, { barra: 1 }],
  dominadaPecho: [[colgado, q(-66, 105, -85, 100, 118)], "mano", 65, 14, { barra: 1 }],
  dominadaArquero: { puntos: [[[65, 60], [65, 90], [45, 38], [30, 14], [85, 38], [100, 14], [62, 104], [62, 122], [68, 104], [68, 122]], [[42, 28], [50, 57], [30, 34], [30, 14], [70, 20], [100, 14], [50, 78], [54, 99], [56, 77], [60, 98]]], entorno: { barraLarga: 14 } },
  jalon: [[q(-90, -70, -80, 78, 170), q(-86, 70, -95, 78, 170)], "cadera", 60, 100, { suelo: 1, cuerda: [74, 0] }],
  jalonEscapula: [[q(-90, -72, -72, 78, 170), q(-90, -58, -86, 78, 170)], "cadera", 60, 100, { suelo: 1, cuerda: [74, 0] }],
  remoEscapula: [[q(188, -90, -90, 8, 8), q(191, -74, -106, 11, 11)], "mano", 45, 77, { suelo: 1, barra: 1 }],
  jalonRecto: [[q(-80, -40, -40, 90, 90), q(-75, 70, 70, 90, 90)], "pie", 50, SUELO, { suelo: 1, cuerda: [112, 6] }],
  remo: [[q(188, -90, -90, 8, 8), q(209, 60, -100, 29, 29)], "mano", 45, 77, { suelo: 1, barra: 1 }],
  remoRodillas: [[q(180, -90, -90, 2, 90), q(205, 60, -100, 22, 90)], "mano", 45, 69, { suelo: 1, barra: 1 }],
  remoPies: [[q(180, -90, -90, 0, 0), q(200, 60, -100, 20, 20)], "mano", 38, 64, { suelo: 1, barra: 1, silla: [108, 98] }],
  remoUna: [[q(188, -90, -90, 8, 8, { b2: 20, a2: 5 }), q(209, 60, -100, 29, 29, { b2: 40, a2: 20 })], "mano", 45, 77, { suelo: 1, barra: 1 }],
  remoL: [[q(235, -90, -90, 0, 0), q(232, 60, -100, 0, 0)], "mano", 40, 60, { suelo: 1, barra: 1 }],
  remoToalla: [[q(-120, 0, 0, 60, 60), q(-100, 130, -8, 80, 80)], "pie", 78, SUELO, { suelo: 1, cuerda: [98, 56], pared: 98 }],
  isometrico: [[q(-103, 100, -8, 77, 77)], "pie", 72, SUELO, { suelo: 1, cuerda: [98, 60], pared: 98 }],
  // Empuje
  pared: [[q(-75, 0, 0, 105, 105), q(-62, 62, -58, 118, 118)], "pie", 58, SUELO, { suelo: 1, pared: 109 }],
  inclinada: [[q(-49, 90, 90, 131, 131), q(-27, 217, 75, 153, 153)], "mano", 84, 95, { suelo: 1, mesa: [78, 95] }],
  inclinadaUna: [[q(-49, 90, 90, 131, 131, { b2: 150, a2: 215 }), q(-27, 217, 75, 153, 153, { b2: 170, a2: 215 })], "mano", 84, 95, { suelo: 1, mesa: [78, 95] }],
  rodillas: [[q(-37, 90, 90, 143, 195), q(-9, 217, 75, 171, 200)], "mano", 88, SUELO, { suelo: 1 }],
  flexion: [[tabla, abajo], "mano", 88, SUELO, { suelo: 1 }],
  flexionUna: [[{ ...tabla, b2: 170, a2: 215 }, { ...abajo, b2: 190, a2: 215 }], "mano", 88, SUELO, { suelo: 1 }],
  flexionArquero: [[{ ...tabla, b2: 55, a2: 55 }, { ...abajo, b2: 20, a2: 20 }], "mano", 82, SUELO, { suelo: 1 }],
  declinada: [[q(-7, 90, 90, 173, 173), q(11, 217, 75, 191, 191)], "mano", 94, SUELO, { suelo: 1, silla: [22, 98] }],
  pseudo: [[q(-23, 108, 108, 157, 157), q(-6, 205, 88, 174, 174)], "mano", 78, SUELO, { suelo: 1 }],
  escapula: [[tabla, q(-21, 104, 76, 159, 159)], "mano", 88, SUELO, { suelo: 1 }],
  // Fondos
  banco: [[q(-100, 90, 90, 43, 43), q(-95, 200, 80, 10, 10)], "mano", 45, 92, { suelo: 1, silla: [36, 92] }],
  bancoRodillas: [[q(-100, 90, 90, 10, 90), q(-95, 200, 80, -35, 90)], "mano", 45, 92, { suelo: 1, silla: [36, 92] }],
  apoyo: [[q(-90, 90, 90, 90, 95)], "mano", 62, 58, { suelo: 1, paralelas: 58 }],
  fondos: [[q(-88, 90, 90, 80, 140), q(-68, 200, 80, 95, 150)], "mano", 58, 60, { suelo: 1, paralelas: 60 }],
  // Pierna
  sentadilla: [[q(-90, 90, 90, 90, 90), q(-58, 12, 0, 4, 116)], "pie", 58, SUELO, { suelo: 1 }],
  media: [[q(-90, 90, 90, 90, 90), q(-68, 20, 5, 45, 112)], "pie", 58, SUELO, { suelo: 1 }],
  sentadillaAsistida: [[q(-90, 20, 0, 90, 90), q(-80, -20, -20, 4, 110)], "pie", 58, SUELO, { suelo: 1, pared: 92 }],
  zancada: [[q(-90, 90, 90, 90, 90, { m2: 90, p2: 90 }), q(-88, 90, 90, 14, 92, { m2: 100, p2: 170 })], "pie", 72, SUELO, { suelo: 1 }],
  bulgara: [[q(-88, 90, 90, 82, 95, { m2: 115, p2: 175 }), q(-78, 90, 90, 12, 100, { m2: 105, p2: 205 })], "pie", 74, SUELO, { suelo: 1, silla: [24, 97] }],
  pistol: [[q(-90, 60, 10, 90, 90, { m2: 55, p2: 45 }), q(-55, 8, 0, -8, 118, { m2: -6, p2: -4 })], "pie", 52, SUELO, { suelo: 1 }],
  pistolCaja: [[q(-90, 60, 10, 90, 90, { m2: 55, p2: 45 }), q(-65, 8, 0, 8, 112, { m2: 5, p2: 5 })], "pie", 62, SUELO, { suelo: 1, silla: [32, 98] }],
  pistolAsistida: [[q(-90, 20, 0, 90, 90, { m2: 55, p2: 45 }), q(-72, -25, -25, -8, 112, { m2: -6, p2: -4 })], "pie", 50, SUELO, { suelo: 1, pared: 86 }],
  shrimp: [[q(-90, 90, 90, 90, 90, { m2: 95, p2: 250 }), q(-55, 20, 5, 6, 116, { m2: 95, p2: 200 })], "pie", 62, SUELO, { suelo: 1 }],
  // Isquios y glúteo
  puente: [[q(180, 5, 5, -48, 88, { h: 180 }), q(152, 5, 5, -16, 88, { h: 180 })], "hombro", 34, 114, { suelo: 1}],
  puenteUna: [[q(180, 5, 5, -48, 88, { m2: -48, p2: -48, h: 180 }), q(152, 5, 5, -16, 88, { m2: -22, p2: -22, h: 180 })], "hombro", 34, 114, { suelo: 1 }],
  puenteSilla: [[q(180, 5, 5, -50, 15, { m2: -70, p2: -60, h: 180 }), q(148, 5, 5, -22, 18, { m2: -45, p2: -45, h: 180 })], "hombro", 30, 114, { suelo: 1, silla: [104, 101] }],
  pesoMuerto: [[q(-90, 90, 90, 90, 90, { m2: 92, p2: 92 }), q(-8, 90, 90, 86, 94, { m2: 176, p2: 178 })], "pie", 62, SUELO, { suelo: 1 }],
  curl: [[q(152, 5, 5, -16, 88, { h: 180 }), q(168, 5, 5, 6, 10, { h: 180 })], "hombro", 30, 114, { suelo: 1 }],
  curlUna: [[q(152, 5, 5, -16, 88, { m2: -35, p2: -35, h: 180 }), q(168, 5, 5, 6, 10, { m2: -30, p2: -30, h: 180 })], "hombro", 30, 114, { suelo: 1 }],
  nordico: [[q(-90, 60, 0, 90, 180), q(-28, 50, 30, 152, 180)], "rodilla", 48, 117, { suelo: 1, tope: [27, 112] }],
  // Core
  plancha: [[q(-12, 90, 0, 168, 168)], "codo", 88, 119, { suelo: 1 }],
  hollowEncogido: [[q(202, 10, 0, -70, 20)], "cadera", 62, 115, { suelo: 1 }],
  hollow: [[q(202, 200, 195, -15, -15)], "cadera", 66, 115, { suelo: 1 }],
  hollowSemi: [[q(202, 25, 10, -50, -5)], "cadera", 62, 115, { suelo: 1 }],
  hollowManos: [[q(202, 25, 10, -15, -15)], "cadera", 62, 115, { suelo: 1 }],
  hollowUna: [[q(202, 25, 10, -15, -15, { m2: -70, p2: 20 })], "cadera", 62, 115, { suelo: 1 }],
  rodillasPecho: [[colgado, q(-85, -90, -90, -25, 75)], "mano", 60, 14, { barra: 1 }],
  rodillasParalelas: [[q(-90, 90, 90, 90, 95), q(-90, 90, 90, -25, 80)], "mano", 58, 58, { suelo: 1, paralelas: 58 }],
  rodillasTumbado: [[q(180, 5, 5, 0, 0), q(180, 5, 5, -115, 0)], "hombro", 34, 115, { suelo: 1 }],
  lsitEncogido: [[q(-92, 90, 90, -28, 100)], "mano", 52, 98, { suelo: 1, paralelas: 98 }],
  lsitUna: [[q(-94, 90, 90, -28, 100, { m2: 0, p2: 0 })], "mano", 48, 98, { suelo: 1, paralelas: 98 }],
  lsit: [[q(-96, 90, 90, 0, 0)], "mano", 48, 98, { suelo: 1, paralelas: 98 }],
  piesBarra: [[colgado, q(-55, -100, -100, -100, -108)], "mano", 62, 14, { barra: 1 }],
  vela: [[q(180, 5, 5, 0, 0, { h: 180 }), q(100, 5, 5, -82, -85, { h: 180 })], "hombro", 34, 115, { suelo: 1 }],
  dragon: [[q(105, 200, 200, -75, -75, { h: 180 }), q(165, 200, 200, -12, -12, { h: 180 })], "hombro", 42, 108, { suelo: 1, tope: [12, 100] }],
  // Muscle-up
  muscleup: [[q(-86, -90, -90, 20, 150), q(-62, 100, -88, 80, 140), q(-60, 215, 70, 85, 140), q(-86, 90, 90, 90, 95)], "mano", 62, 46, { barra: 1 }],
  transicion: [[q(-62, 100, -88, 80, 100), q(-60, 215, 70, 90, 100), q(-86, 90, 90, 90, 95)], "mano", 62, 56, { suelo: 1, barra: 1 }],
  // Front y back lever
  flExtendido: [[palanca(0, 0)], "mano", 58, 30, { barra: 1 }],
  flEncogido: [[palanca(-125, 20)], "mano", 72, 40, { barra: 1 }],
  flAvanzado: [[palanca(-88, 5)], "mano", 68, 40, { barra: 1 }],
  flUna: [[palanca(0, 0, -115, 15)], "mano", 58, 36, { barra: 1 }],
  flAbierto: [[palanca(-14, -14, 14, 14)], "mano", 58, 30, { barra: 1 }],
  flEscapula: [[colgado, q(-118, -80, -80, 68, 72)], "mano", 72, 14, { barra: 1 }],
  blEncogido: [[palanca(75, 200)], "mano", 72, 30, { barra: 1 }],
  blAvanzado: [[palanca(88, 175)], "mano", 72, 30, { barra: 1 }],
  extension: [[q(-105, 150, 130, -40, 62), q(-125, 172, 160, -45, 55)], "cadera", 62, 115, { suelo: 1 }],
  german: [[q(-118, -128, -110, 25, 92)], "mano", 40, 42, { suelo: 1, barra: 1 }],
  skinCat: [[q(-90, -90, -90, -40, 85), q(95, -90, -90, 125, -20), q(225, -110, -100, 130, 220)], "mano", 65, 36, { barra: 1 }],
  planchaInversa: [[q(202, 95, 85, 22, 22)], "mano", 38, SUELO, { suelo: 1 }],
  planchaInversaSube: [[q(-120, 100, 85, 12, 12), q(202, 95, 85, 22, 22)], "mano", 38, SUELO, { suelo: 1 }],
  planchaInversaRodillas: [[q(180, 95, 85, 0, 90)], "mano", 36, SUELO, { suelo: 1 }],
  planchaInversaSilla: [[q(186, 95, 85, 6, 6)], "mano", 32, SUELO, { suelo: 1, silla: [106, 99] }],
  planchaInversaUna: [[q(186, 95, 85, 6, 6, { m2: -30, p2: -30 })], "mano", 32, SUELO, { suelo: 1, silla: [106, 99] }],
  // Planche
  inclinacion: [[tabla, q(-21, 112, 112, 159, 159)], "mano", 80, SUELO, { suelo: 1 }],
  rana: [[q(18, 118, 80, 45, 190)], "mano", 82, SUELO, { suelo: 1 }],
  plEncogida: [[plancha(5, 40, 195)], "mano", 72, SUELO, { suelo: 1 }],
  plAvanzada: [[plancha(0, 88, 180)], "mano", 80, SUELO, { suelo: 1 }],
  plAbierta: [[plancha(0, 168, 168, 192, 192)], "mano", 92, SUELO, { suelo: 1 }],
  planche: [[plancha(0, 180, 180)], "mano", 92, SUELO, { suelo: 1 }],
  // Bandera
  lateral: [[deLado], "codo", 34, 119, { suelo: 1 }],
  lateralEstrella: [[{ ...deLado, m2: -18, p2: -18, b2: -88, a2: -88 }], "codo", 34, 119, { suelo: 1 }],
  lateralSube: [[q(180, 90, 180, 25, 12), deLado], "codo", 34, 119, { suelo: 1 }],
  lateralSilla: [[q(182, 90, 180, 2, 2)], "codo", 30, 119, { suelo: 1, silla: [98, 105] }],
  lateralSillaUna: [[q(182, 90, 180, 2, 2, { m2: -28, p2: -28 })], "codo", 30, 119, { suelo: 1, silla: [98, 105] }],
  lateralMano: [[q(186, 90, 90, 6, 6)], "mano", 28, SUELO, { suelo: 1, silla: [100, 97] }],
  lateralManoUna: [[q(186, 90, 90, 6, 6, { m2: -25, p2: -25 })], "mano", 28, SUELO, { suelo: 1, silla: [100, 97] }],
  banderaApoyo: [[q(215, 218, 218, 60, 75, { b2: 142, a2: 142 })], "hombro", 46, 62, { suelo: 1, poste: 21 }],
  banderaEncogida: [[q(180, 218, 218, 75, 190, { b2: 142, a2: 142 })], "hombro", 46, 62, { suelo: 1, poste: 21 }],
  banderaBaja: [[q(130, 218, 218, -50, -50, { b2: 142, a2: 142 }), q(180, 218, 218, 0, 0, { b2: 142, a2: 142 })], "hombro", 42, 72, { suelo: 1, poste: 17 }],
  banderaAbierta: [[q(180, 218, 218, -14, -14, { b2: 142, a2: 142, m2: 14, p2: 14 })], "hombro", 42, 66, { suelo: 1, poste: 17 }],
  bandera: [[q(180, 218, 218, 0, 0, { b2: 142, a2: 142 })], "hombro", 42, 66, { suelo: 1, poste: 17 }],
  // Pino
  pica: [[q(30, 78, 78, 96, 96)], "mano", 88, SUELO, { suelo: 1 }],
  picaFlexion: [[q(26.8, 75, 75, 99.4, 99.4), q(44, 150.4, 37.4, 120.7, 120.7)], "mano", 84, SUELO, { suelo: 1 }],
  picaElevada: [[q(68.9, 86.3, 86.3, 131.6, 131.6), q(81.1, 152.8, 35.4, 153.5, 153.5)], "mano", 80, SUELO, { suelo: 1, silla: [32, 96] }],
  pinoFlexion: [[q(94, 90, 90, -86, -86), q(94, 150, 30, -86, -86)], "mano", 62, SUELO, { suelo: 1, pared: 72 }],
  pinoCorta: [[q(94, 90, 90, -86, -86), q(94, 128, 52, -86, -86)], "mano", 62, SUELO, { suelo: 1, pared: 72 }],
  sentadoEleva: [[q(-58, 67, 67, 0, 0), q(-58, 67, 67, -20, -20)], "cadera", 50, 116, { suelo: 1 }],
  sentadoArriba: [[q(-56, 67, 67, -20, -20)], "cadera", 50, 116, { suelo: 1 }],
  vEncogido: [[q(-122, 70, 70, -80, 15)], "mano", 48, SUELO, { suelo: 1 }],
  vAlto: [[q(-112, 78, 78, -18, -18)], "mano", 44, SUELO, { suelo: 1 }],
  vMedio: [[q(-138, 72, 72, -45, -45)], "mano", 48, SUELO, { suelo: 1 }],
  vSit: [[q(-150, 75, 75, -72, -72)], "mano", 56, SUELO, { suelo: 1 }],
  pinoL: [[pino(180)], "mano", 82, SUELO, { suelo: 1, pared: 38 }],
  pinoPared: [[q(94, 90, 90, -86, -86)], "mano", 62, SUELO, { suelo: 1, pared: 72 }],
  pinoToques: [[{ ...q(94, 90, 90, -86, -86), b2: 90, a2: 90 }, { ...q(94, 90, 90, -86, -86), b2: 170, a2: 10 }], "mano", 62, SUELO, { suelo: 1, pared: 72 }],
  pinoDespega: [[{ ...pino(-88), m2: -80, p2: -80 }, { ...pino(-90), m2: -92, p2: -92 }], "mano", 58, SUELO, { suelo: 1, pared: 70 }],
  pino: [[pino(-90)], "mano", 65, SUELO, { suelo: 1 }],
  // Calentamiento
  marcha: [[q(-90, 60, 0, 0, 90, { m2: 90, p2: 90, b2: 120, a2: 60 }), q(-90, 120, 60, 90, 90, { m2: 0, p2: 90, b2: 60, a2: 0 })], "cadera", 62, 76, { suelo: 1 }],
  cuatroPatas: [[q(-8, 90, 90, 90, 180), q(-8, 70, 70, 118, 180)], "mano", 84, SUELO, { suelo: 1 }],
  circulos: [[q(-90, 90, 90, 90, 90), q(-90, 0, 0, 90, 90), q(-90, -90, -90, 90, 90), q(-90, -180, -180, 90, 90), q(-90, -270, -270, 90, 90)], "pie", 62, SUELO, { suelo: 1 }],
  toalla: [[q(-90, 60, 60, 90, 90), q(-90, -90, -90, 90, 90), q(-90, -215, -215, 90, 90)], "pie", 62, SUELO, { suelo: 1 }],
  bicho: [[q(180, -90, -90, -90, 0, { b2: -90, a2: -90, m2: -90, p2: 0 }), q(180, -170, -170, -8, -4, { b2: -90, a2: -90, m2: -90, p2: 0 })], "hombro", 48, 115, { suelo: 1 }],
  rodillaPared: [[q(-90, 90, 90, 70, 100, { m2: 105, p2: 110 }), q(-88, 60, 20, 40, 122, { m2: 125, p2: 135 })], "pie", 78, SUELO, { suelo: 1, pared: 98 }],
  balanceo: [[q(-90, -10, -10, 90, 90, { m2: 45, p2: 40 }), q(-86, -10, -10, 90, 90, { m2: 130, p2: 140 })], "pie", 58, SUELO, { suelo: 1, pared: 88 }],
  bisagra: [[q(-90, 110, 70, 90, 90), q(-18, 150, 60, 72, 98)], "pie", 58, SUELO, { suelo: 1 }]
};

/* ---------- Qué dibujo toca ---------- */
const PASO = {};
for (const [nombre, pasos] of Object.entries({
  colgado: "dead_hang", colgadoActivo: "active_hang escapulares", dominada: "supinas_asistidas supinas neutras pronas", dominadaPecho: "pecho_barra mu_explosivas",
  dominadaL: "lsit_pull", dominadaArquero: "archer typewriter", dominadaUna: "una_mano_asistida una_mano",
  remo: "remo_inclinado australiano remo_arquero mu_remo_explosivo", remoRodillas: "australiano_rodillas", remoPies: "australiano_elevado", remoUna: "remo_una_mano_asistido remo_una_mano",
  pared: "flex_pared", inclinada: "flex_inclinadas", inclinadaUna: "una_mano_inclinada", rodillas: "flex_rodillas", flexion: "flexiones flex_diamante", flexionUna: "flex_una_mano",
  flexionArquero: "flex_arquero", declinada: "flex_declinadas", pseudo: "pseudo_planche",
  bancoRodillas: "banco_rodillas", banco: "banco", apoyo: "apoyo_paralelas apoyo_anillas", fondos: "negativas_fondos fondos fondos_pausa fondos_anillas",
  sentadillaAsistida: "sentadilla_asistida", sentadilla: "sentadilla sentadilla_profunda", zancada: "zancada_atras", bulgara: "bulgara", pistolCaja: "pistol_caja", pistolAsistida: "pistol_asistida", pistol: "pistol", shrimp: "shrimp",
  puente: "puente", puenteUna: "puente_una", puenteSilla: "puente_silla", pesoMuerto: "peso_muerto_una", curl: "curl_negativo curl_deslizante", curlUna: "curl_una", nordico: "nordico_negativo nordico",
  plancha: "plancha", hollowEncogido: "hollow_tuck", hollow: "hollow", rodillasPecho: "elev_rodillas", lsitEncogido: "tuck_lsit", lsitUna: "lsit_una_pierna", lsit: "lsit", piesBarra: "toes_bar", dragon: "dragon_negativa dragon_flag",
  transicion: "mu_transicion", muscleup: "mu_negativo mu_asistido mu_completo",
  jalonRecto: "fl_brazos_rectos", flEncogido: "fl_tuck", flAvanzado: "fl_tuck_av", flUna: "fl_una_pierna", flAbierto: "fl_straddle", flExtendido: "fl_completo bl_completo",
  extension: "bl_extension", german: "bl_german", skinCat: "bl_skin_cat", blEncogido: "bl_tuck", blAvanzado: "bl_tuck_av",
  inclinacion: "pl_inclinacion", rana: "pl_rana", plEncogida: "pl_tuck", plAvanzada: "pl_tuck_av", plAbierta: "pl_straddle", planche: "pl_completa",
  lateral: "ba_lateral", lateralEstrella: "ba_lateral_estrella", banderaApoyo: "ba_apoyo", banderaEncogida: "ba_tuck", banderaBaja: "ba_negativa", banderaAbierta: "ba_straddle", bandera: "ba_completa",
  pica: "hs_pica hspu_base", pinoL: "hs_l_pared", pinoPared: "hs_pared hspu_aguante", pinoToques: "hs_toques", pinoDespega: "hs_despegues", pino: "hs_libre",
  picaFlexion: "hspu_pica", picaElevada: "hspu_pica_elevada", pinoCorta: "hspu_parcial", pinoFlexion: "hspu_negativa hspu_completa",
  sentadoEleva: "vs_elevaciones", sentadoArriba: "vs_compresion", vEncogido: "vs_encogido", vAlto: "vs_l_alto", vMedio: "vs_medio", vSit: "vs_completo",
  marcha: "marcha", cuatroPatas: "munecas_suelo", escapula: "flex_escapular", circulos: "circulos_brazos", toalla: "toalla", bicho: "bicho_muerto", media: "medias_sentadillas", rodillaPared: "rodilla_pared", balanceo: "balanceo_pierna", bisagra: "buenos_dias"
})) for (const p of pasos.split(" ")) PASO[p] = nombre;
PASO.bl_straddle = "flAbierto";

/* Variantes que son otro movimiento: manda la primera que encaje con el nombre */
const VARIANTE = [
  [/arrastre|rusos/i, null],   // sin dibujo: mejor ninguno que uno parecido
  [/hollow encogido/i, "hollowEncogido"], [/hollow semi/i, "hollowSemi"], [/hollow a una/i, "hollowUna"], [/hollow.*(suelo|tirando)/i, "hollowManos"], [/hollow/i, "hollow"],
  [/remo escapular/i, "remoEscapula"], [/jal[oó]n escapular|depresi/i, "jalonEscapula"], [/isom[eé]trico/i, "isometrico"], [/toalla en el marco|altura del pecho/i, "remoToalla"], [/brazos rectos$/i, "jalonRecto"], [/jal[oó]n/i, "jalon"],
  [/inclin[aá]ndote hacia atr/i, "flEscapula"], [/una mano (bajo mesa|con pies)|una anilla(?!.*dominada)/i, "remoUna"], [/remo.*en L/i, "remoL"], [/remo.*rodillas dobladas/i, "remoRodillas"], [/remo.*pies (elevados|en una silla)/i, "remoPies"], [/remo/i, "remo"],
  [/rodillas en paralelas/i, "rodillasParalelas"], [/rodillas tumbado/i, "rodillasTumbado"], [/vela/i, "vela"], [/fondos profundos/i, "fondos"], [/extensi[oó]n de hombros/i, "extension"],
  [/subidas lentas a plancha inversa/i, "planchaInversaSube"], [/inversa con rodillas/i, "planchaInversaRodillas"], [/inversa a una pierna/i, "planchaInversaUna"], [/inversa con pies/i, "planchaInversaSilla"], [/inversa/i, "planchaInversa"],
  [/subidas de cadera/i, "lateralSube"], [/sobre la mano.*pierna/i, "lateralManoUna"], [/sobre la mano/i, "lateralMano"], [/lateral.*silla.*pierna/i, "lateralSillaUna"], [/lateral.*silla/i, "lateralSilla"]
];
export function dibujoDe({ pasoId, id = pasoId, nombre = "" }) {
  if (/dominada a una anilla/i.test(nombre)) return "dominadaUna";
  if (/flexiones en anillas/i.test(nombre)) return "flexion";
  const v = VARIANTE.find(([r]) => r.test(nombre));
  return v ? v[1] : PASO[id] || null;
}
export const DIBUJOS = Object.keys(D);

/* ---------- SVG ---------- */
const r1 = n => Math.round(n * 10) / 10;
const PASOS = 6;
/** Fotogramas de ida entre posturas, girando cada parte del cuerpo. */
function fotogramas(d) {
  if (d.puntos) {
    const n = ["hombro", "cadera", "codo", "mano", "codo2", "mano2", "rodilla", "pie", "rodilla2", "pie2"];
    const f = d.puntos.map(ps => { const j = Object.fromEntries(ps.map((p, i) => [n[i], p])); const g = Math.atan2(j.hombro[1] - j.cadera[1], j.hombro[0] - j.cadera[0]) * 180 / Math.PI; return { ...j, cabeza: va(j.hombro, g, 13) }; });
    return [...Array(PASOS + 1)].map((_, k) => Object.fromEntries(Object.keys(f[0]).map(c => [c, f[0][c].map((v, i) => v + (f[1][c][i] - v) * k / PASOS)])));
  }
  const [ps, punto, x, y] = d, res = [cuerpo(ps[0], punto, x, y)];
  for (let i = 1; i < ps.length; i++) for (let k = 1; k <= PASOS; k++)
    res.push(cuerpo(Object.fromEntries(Object.keys(ps[0]).map(c => [c, ps[i - 1][c] + (ps[i][c] - ps[i - 1][c]) * k / PASOS])), punto, x, y));
  return res;
}
function entornoSVG(e, mano) {
  const l = (a, b, c, d, w = 3) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke-width="${w}"/>`;
  return `<g class="d-cosas">${e.suelo ? l(2, SUELO + 4, 128, SUELO + 4) : ""}${e.barra ? `<circle cx="${mano[0]}" cy="${mano[1]}" r="4"/>` : ""}${e.barraLarga ? l(10, e.barraLarga, 120, e.barraLarga, 4) : ""}
    ${e.pared ? l(e.pared + 3, 6, e.pared + 3, SUELO + 4, 4) : ""}${e.poste ? l(e.poste, 4, e.poste, SUELO + 4, 4) : ""}
    ${e.paralelas ? l(mano[0] - 22, e.paralelas + 3, mano[0] + 22, e.paralelas + 3) + l(mano[0] - 18, e.paralelas + 3, mano[0] - 18, SUELO + 4) + l(mano[0] + 18, e.paralelas + 3, mano[0] + 18, SUELO + 4) : ""}
    ${e.mesa ? l(e.mesa[0], e.mesa[1] + 3, 126, e.mesa[1] + 3) + l(e.mesa[0] + 5, e.mesa[1] + 3, e.mesa[0] + 5, SUELO + 4) + l(121, e.mesa[1] + 3, 121, SUELO + 4) : ""}
    ${e.silla ? l(e.silla[0] - 12, e.silla[1] + 4, e.silla[0] + 12, e.silla[1] + 4) + l(e.silla[0] - 10, e.silla[1] + 4, e.silla[0] - 10, SUELO + 4) + l(e.silla[0] + 10, e.silla[1] + 4, e.silla[0] + 10, SUELO + 4) : ""}
    ${e.tope ? `<circle cx="${e.tope[0]}" cy="${e.tope[1]}" r="4"/>` : ""}</g>`;
}
/** El SVG de un ejercicio, o "" si no hay dibujo. Con `quieto`, enseña el principio (tenue) y el final. */
export function dibujoHTML(e, quieto = false) {
  const nombre = typeof e === "string" ? e : dibujoDe(e), d = D[nombre];
  if (!d) return "";
  const entorno = d.puntos ? d.entorno : d[4], f = fotogramas(d), n = f.length, anima = n > 1 && !quieto;
  // Ida, pausa, vuelta y pausa
  const orden = [...Array(n).keys(), n - 1, ...[...Array(n).keys()].reverse(), 0], T = orden.length - 1, dur = Math.max(2.6, n * 0.24);
  const mueve = (attr, valor) => (anima ? `<animate attributeName="${attr}" dur="${dur}s" repeatCount="indefinite" values="${orden.map(k => valor(f[k])).join(";")}" keyTimes="${orden.map((_, i) => r1(i / T * 1000) / 1000).join(";")}"/>` : "");
  const xy = p => `${r1(p[0])},${r1(p[1])}`;
  const linea = (partes, clase, base) => { const v = j => partes.map(k => (Array.isArray(k) ? xy(k) : xy(j[k]))).join(" "); return `<polyline class="${clase}" points="${v(base)}">${mueve("points", v)}</polyline>`; };
  const figura = (base, clase) => `<g class="${clase}">
    ${base.rodilla2 ? linea(["cadera", "rodilla2", "pie2"], "d-otro", base) : ""}${base.codo2 ? linea(["hombro", "codo2", "mano2"], "d-otro", base) : ""}
    ${linea(["cadera", "rodilla", "pie"], "d-cuerpo", base)}${linea(["hombro", "cadera"], "d-tronco", base)}${linea(["hombro", "codo", "mano"], "d-brazo", base)}
    <circle class="d-cabeza" cx="${r1(base.cabeza[0])}" cy="${r1(base.cabeza[1])}" r="7.5">${mueve("cx", j => r1(j.cabeza[0]))}${mueve("cy", j => r1(j.cabeza[1]))}</circle></g>`;
  const alto = Math.min(entorno.pared || entorno.poste || entorno.cuerda ? 0 : 90, ...f.flatMap(j => Object.values(j).map(p => p[1] - 11)));   // sin hueco vacío encima
  return `<svg class="dibujo" viewBox="-7 ${r1(alto)} 144 ${r1(130 - alto)}" aria-hidden="true">${entornoSVG(entorno, f[0].mano)}
    ${entorno.cuerda ? `<g class="d-cosas">${linea([entorno.cuerda, "mano"], "d-cuerda", f[0])}</g>` : ""}
    ${quieto && n > 1 ? figura(f[0], "d-sombra") + figura(f[n - 1], "") : figura(f[0], "")}</svg>`;
}
