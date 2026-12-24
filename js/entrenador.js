/* Dominada · el entrenador: lleva la sesión de principio a fin con voz, silbato, cuenta de repeticiones y descansos.
   Con la cámara, cuenta y corrige; sin ella (o si no sabe contar un ejercicio), marca el ritmo con la voz.
   Lo que se hace queda en el mismo borrador que la lista: se puede pasar de una a otra. */
import * as Pose from "./pose.js";
import * as Guion from "./guion.js";
import * as Camara from "./camara.js";
import { movimientoHTML } from "./movimiento.js";
import * as Pantallas from "./pantallas.js";
import { pitar, silbato, prepararAudio } from "./sesion.js";
import { A, esc, uLargo, objetivoTxt, guardarBorrador, guardarEstado, aviso, ir, pantalla } from "./comun.js";

const PREPARA = 5, PREPARA_NUEVO = 10, SIN_MOVERSE = 10000;
/* G: lo que está pasando. fase: inicio · calienta · lista · serie · descanso · fin */
let G = null, reloj = null;
const ejer = () => A.borrador.ejercicios[G.toca.i];
const $ = id => document.getElementById(id);

/* ---------- Voz ---------- */
function hablar(texto, corta = false) {
  if (A.estado.config.voz === false || !window.speechSynthesis) return;
  if (corta) speechSynthesis.cancel();
  const f = new SpeechSynthesisUtterance(texto), voces = speechSynthesis.getVoices();
  f.lang = "es-ES"; f.rate = 1.05;
  const es = voces.filter(v => v.lang.startsWith("es")), deAqui = v => v.lang.replace("_", "-") === "es-ES", local = es.filter(v => v.localService);
  f.voice = local.find(deAqui) || local[0] || es.find(deAqui) || es[0] || null;   // primero las del móvil: no envían nada por internet
  speechSynthesis.speak(f);
}
const meta = e => (e.modo === "prueba" ? (e.unidad === "seg" ? "Prueba: aguanta todo lo que puedas" : "Prueba: haz todas las que puedas") : `${e.objetivo} ${e.unidad === "seg" ? "segundos" : "repeticiones"}`);
const presenta = e => `${e.nombre}. ${meta(e)}${e.lado ? " por lado" : ""}. ${e.tecnica}`;

