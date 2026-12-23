/* Dominada · la cámara y el modelo que localiza el cuerpo (MediaPipe Pose, en vendor/pose).
   Las imágenes se miran en el momento y no se guardan ni salen del móvil. El modelo se baja la primera vez que se usa. */
import { HUESOS } from "./pose.js";

const CARPETA = new URL("../vendor/pose/", import.meta.url).href;
const CADA = 66;   // unas 15 imágenes por segundo: sobra para contar y gasta menos batería
let modelo = null, flujo = null, bucle = null;

async function cargarModelo() {
  if (modelo) return modelo;
  const { PoseLandmarker } = await import(CARPETA + "vision_bundle.mjs");
  const archivos = { wasmLoaderPath: CARPETA + "vision_wasm_internal.js", wasmBinaryPath: CARPETA + "vision_wasm_internal.wasm" };
  const crear = delegate => PoseLandmarker.createFromOptions(archivos,
    { baseOptions: { modelAssetPath: CARPETA + "pose_landmarker_lite.task", delegate }, runningMode: "VIDEO", numPoses: 1 });
  return (modelo = await crear("GPU").catch(() => crear("CPU")));
}
/* 4:3 es la imagen entera del sensor: en 16:9 el móvil recorta. resizeMode "none" evita que recorte el navegador. */
const PIDE = { width: { ideal: 640 }, height: { ideal: 480 }, aspectRatio: { ideal: 4 / 3 }, resizeMode: { ideal: "none" } };
const abrirCon = extra => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...PIDE, ...extra } });
/** De la lista de cámaras, la frontal gran angular, si el móvil la ofrece por separado. */
export const frontalAmplia = camaras => camaras.find(c => c.kind === "videoinput" && /front|frontal|delantera|user/i.test(c.label) && /ultra|wide|angular/i.test(c.label));
/** La cámara frontal con el mayor ángulo que deje el móvil. */
async function abrirAmplia() {
  let f = await abrirCon({ facingMode: "user" });
  try {
    const amplia = frontalAmplia(await navigator.mediaDevices.enumerateDevices());   // los nombres solo se ven con el permiso ya dado
    if (amplia && amplia.deviceId !== f.getVideoTracks()[0].getSettings().deviceId) {
      f.getTracks().forEach(p => p.stop());   // muchos móviles no dejan dos cámaras a la vez
      f = await abrirCon({ deviceId: { exact: amplia.deviceId } }).catch(() => abrirCon({ facingMode: "user" }));
    }
    const pista = f.getVideoTracks()[0], zoom = pista.getCapabilities?.().zoom;
    if (zoom && pista.getSettings().zoom !== zoom.min) await pista.applyConstraints({ advanced: [{ zoom: zoom.min }] });
  } catch { /* sin gran angular: vale la normal */ }
  return f;
}
/** Enciende la cámara y mira cada imagen. alVer(puntos | null, mundo | null, ms, aspecto). */
export async function encender(video, lienzo, alVer) {
  apagar();
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("Este navegador no deja usar la cámara.");
  const mio = await abrirAmplia();
  flujo = mio;
  video.srcObject = mio;
  try { await Promise.all([video.play(), cargarModelo()]); }
  catch (err) { mio.getTracks().forEach(p => p.stop()); if (flujo === mio) flujo = null; throw err; }
  if (flujo !== mio) return false;   // se ha salido mientras cargaba
  const ctx = lienzo.getContext("2d");
  let ultimo = -1;
  const mirar = () => {
    if (flujo !== mio) return;
    if (video.readyState >= 2 && video.currentTime !== ultimo) {
      ultimo = video.currentTime;
      const ms = performance.now(), r = modelo.detectForVideo(video, ms), p = r.landmarks[0] || null;
      if (lienzo.width !== video.videoWidth) { lienzo.width = video.videoWidth; lienzo.height = video.videoHeight; }
      dibujar(ctx, p, alVer(p, r.worldLandmarks[0] || null, ms, video.videoWidth / video.videoHeight) || "#C8F05A");
    }
    bucle = setTimeout(mirar, CADA);
  };
  mirar();
  return true;
}
export function apagar() {
  clearTimeout(bucle);
  flujo?.getTracks().forEach(p => p.stop());
  flujo = null;
}
function dibujar(ctx, p, color) {
  const { width: w, height: h } = ctx.canvas;
  ctx.clearRect(0, 0, w, h);
  if (!p) return;
  const ok = i => p[i].visibility > 0.4;
  ctx.lineWidth = w / 90; ctx.lineCap = "round"; ctx.strokeStyle = color; ctx.fillStyle = "#fff";
  for (const [a, b] of HUESOS) if (ok(a) && ok(b)) { ctx.beginPath(); ctx.moveTo(p[a].x * w, p[a].y * h); ctx.lineTo(p[b].x * w, p[b].y * h); ctx.stroke(); }
  for (const i of new Set(HUESOS.flat())) if (ok(i)) { ctx.beginPath(); ctx.arc(p[i].x * w, p[i].y * h, w / 110, 0, 7); ctx.fill(); }
}
