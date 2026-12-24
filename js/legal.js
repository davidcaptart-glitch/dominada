/* Dominada · aviso de salud y privacidad. Textos propios. Si cambia qué datos se guardan o salen del móvil, cambia vPrivacidad. */
import { A } from "./comun.js";

/** El aviso, igual al empezar que en Ajustes. */
export const saludHTML = () => `
  <p>Dominada propone ejercicios generales. No sabe cómo estás de salud y no sustituye a un médico, un fisioterapeuta o un entrenador.</p>
  <h3>Consulta antes de empezar si…</h3>
  <ul class="puntos-l">
    <li>tienes un problema de corazón, la tensión alta u otra enfermedad que te estén tratando</li>
    <li>te duele el pecho, te mareas o te desmayas, en reposo o al hacer esfuerzo</li>
    <li>tienes una lesión o un dolor que no se va, o te han operado hace poco</li>
    <li>estás embarazada o has dado a luz hace poco</li>
    <li>tienes dudas, por ejemplo si llevas años sin hacer ejercicio</li>
  </ul>
  <h3>Mientras entrenas</h3>
  <ul class="puntos-l">
    <li><b>Para</b> si notas un dolor agudo, mareo o falta de aire que no es normal en ti.</li>
    <li><b>Dolor u opresión en el pecho, o un desmayo:</b> para y llama a emergencias (112 en España y en la Unión Europea).</li>
    <li><b>Comprueba</b> que la barra, la silla o la mesa aguantan tu peso antes de colgarte o apoyarte.</li>
    <li>Los menores, con el permiso y la supervisión de un adulto.</li>
  </ul>`;

const volver = () => (A.estado ? `<a href="#ajustes">← Ajustes</a>` : `<a href="#alta">← Volver</a>`);

export const vSalud = () => `<header class="cab"><p class="fecha">${volver()}</p><h1>Antes de entrenar</h1></header>
  <section class="tarjeta legal">${saludHTML()}</section>`;

export const vPrivacidad = () => `<header class="cab"><p class="fecha">${volver()}</p><h1>Privacidad</h1>
    <p class="sub">Lo que apuntas se queda en este móvil. No hay cuenta, ni anuncios, ni estadísticas de uso.</p></header>
  <section class="tarjeta legal">
    <h3>Qué se guarda</h3>
    <p>Tus días, tu equipo, tu nivel, tus sesiones y, si lo apuntas, tu peso. Está en el navegador de este móvil. Quien hace la app no lo recibe ni puede verlo.</p>
    <h3>La cámara</h3>
    <p>Es opcional y el móvil te pide permiso. La imagen se analiza en el propio móvil: no se graba, no se guarda y no se envía. El micrófono no se usa. Solo se guarda el resultado, por ejemplo cuántas repeticiones han sido completas.</p>
    <h3>La pantalla grande</h3>
    <p>Si pasas el entreno a la tele o a otra ventana, solo sale el ejercicio, la cuenta y los consejos. La imagen de la cámara no. Si duplicas la pantalla del móvil, sale todo lo que se vea en él.</p>
    <h3>La voz</h3>
    <p>La pone tu móvil. La app elige una voz que funcione sin conexión; si no tienes ninguna en español, el navegador puede usar una por internet y enviarle la frase que va a decir, como «Flexiones, 8 repeticiones». Puedes quitar la voz en Ajustes.</p>
    <h3>Plato</h3>
    <p>Si usas Plato en este mismo navegador, puede leer tus entrenos de las últimas 4 semanas y los previstos para las 2 siguientes. Dominada lee de Plato si hay carrera o déficit de calorías esos días. Todo ocurre dentro del móvil. Tu peso no se comparte.</p>
    <h3>Internet</h3>
    <p>La app se conecta para descargarse, actualizarse, bajar los vídeos de ejemplo y bajar la cámara la primera vez. Está alojada en GitHub Pages, que, como cualquier web, ve la dirección IP desde la que entras. GitHub lo explica en su propia política de privacidad.</p>
    <h3>Tus copias</h3>
    <p>La copia de seguridad y el archivo para Plato los creas tú y decides dónde van. No están cifrados: quien los tenga puede leerlos.</p>
    <h3>Borrarlo todo</h3>
    <p>En Ajustes, «Borrar todo y empezar de cero» quita tus datos de Dominada y los entrenos que dejó para Plato. Lo que Plato ya haya guardado y las copias que hayas hecho se borran aparte.</p>
  </section>`;
