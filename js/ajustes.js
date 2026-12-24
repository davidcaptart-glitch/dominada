/* Dominada · ajustes y copia de seguridad. */
import * as DB from "./db.js";
import * as Suite from "./suite.js";
import { A, VERSION_APP, esc, hoy } from "./comun.js";
import { equipoHTML, diasHTML, tiempoHTML, nivelHTML } from "./alta.js";

export function vAjustes() {
  const c = A.estado.config;
  return `<header class="cab"><h1>Tus <em>ajustes</em></h1></header>
    <section><h2>Equipamiento</h2><div class="lista" data-zona="equipo">${equipoHTML(c.equipo)}</div></section>
    <section><h2>Días de entreno</h2><div data-zona="dias">${diasHTML(c.dias)}</div></section>
    <section><h2>Tiempo por sesión</h2>${tiempoHTML(c.minutos || 60)}<p class="nota">Si una sesión no cabe, algunos ejercicios pasan de 3 a 2 series. No se quita ninguno.</p></section>
    <section><h2>Objetivo</h2><p class="nota">Se elige en el <a href="#arbol">Árbol</a>. Los plazos y las etapas están en <a href="#plan">Plan</a>.</p></section>
    <section><h2>Avisos</h2><label class="opcion"><input type="checkbox" data-sonido ${c.sonido === false ? "" : "checked"}>
      <span><b>Silbato y pitidos</b><small>Al empezar y acabar cada serie y cada descanso</small></span></label>
      <label class="opcion"><input type="checkbox" data-voz ${c.voz === false ? "" : "checked"}>
      <span><b>Voz del entrenador</b><small>Dice el ejercicio, cuenta contigo y te corrige si usas la cámara</small></span></label></section>
    <section><h2>Calentamiento</h2><label class="opcion"><input type="checkbox" data-calentar ${c.calentar === false ? "" : "checked"}>
      <span><b>Proponer calentamiento</b><small>De 3 a 5 minutos al empezar, según lo que toque ese día</small></span></label></section>
    <section><h2>Nivel por cadena</h2>
      <p class="nota">Si cambias el paso, la próxima sesión de esa cadena empieza con una prueba.</p>
      <div class="lista">${A.cat.cadenas.map(cd => `
        <label class="campo"><span>${esc(cd.nombre)}</span>${nivelHTML(cd, A.estado.cadenas[cd.id].paso, c.equipo).replace("data-nivel", "data-recolocar")}</label>`).join("")}</div>
    </section>
    <section><h2>Tus datos</h2>
      <p class="nota">Todo está guardado solo en este móvil. Haz una copia de vez en cuando por si cambias de móvil o borras el navegador.</p>
      <p class="nota" id="persist"></p>
      <button class="btn" data-acc="exportar">Descargar copia de seguridad</button>
      <label class="btn">Restaurar una copia<input type="file" accept="application/json,.json" data-acc="importar" hidden></label>
      <p class="nota">Plato recibe tus entrenos solo si está en este mismo navegador. En otro móvil, o en iPhone con las apps instaladas, ábrele este archivo en Entrenos.</p>
      <button class="btn" data-acc="para-plato">Descargar entrenos para Plato</button>
      <button class="btn peligro" data-acc="borrar">Borrar todo y empezar de cero</button>
    </section>
    <section><h2>Salud y privacidad</h2><ul class="lista-m enlaces"><li><a href="#salud">Antes de entrenar: avisos de salud</a></li><li><a href="#privacidad">Privacidad: qué se guarda y qué no</a></li><li><a href="LICENCIAS.txt" target="_blank" rel="noopener">Créditos y licencias</a></li></ul></section>
    <p class="nota centro">Dominada · versión ${VERSION_APP}</p>`;
}
export function paraPlato() {
  const datos = Suite.sobre(Suite.carga(A.cat, A.estado, A.sesiones, hoy()), VERSION_APP, hoy(), new Date().toISOString());
  const url = URL.createObjectURL(new Blob([JSON.stringify(datos)], { type: "application/json" }));
  Object.assign(document.createElement("a"), { href: url, download: `dominada-para-plato-${hoy()}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function exportar() {
  const datos = await DB.copia();
  const nombre = `dominada-copia-${hoy()}.json`;
  const archivo = new File([JSON.stringify(datos, null, 1)], nombre, { type: "application/json" });
  if (navigator.canShare?.({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo], title: "Copia de Dominada" }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(archivo); a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export async function estadoPersistencia() {
  const p = await DB.pedirPersistencia();
  const el = document.getElementById("persist");
  if (el) el.textContent = p ? "✓ El navegador no borrará estos datos aunque falte espacio." : "El navegador podría borrar los datos si le falta espacio: instala la app y haz copias.";
}