/* ---------- Entrar y salir ---------- */
export function vEntrenador() {
  if (!A.borrador) { setTimeout(() => ir("hoy")); return ""; }
  return `<section class="entrena" id="entrena"><video id="video" playsinline muted></video><canvas id="lienzo"></canvas><div id="guia"></div></section>`;
}
export function arrancar() {
  if (!A.borrador) return;
  G = { fase: "inicio", camara: "no" };
  Pantallas.abrir(() => { if (G?.fase === "inicio") pintarGuia(); }, tecla);
  pintarGuia();
  clearInterval(reloj);
  reloj = setInterval(tic, 100);
}
export function parar() {
  if (!G) return;
  clearInterval(reloj); G = null;
  Pantallas.cerrar();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  Camara.apagar();
  window.speechSynthesis?.cancel();
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible" && G && !(G.camara !== "si" && Pantallas.conectada())) pausar(true); });

/* ---------- Pasar de una fase a otra ---------- */
const enMs = seg => Date.now() + seg * 1000;
function fase(nombre, datos = {}) {
  Object.assign(G, { fase: nombre, hasta: null, total: 0, visto: null, pausa: null, ...datos });
  pintarGuia();
}
function seguir() {
  const m = A.borrador.calentamiento?.movimientos.findIndex(x => !x.hecho) ?? -1;
  if (m >= 0) {
    const x = A.borrador.calentamiento.movimientos[m];
    hablar(`Calentamiento. ${x.nombre}. ${x.tecnica}`, true);
    return fase("calienta", { m, hasta: enMs(x.dura || x.cantidad), total: x.dura || x.cantidad });
  }
  const antes = G.toca, toca = Guion.siguiente(A.borrador);
  if (!toca) return acabar();
  G.toca = toca;
  const e = ejer(), nuevo = !G.anunciado || antes?.i !== toca.i;
  // El ejercicio ya se ha explicado en el descanso; si no hubo descanso, se explica ahora
  if (nuevo && G.anunciado !== clave(e)) hablar(presenta(e), true);
  else hablar(toca.lado === 2 ? "Cambia de lado." : "Prepárate.");
  G.anunciado = clave(e);
  const seg = nuevo ? PREPARA_NUEVO : PREPARA;
  fase("lista", { hasta: enMs(seg), total: seg, regla: G.camara === "si" ? Pose.reglaDe(e) : null });
}
const clave = e => `${e.cadena}/${e.paso}`;
function empezarSerie() {
  silbato(2);
  fase("serie", { desde: Date.now(), n: 0, consejo: "", ojo: G.regla ? null : undefined });
  if (G.regla) hablar("¡Vamos!", true);
}
async function terminarSerie(n) {
  const e = ejer(), { i, s, ultima } = G.toca, visto = G.ojo?.resultado;
  G.fase = "apuntando";   // la cámara y el reloj ya no cuentan
  silbato(1);
  if (visto && (visto.buenas || visto.cortas || Object.keys(visto.avisos).length)) Guion.apuntarCamara(e, s, visto);
  const completa = Guion.apuntar(e, s, n);
  await guardarBorrador();
  if (!G) return;
  if (!completa) { window.speechSynthesis?.cancel(); return seguir(); }
  const sig = Guion.siguiente(A.borrador);
  if (!sig) return acabar();
  const cambia = sig.i !== i, x = A.borrador.ejercicios[sig.i];
  const peor = visto && Object.entries(visto.avisos).sort((a, b) => b[1] - a[1])[0]?.[0];
  hablar(`${n === null ? "Hecho" : `${n} ${e.unidad === "seg" ? "segundos" : n === 1 ? "repetición" : "repeticiones"}`}. Descansa ${e.descanso} segundos.${peor ? ` Para la próxima: ${Pose.CONSEJOS[peor]}` : ""}${cambia ? ` Después, ${presenta(x)}` : ""}`, true);
  if (cambia) G.anunciado = clave(x);
  G.hecha = { i, s, ultima };
  fase("descanso", { hasta: enMs(e.descanso), total: e.descanso });
}
function acabar() {
  Camara.apagar(); G.camara = "no"; $("entrena")?.classList.remove("viva");
  hablar("Sesión terminada. Buen trabajo.", true);
  fase("fin");
}
function pausar(si) {
  if (!["calienta", "lista", "serie", "descanso"].includes(G.fase) || !!G.pausa === si) return;
  if (si) { window.speechSynthesis?.cancel(); G.pausa = Date.now(); return pintarGuia(); }
  if (G.fase === "serie") return seguir();   // una serie cortada se empieza otra vez
  G.hasta += Date.now() - G.pausa; G.pausa = null; pintarGuia();
}

/* ---------- Reloj ---------- */
function tic() {
  if (G && A.borrador) aTele();
  if (!G || G.pausa || !A.borrador) return;
  if (G.fase === "serie") return ticSerie();
  if (!G.hasta) return;
  const r = Math.max(0, Math.ceil((G.hasta - Date.now()) / 1000));
  if (r === G.visto) return;
  G.visto = r; reloj1(r, r / G.total);
  if (r > 0 && r <= 3) pitar(1, 660);
  if (G.fase === "descanso" && r === 10 && G.total > 20) hablar("Diez segundos.");
  if (r > 0) return;
  if (G.fase === "lista") return empezarSerie();
  if (G.fase === "calienta") return calentado();
  seguir();
}
function ticSerie() {
  const e = ejer(), pasado = (Date.now() - G.desde) / 1000, prueba = e.modo === "prueba";
  if (e.unidad === "seg") {
    const n = Math.floor(pasado);
    if (n === G.visto) return;
    G.visto = n; reloj1(n, prueba ? 0 : n / e.objetivo);
    if (!prueba && n >= e.objetivo) return terminarSerie(e.objetivo);
    if (n && n % 10 === 0) hablar(String(n), true); else if (!prueba && e.objetivo - n === 5) hablar("Cinco más.");
    return;
  }
  if (G.ojo) { if (G.ojo.quieto(performance.now()) > SIN_MOVERSE) terminarSerie(G.n || null); return; }
  if (prueba || G.regla) return;   // en una prueba sin cámara cuentas tú
  const ritmo = Guion.ritmoDe(e), n = Math.max(0, Math.floor(pasado / ritmo));
  if (n === G.n) return;
  contar(n);
  if (n >= e.objetivo) terminarSerie(n);
}
function contar(n, extra = "") {
  const e = ejer();
  G.n = n; reloj1(n, e.modo === "prueba" ? 0 : n / e.objetivo);
  hablar(`${n}${extra ? `. ${extra}` : ""}`, true);
}
async function calentado() {
  silbato(1);
  A.borrador.calentamiento.movimientos[G.m].hecho = true;
  await guardarBorrador();
  if (G) seguir();
}

/* ---------- Cámara ---------- */
async function encender() {
  G.camara = "cargando"; pintarGuia();
  try {
    if (!await Camara.encender($("video"), $("lienzo"), mirar) || !G) return false;
    G.camara = "si"; $("entrena").classList.add("viva");
    return true;
  } catch (err) {
    if (!G) return false;
    Camara.apagar(); G.camara = "no";
    aviso(err.name === "NotAllowedError" ? "Sin permiso para la cámara. Sigo contigo solo con la voz." : "No he podido usar la cámara. Sigo contigo solo con la voz.");
    return true;
  }
}
/** Cada imagen de la cámara. Devuelve el color del esqueleto. */
function mirar(puntos, mundo, ms, aspecto) {
  if (G?.fase === "lista" && !G.pausa) return encuadrar(Pose.encuadre(puntos));
  if (!G || G.fase !== "serie" || !G.regla || G.pausa) return null;
  G.ojo ||= Pose.crearAnalizador(G.regla, aspecto);
  const e = ejer();
  for (const x of G.ojo.ver(puntos, mundo, ms)) {
    if (x.tipo === "fuera") { if (e.unidad === "seg") { terminarSerie(Math.max(0, Math.floor((Date.now() - G.desde - (ms - x.ms)) / 1000))); return null; } }
    else if (x.tipo === "perdido") aconsejar("No te veo entero. Aleja un poco el móvil.", true);
    else if (x.tipo === "corta") aconsejar(`Esa no la cuento. ${Pose.CONSEJOS[x.aviso]}`, true);
    else if (x.tipo === "aviso") aconsejar(Pose.CONSEJOS[x.aviso], true);
    else {
      const c = x.avisos[0] ? Pose.CONSEJOS[x.avisos[0]] : "";
      contar(x.n, c && Date.now() - (G.dicho || 0) > 6000 ? (G.dicho = Date.now(), c) : "");
      aconsejar(c, false);
      if (e.modo !== "prueba" && x.n >= e.objetivo) { terminarSerie(x.n); return null; }
    }
  }
  return G.consejo ? "#FF6B5E" : null;
}
/** Mientras te colocas: verde si se te ve entero. */
function encuadrar(falta) {
  const el = $("g-encuadre");
  if (el) { el.textContent = falta || "Te veo entero ✓"; el.classList.toggle("mal", !!falta); }
  return falta ? "#FF6B5E" : null;
}
function aconsejar(texto, voz) {
  G.consejo = texto;
  const el = $("g-consejo");
  if (el) { el.textContent = texto || "Bien"; el.classList.toggle("mal", !!texto); }
  if (voz && texto) hablar(texto, true);
}

/* ---------- Botones ---------- */
export async function pulsar(que) {
  if (!G) return;
  const vivo = () => G && A.borrador;
  switch (que) {
    case "iniciar": case "iniciar-camara": {
      const con = que === "iniciar-camara";
      hablar(con ? "Preparo la cámara." : "Empezamos.", true);   // el móvil solo deja hablar tras un toque
      if (con && !await encender()) return;
      return vivo() && seguir();
    }
    case "ya":
      if (G.fase === "calienta") return calentado();
      if (G.fase === "lista") return empezarSerie();
      if (G.fase === "descanso") return seguir();
      if (G.fase !== "serie") return;
      return terminarSerie(ejer().unidad === "seg" ? Math.floor((Date.now() - G.desde) / 1000) || null : G.n || null);
    case "completa": return Pantallas.completa();
    case "ventana": if (!Pantallas.otraVentana()) aviso("El navegador ha bloqueado la ventana. Permite las ventanas emergentes de esta página."); return;
    case "tele":
      try { await Pantallas.aLaTele(); } catch (err) { if (err.name !== "NotAllowedError") aviso("No he podido conectar con esa pantalla."); }
      return;
    case "mas30": G.hasta += 30000; G.total = Math.max(G.total, (G.hasta - Date.now()) / 1000); return;
    case "pausa": return pausar(!G.pausa);
    case "saltar":
      if (G.fase === "calienta") A.borrador.calentamiento.movimientos.forEach(m => { m.hecho = true; });
      else Guion.dejar(ejer());
      await guardarBorrador();
      return vivo() && seguir();
    case "voz":
      A.estado.config.voz = A.estado.config.voz === false;
      if (!A.estado.config.voz) window.speechSynthesis?.cancel();
      await guardarEstado();
      return vivo() && pintarGuia();
  }
}

/** Teclado del PC o mando de la tele. Los botones enfocados siguen respondiendo como siempre. */
document.addEventListener("keydown", ev => {
  if (!G || ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey || ev.target.closest?.("button, input, a") || document.querySelector("dialog[open]")) return;
  if (tecla(ev.key)) { ev.preventDefault(); prepararAudio(); }
});
function tecla(k) {
  if (!G) return false;
  const que = { " ": "pausa", MediaPlayPause: "pausa", Enter: G.fase === "inicio" ? "iniciar" : "ya", ArrowRight: "ya", f: "completa", F: "completa" }[k];
  if (!que || (G.camara === "cargando" && que === "iniciar")) return false;
  pulsar(que === "ya" && G.pausa ? "pausa" : que);
  return true;
}

/* ---------- Segunda pantalla ---------- */
let enviado = "", cuandoEnvio = 0;
/** Lo que se ve en la tele. Se manda si cambia y, si no, cada 2 segundos para que sepa que seguimos aquí. */
function aTele() {
  const b = A.borrador, e = G.toca && b.ejercicios[G.toca.i], n = $("g-n")?.textContent ?? "", total = G.fase === "serie" ? e.objetivo : G.total;
  const serie = () => ({ cad: serieTxt(G.toca), titulo: e.nombre, meta: objetivoTxt(e) + (e.lado ? " por lado" : ""), ejercicio: e });
  let m = { fase: G.fase, titulo: b.nombre, texto: "Dale a iniciar en el otro dispositivo.", numero: "" };
  if (G.fase === "calienta") { const x = b.calentamiento.movimientos[G.m]; m = { fase: G.fase, cad: "Calentamiento", titulo: x.nombre, texto: x.tecnica, numero: n, pie: "segundos", ejercicio: x }; }
  else if (G.fase === "lista") m = { fase: G.fase, ...serie(), texto: e.tecnica, numero: n, pie: "prepárate" };
  else if (G.fase === "serie") m = { fase: G.fase, ...serie(), numero: n, pie: e.modo === "prueba" ? uLargo(e.unidad) : `de ${e.objetivo}`, consejo: G.consejo || (G.regla ? "" : e.unidad === "seg" ? "Aguanta y respira" : ""), mal: !!G.consejo };
  else if (G.fase === "descanso") { const s = Guion.siguiente(b), x = s && b.ejercicios[s.i]; m = { fase: G.fase, titulo: "Descansa", numero: n, pie: "segundos", ejercicio: x, despues: x ? `Después: ${x.nombre} · ${serieTxt(s)} · ${objetivoTxt(x)}` : "" }; }
  else if (G.fase === "fin") m = { fase: G.fase, titulo: "¡Sesión terminada!", texto: "Buen trabajo.", numero: "" };
  else if (G.fase === "apuntando") return;
  if (G.pausa) Object.assign(m, { cad: "En pausa", numero: "", consejo: "", texto: "" });
  m.parte = total && n !== "" && !(G.fase === "serie" && e.modo === "prueba") ? Number(n) / total : 0;
  m.ejercicio = m.ejercicio ? { pasoId: m.ejercicio.pasoId || m.ejercicio.id, nombre: m.ejercicio.nombre } : null;
  const t = JSON.stringify(m);
  if (t === enviado && Date.now() - cuandoEnvio < 2000) return;
  enviado = t; cuandoEnvio = Date.now();
  Pantallas.enviar(m);
}
const pantallasHTML = () => {
  const pc = Pantallas.enPC(), tele = Pantallas.hayTele();
  return `<details class="otra"><summary>Verlo en la tele o en otra pantalla</summary>
    ${tele ? boton("tele", "Enviar a una pantalla") : ""}${pc ? boton("ventana", "Abrir en otra ventana") : ""}
    ${pc ? `<p>Lleva la ventana a la otra pantalla y haz clic en ella para verla completa. Con el teclado: <b>Intro</b> sigue, <b>espacio</b> pausa y <b>F</b> pone pantalla completa.</p>`
      : `<p><b>Desde el móvil:</b> duplica su pantalla en la tele y ponlo en horizontal. En Android se llama Enviar pantalla, Transmitir o Smart View; en iPhone, Duplicar pantalla.</p>`}</details>`;
};

/* ---------- Dibujo ---------- */
const LARGO = 2 * Math.PI * 54;
const anillo = (n, pie) => `<div class="anillo"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54"/><circle id="g-arco" class="arco" cx="60" cy="60" r="54" stroke-dasharray="${LARGO}" stroke-dashoffset="${LARGO}"/></svg>
  <strong id="g-n">${n}</strong><small>${pie}</small></div>`;
function reloj1(n, parte) {
  const t = $("g-n"), a = $("g-arco");
  if (t) t.textContent = n;
  if (a) a.style.strokeDashoffset = LARGO * (1 - Math.max(0, Math.min(1, parte)));
}
const boton = (que, texto, clase = "") => `<button class="btn ${clase}" data-acc="guia" data-q="${que}">${texto}</button>`;
/** El reloj y, al lado, el movimiento que hay que hacer. */
const duo = (reloj, e) => { const d = movimientoHTML(e); return d ? `<div class="duo">${reloj}${d}</div>` : reloj; };
const sensHTML = (i, pregunta) => {
  const e = A.borrador.ejercicios[i];
  return `<div class="ej suelta" data-i="${i}"><p>${esc(pregunta)}</p><div class="sens">${[["facil", "Fácil"], ["plan", "En plan"], ["duro", "Duro"]].map(([k, t]) =>
    `<button class="${k} ${e.sensacion === k ? "on" : ""}" data-acc="sens" data-k="${k}" aria-pressed="${e.sensacion === k}">${t}</button>`).join("")}</div></div>`;
};
const serieTxt = t => { const e = A.borrador.ejercicios[t.i]; return `${e.modo === "prueba" ? "Prueba" : `Serie ${t.s + 1} de ${e.valores.length}`}${t.lado ? ` · lado ${t.lado}` : ""}`; };
const numeroHTML = (i, s) => {
  const e = A.borrador.ejercicios[i];
  return `<div class="ej ajusta" data-i="${i}"><span>${esc(e.nombre)}<small>${uLargo(e.unidad)}</small></span>
    <button class="paso" data-acc="menos" data-s="${s}" aria-label="Menos">−</button>
    <input type="number" inputmode="numeric" min="0" value="${esc(e.valores[s])}" data-valor="${s}" placeholder="¿?" aria-label="${uLargo(e.unidad)} de ${esc(e.nombre)}">
    <button class="paso" data-acc="mas" data-s="${s}" aria-label="Más">+</button></div>`;
};
export function pintarGuia() {
  const g = $("guia");
  if (!g || !G || !A.borrador) return;
  $("entrena").dataset.fase = G.fase;
  g.innerHTML = `<div class="arriba"><button class="btn texto" data-acc="salir-guia">✕ Salir</button>
      ${G.fase === "fin" ? "" : `<button class="btn texto" data-acc="guia" data-q="voz" aria-pressed="${A.estado.config.voz !== false}">${A.estado.config.voz === false ? "Voz apagada" : "Voz encendida"}</button>`}${Pantallas.puedeCompleta() ? `<button class="btn texto" data-acc="guia" data-q="completa">Pantalla completa</button>` : ""}</div>
    ${G.pausa ? `<div class="medio"><h1>En pausa</h1>${G.fase === "serie" ? "<p>Esta serie empezará de nuevo.</p>" : ""}</div><div class="abajo">${boton("pausa", "Seguir", "suave")}</div>` : DIBUJA[G.fase]?.() ?? ""}`;
  if (G.visto !== null && G.hasta) reloj1(G.visto, G.visto / G.total);
}
const DIBUJA = {
  inicio() {
    const b = A.borrador, carga = G.camara === "cargando";
    const ve = b.ejercicios.filter(e => !e.saltado && Pose.reglaDe(e)).length, n = b.ejercicios.filter(e => !e.saltado).length;
    return `<div class="medio"><p class="cad">Entrenador</p><h1>${esc(b.nombre)}</h1>
        <p>Te digo qué hacer, cuento contigo y te aviso con un silbato cuando toca descansar.</p>
        <ul class="claves-g"><li><b>Con cámara</b> te ves, cuenta tus repeticiones y te corrige. Hoy sabe mirar ${ve} de ${n} ejercicios; en los demás, la voz marca el ritmo.</li>
          <li><b>Coloca el móvil</b> con la pantalla hacia ti, lo más cerca que puedas mientras se te vea entero: te aviso si falta algo. Para flexiones o plancha, mejor tumbado.</li>
          <li><b>El vídeo no se graba</b> ni sale de tu móvil.</li></ul>
        <p class="nota">La cámara puede equivocarse: es una ayuda, no sustituye a un profesional. Si algo te duele, para.</p>${pantallasHTML()}</div>
      <div class="abajo">${carga ? `<p class="carga" role="status">Preparando la cámara… La primera vez baja unos 20 MB.</p>` : boton("iniciar-camara", "Iniciar con cámara", "suave") + boton("iniciar", "Iniciar sin cámara")}</div>`;
  },
  calienta() {
    const x = A.borrador.calentamiento.movimientos[G.m];
    return `<div class="medio"><p class="cad">Calentamiento · ${G.m + 1} de ${A.borrador.calentamiento.movimientos.length}</p><h1>${esc(x.nombre)}</h1>${duo(anillo("", "segundos"), x)}<p>${esc(x.tecnica)}</p></div>
      <div class="abajo">${boton("ya", "Siguiente", "suave")}<div class="dos">${boton("pausa", "Pausa")}${boton("saltar", "Sin calentar")}</div></div>`;
  },
  lista() {
    const e = ejer(), r = G.regla;
    return `<div class="medio"><p class="cad">${esc(serieTxt(G.toca))}</p><h1>${esc(e.nombre)}</h1><p class="meta-g">${esc(objetivoTxt(e))}</p>${duo(anillo("", "prepárate"), e)}
        <p>${r ? `Ponte ${r.coloca === "lado" ? "de lado a la cámara" : "de frente a la cámara"}, que se te vea entero.` : G.camara === "si" ? "Este no sé contarlo con la cámara: te marco el ritmo." : esc(e.tecnica)}</p>${G.camara === "si" ? `<p class="consejo" id="g-encuadre" role="status"></p>` : ""}</div>
      <div class="abajo">${boton("ya", "Ya estoy", "suave")}<div class="dos">${boton("pausa", "Pausa")}${boton("saltar", "Saltar ejercicio")}</div></div>`;
  },
  serie() {
    const e = ejer(), prueba = e.modo === "prueba", seg = e.unidad === "seg", tuCuentas = prueba && !seg && !G.regla;
    return `<div class="medio"><p class="cad">${esc(serieTxt(G.toca))}</p><h2>${esc(e.nombre)}</h2>
        ${tuCuentas ? `${movimientoHTML(e)}<h1>Tu máximo</h1><p>Cuenta tus repeticiones y para cuando se rompa la técnica.</p>` : duo(anillo(G.n || 0, prueba ? uLargo(e.unidad) : `de ${e.objetivo}`), e)}
        <p class="consejo ${G.consejo ? "mal" : ""}" id="g-consejo" role="status">${esc(G.consejo || (G.regla ? "Te estoy mirando" : tuCuentas ? "" : seg ? "Aguanta y respira" : "Sigue mi ritmo"))}</p></div>
      <div class="abajo">${boton("ya", "He terminado", "suave")}<div class="dos">${boton("pausa", "Pausa")}${boton("saltar", "Saltar ejercicio")}</div></div>`;
  },
  descanso() {
    const h = G.hecha, e = A.borrador.ejercicios[h.i], sig = Guion.siguiente(A.borrador), x = sig && A.borrador.ejercicios[sig.i], prueba = e.modo === "prueba";
    const visto = Pose.tecnicaTxt([e.camara?.[h.s]]);
    const sobra = prueba && e.siguiente && Number(e.valores[0]) >= e.rango[1];
    return `<div class="medio"><h1>Descansa</h1>${anillo("", "segundos")}
        ${e.hechas?.[h.s] ? numeroHTML(h.i, h.s) : ""}${visto ? `<p class="visto">${esc(visto)}</p>` : ""}
        ${sobra ? `<div class="ej suelta" data-i="${h.i}"><button class="btn suave" data-acc="probar-sig">Te sobra · probar: ${esc(e.siguiente)}</button></div>` : ""}
        ${h.ultima && !prueba ? sensHTML(h.i, "¿Cómo ha ido este ejercicio?") : ""}
        ${x ? `<div class="despues"><div><p class="cad">Después · ${esc(serieTxt(sig))}</p><h3>${esc(x.nombre)}</h3><p>${esc(objetivoTxt(x))}</p>${sig.i !== h.i ? `<p class="tec">${esc(x.tecnica)}</p>` : ""}</div>${movimientoHTML(x)}</div>` : ""}</div>
      <div class="abajo">${boton("ya", "Empezar ya", "suave")}<div class="dos">${boton("mas30", "+30 s")}${boton("pausa", "Pausa")}</div></div>`;
  },
  fin() {
    const b = A.borrador, faltan = Guion.sinNumero(b), h = G.toca?.i ?? b.ejercicios.length - 1;   // el último que has hecho
    const ult = b.ejercicios[h], pregunta = !ult.saltado && ult.modo !== "prueba" && ult.hechas?.some(Boolean);
    return `<div class="medio"><h1>¡Sesión terminada!</h1>
        ${faltan.length ? `<p>¿Cuántas hiciste aquí? Si lo dejas vacío, no cuenta.</p>${faltan.map(f => numeroHTML(f.i, f.s)).join("")}` : ""}
        ${pregunta ? sensHTML(h, `¿Cómo ha ido ${ult.nombre}?`) : ""}
        <ul class="hechos">${b.ejercicios.filter(e => !e.saltado).map(e => `<li><b>${esc(e.nombre)}</b><span>${e.valores.filter(v => v !== "").join(" · ") || "—"}</span>${Pose.tecnicaTxt(e.camara) ? `<small>${esc(Pose.tecnicaTxt(e.camara))}</small>` : ""}</li>`).join("")}</ul></div>
      <div class="abajo"><button class="btn suave" data-acc="terminar">Guardar sesión</button><button class="btn" data-acc="ver-lista">Revisar la lista</button></div>`;
  }
};
pantalla.guia = () => pintarGuia();
