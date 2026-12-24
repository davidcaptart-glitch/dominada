/* Dominada · clips de ejemplo. Cada uno va con el nombre exacto del ejercicio que enseña: así una variante nunca sale con el vídeo de otra.
   Sin clip, sin conexión o si el móvil pide menos movimiento, se ve la figura dibujada. Autores y licencias, en LICENCIAS.txt. */
export const VIDEOS = {
  "Dominadas pronas": "pronas",
  "Muscle-up": "mu_completo",
  "Elevaciones de rodillas colgado": "elev_rodillas",
  "Remo en anillas con pies elevados": "australiano_elevado",
  "Pino libre": "hs_libre",
  "Fondos en paralelas": "fondos",
  "Fondos en banco con piernas rectas": "banco",
  "Flexiones en pared": "flex_pared",
  "Flexiones inclinadas": "flex_inclinadas",
  "Flexiones": "flexiones",
  "Flexiones declinadas": "flex_declinadas",
  "Flexiones en pica": "hspu_pica",
  "Sentadilla": "sentadilla",
  "Zancada atrás": "zancada_atras",
  "Puente de glúteo": "puente",
  "Plancha": "plancha",
  "Plancha lateral": "ba_lateral",
  "Plancha lateral con pierna elevada": "ba_lateral_estrella",
  "Postura de la rana": "pl_rana",
  "Gato y vaca": "gato"
};
export const videoDe = nombre => (Object.hasOwn(VIDEOS, nombre) ? `videos/${VIDEOS[nombre]}.mp4` : null);
