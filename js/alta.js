/* Dominada · configuración inicial y los controles que comparte con Ajustes. */
import * as L from "./logica.js";
import { A, esc } from "./comun.js";
import { saludHTML } from "./legal.js";

export function equipoHTML(sel) {
  return Object.entries(A.cat.equipos).map(([id, e]) => `
    <label class="opcion ${e.siempre ? "fija" : ""}">
      <input type="checkbox" data-equipo="${id}" ${e.siempre || sel.includes(id) ? "checked" : ""} ${e.siempre ? "disabled" : ""}>
      <span><b>${esc(e.nombre)}</b><small>${esc(e.detalle)}</small></span>
    </label>`).join("");
}
export function diasHTML(sel) {
  return `<div class="dias">${L.DIAS.map((d, i) => `
    <button type="button" class="dia ${sel.includes(i) ? "on" : ""}" data-dia="${i}" aria-pressed="${sel.includes(i)}" title="${d}">${L.DIAS_CORTOS[i]}</button>`).join("")}</div>
    <p class="nota">${diasNota(sel.length)}</p>`;
}
export function tiempoHTML(sel) {
  return `<div class="sens tiempo" role="group" aria-label="Minutos por sesión">${L.TIEMPOS.map(m => `
    <button type="button" class="${sel === m ? "on" : ""}" data-acc="tiempo" data-min="${m}" aria-pressed="${sel === m}">${m === 60 ? "60 o más" : `${m} min`}</button>`).join("")}</div>`;
}
function objetivoHTML(sel) {
  const op = (id, nombre, detalle) => `<label class="opcion"><input type="radio" name="objetivo" data-objetivo="${id}" ${(sel || "") === id ? "checked" : ""}>
    <span><b>${esc(nombre)}</b><small>${esc(detalle)}</small></span></label>`;
  return op("", "Ponerme fuerte en todo", "Flexiones, dominadas, fondos, piernas y core, con metas claras.") + A.cat.figuras.map(f => op(f.id, f.nombre, f.resumen)).join("");
}
function diasNota(n) {
  if (!n) return "Elige al menos un día.";
  const r = L.rotacion(n).map(t => L.TIPOS[t].nombre);
  const base = r.length === 2 ? `Con ${n} ${n === 1 ? "día" : "días"}: sesiones de cuerpo completo alternas.` : `Con ${n} días, la rotación es: ${r.join(" → ")}.`;
  return base + (n === 7 ? " Mejor deja un día de descanso a la semana." : "");
}
export function nivelHTML(cad, sel, equipo) {
  return `<select data-nivel="${cad.id}">
    ${cad.pasos.map((p, i) => `<option value="${i}" ${sel === i ? "selected" : ""}>${i + 1}. ${esc(L.variante(p, equipo).nombre)}</option>`).join("")}
  </select>`;
}
export function vAlta() {
  const a = A.alta, paso = a.paso;
  const puntos = `<div class="puntos">${[0, 1, 2, 3, 4, 5].map(i => `<i class="${i <= paso ? "on" : ""}"></i>`).join("")}</div>`;
  let cuerpo = "";
  if (paso === 0) cuerpo = `
    <div class="portada">
      ${logo(72)}
      <h1>Dominada</h1>
      <p class="grande">Calistenia desde cero, <em>a tu ritmo.</em></p>
      <ul class="claves">
        <li><b>Te hace un plan</b> hacia lo que quieres conseguir, con etapas, plazos e hitos semanales.</li>
        <li><b>Mide tu nivel real</b> con una prueba en la primera sesión.</li>
        <li><b>Propone la sesión de hoy</b> según tus días y tu equipo.</li>
        <li><b>Se ajusta sola</b> con tus reps y cómo te ha ido. Sin castigos: si no llegas, repites o bajas un paso.</li>
      </ul>
      <p class="nota">Sin cuenta. Todo se guarda en este móvil y funciona sin conexión. <a href="#privacidad">Privacidad</a></p>
    </div>
    <button class="btn principal" data-acc="alta-sig">Empezar</button>
    <p class="nota centro solo-web"><a href="landing/#instalar">Cómo instalarla en el móvil</a></p>`;
  if (paso === 1) cuerpo = `
    <h2>Antes de entrenar</h2>
    <div class="legal">${saludHTML()}</div>
    <p class="nota">Lo tienes siempre en Ajustes.</p>
    <div class="fila"><button class="btn" data-acc="alta-ant">Atrás</button><button class="btn principal" data-acc="alta-sig">Entendido, seguir</button></div>`;
  if (paso === 2) cuerpo = `
    <h2>¿Qué quieres conseguir?</h2>
    <p class="nota">La app hará tu plan para llegar: etapas, plazos e hitos de cada semana. Puedes cambiarlo cuando quieras.</p>
    <div class="lista">${objetivoHTML(a.figura)}</div>
    <div class="fila"><button class="btn" data-acc="alta-ant">Atrás</button><button class="btn principal" data-acc="alta-sig">Seguir</button></div>`;
  if (paso === 3) cuerpo = `
    <h2>¿Qué tienes para entrenar?</h2>
    <p class="nota">Marca lo que tengas. Si te falta algo, cada ejercicio tiene una variante con lo que hay.</p>
    <div class="lista">${equipoHTML(a.equipo)}</div>
    <div class="fila"><button class="btn" data-acc="alta-ant">Atrás</button><button class="btn principal" data-acc="alta-sig">Seguir</button></div>`;
  if (paso === 4) cuerpo = `
    <h2>¿Qué días puedes entrenar?</h2>
    <p class="nota">Puedes cambiarlo cuando quieras en Ajustes.</p>
    ${diasHTML(a.dias)}
    <h2>¿Cuánto tiempo por sesión?</h2>
    ${tiempoHTML(a.minutos)}
    <p class="nota">Con menos tiempo, algunos ejercicios pasan de 3 a 2 series. Al principio las sesiones ya son cortas.</p>
    <div class="fila"><button class="btn" data-acc="alta-ant">Atrás</button><button class="btn principal" data-acc="alta-sig" ${a.dias.length ? "" : "disabled"}>Seguir</button></div>`;
  if (paso === 5) cuerpo = `
    <h2>¿Dónde estás en cada cadena?</h2>
    <p class="nota">Elige el ejercicio más difícil que haces bien. Si no lo sabes, deja el primero. En la primera sesión de cada cadena harás una prueba y la app ajustará el nivel sola.</p>
    <div class="lista">${A.cat.cadenas.map(c => `
      <label class="campo"><span>${esc(c.nombre)}</span>${nivelHTML(c, a.niveles[c.id] || 0, a.equipo)}</label>`).join("")}</div>
    <div class="fila"><button class="btn" data-acc="alta-ant">Atrás</button><button class="btn principal" data-acc="alta-fin">Crear mi plan</button></div>`;
  return `<section class="alta">${paso ? puntos : ""}${cuerpo}</section>`;
}
function logo(t) {
  return `<svg class="logo" width="${t}" height="${t}" viewBox="0 0 64 64" aria-hidden="true">
    <rect width="64" height="64" rx="16" fill="var(--tinta)"/>
    <rect x="10" y="14" width="44" height="5" rx="2.5" fill="var(--lima)"/>
    <path d="M22 19v8a10 10 0 0 0 20 0v-8" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
    <circle cx="32" cy="24" r="5" fill="#fff"/><path d="M32 37v14" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>`;
}
