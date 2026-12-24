# Dominada

App de calistenia por cadenas de progresión. Mide tu nivel real, propone la sesión de hoy y se ajusta
sola con tus repeticiones y con cómo te ha ido. Se instala en el móvil desde el navegador, funciona sin
conexión y no tiene cuenta: tus datos se guardan solo en tu móvil (usa **Ajustes > Descargar copia de
seguridad** de vez en cuando).

## Qué hay en cada carpeta

| Archivo | Para qué sirve |
|---|---|
| `index.html`, `css/`, `js/app.js` | La página, los estilos y el arranque: rutas y eventos |
| `js/alta.js`, `hoy.js`, `sesion.js`, `plan.js`, `arbol.js`, `progreso.js`, `ajustes.js` | Una pantalla en cada archivo |
| `js/musculos.js`, `js/comun.js` | Silueta y ficha de ejercicio; textos, fechas y datos que comparten las pantallas |
| `js/logica.js` | El cerebro: variantes según el equipo, sesión de hoy, rotación y regulador. Sin pantalla, se prueba con Node |
| `js/plazos.js` | El plan a medio plazo: músculos por semana, plazos, etapas de una figura e hitos semanales. También se prueba con Node |
| `js/marcas.js`, `js/semana.js` | Récords y resumen semanal: el cálculo (sin pantalla) y lo que se ve |
| `js/legal.js` | Aviso de salud y privacidad. Si cambia qué datos se guardan o salen del móvil, actualízalo |
| `js/peso.js` | Peso corporal: apuntarlo y leerlo junto al progreso. Sin DOM |
| `js/entrenador.js` | El entrenador: lleva la sesión con voz, silbato, cuenta y descansos |
| `js/guion.js` | Qué serie toca y cómo se apunta. Sin DOM |
| `js/movimiento.js`, `js/videos.js`, `videos/` | Cómo se ve un ejercicio: el clip si lo hay (por nombre exacto) y, si no, la figura. Autores en `LICENCIAS.txt` |
| `js/pantallas.js`, `tele.html`, `js/tele.js` | El entreno en otra pantalla: ventana del PC o tele. Solo se envía lo que se lee en el entrenador |
| `js/dibujo.js` | Figura animada de cada ejercicio, hecha con ángulos del cuerpo. Sin DOM |
| `js/pose.js` | Reglas de cada ejercicio para contar y corregir a partir de los puntos del cuerpo. Sin DOM |
| `js/camara.js`, `vendor/pose/` | La cámara y MediaPipe Pose (Apache 2.0). 20 MB que solo se bajan al usar la cámara |
| `js/suite.js` | La conexión con Plato: le cuenta los entrenos y lee de él la semana (`docs/contrato.md`) |
| `js/estado.js` | Pone al día los datos de versiones anteriores y comprueba las copias antes de restaurarlas |
| `js/db.js` | Guardado en el móvil (IndexedDB) y copia de seguridad |
| `data/catalogo.json` | Las 7 cadenas, cada paso con su rango para subir, su técnica, errores comunes, músculos, plazo estimado (`semanas`) y variantes por equipo |
| `data/figuras.json` | Las 8 figuras: sus pasos, qué pide cada uno de las cadenas (`pide`), qué cadenas la construyen y el equipo opcional |
| `data/movilidad.json` | El calentamiento: movimientos, zonas que preparan y qué zonas pide cada cadena y figura |
| `data/musculos.json` | Nombres de los músculos y silueta (licencia MIT, ver `LICENCIAS.txt`) |
| `manifest.webmanifest`, `sw.js`, `icons/` | Para instalarla y usarla sin conexión |
| `landing/` | Página de presentación, con las instrucciones para instalarla. Usa las figuras de `js/dibujo.js` |
| `css/letras.css`, `fonts/` | Las letras Geist e Instrument Serif, compartidas por la app y la presentación (licencia OFL, ver `LICENCIAS.txt`) |
| `docs/contrato.md` | Qué datos comparte con Plato, que coordina la suite |
| `tests/run.js` | Las pruebas |

## Cómo decide

- **Sesión de hoy.** Según cuántos días entrenas: de 1 a 3 días, cuerpo completo A/B; 5 o más, tirón,
  empuje y pierna; con 4 se añade tirón y empuje. Con 3 días salen 9 series semanales de tirón, empuje,
  pierna y core. La rotación avanza solo cuando terminas una sesión:
  si pierdes un día o una semana, retomas la que tocaba, sin acumular.
- **Plan.** Al empezar eliges qué quieres conseguir, qué días y cuántos minutos. La pantalla Plan enseña:
  - **Hitos de la semana:** se fijan al abrir la app cada semana, simulando que cumples lo que toca. Lo que no sale
    no se arrastra. Si cambias días, tiempo, equipo o figura, se rehacen.
  - **Plazo de cada figura:** cada paso tiene `semanas` [rápido, lento] entrenando 3 días. Una etapa empieza cuando
    acabas la anterior y tienes su base; como las cadenas avanzan a la vez, manda la más lenta. Con menos días se
    alarga y se recalcula desde tu nivel real. Son estimaciones propias, no datos medidos: por eso van en horquilla.
  - **Músculos que reforzar:** los que más piden los pasos que quedan, con sus series por semana.
- **Tiempo por sesión.** Si no cabe en 30 o 45 minutos, algunos ejercicios pasan a 2 series, empezando por los que
  menos ayudan a tu figura. No se quita ninguno, así que alguna sesión puede pasarse un poco.
- **Sesión corta.** Versión de 15 minutos de lo que toca: 2 series y los ejercicios que quepan, primero la figura y después lo
  que lleva más tiempo sin entrenar. Avanza la rotación y puede progresar, pero si algo no sale no cuenta como fallo.
- **Récords.** Tu mejor serie en cada ejercicio. La primera vez que haces uno no es récord: es el punto de partida.
- **Resumen semanal.** Sesiones, series, hitos, récords, pasos nuevos y músculos de cada semana, de lunes a domingo. Sale en Hoy
  hasta que entrenas en la semana nueva; si no entrenaste, no aparece.
- **Peso corporal.** Opcional, en Progreso. Compara medias de una semana con lo que has avanzado en las cadenas en las últimas 6 semanas.
  No cambia el plan, no pone metas y no se envía a Plato. Va en la copia de seguridad.
- **Mapa muscular.** Series de los últimos 7 días: enteras para el músculo principal y medias para los que ayudan.
- **Entrenador.** Dice el ejercicio, silba dos veces para empezar y una para descansar, y pasa solo a lo siguiente. Con la
  cámara cuenta las repeticiones completas, no cuenta las cortas y corrige. Si no sabe mirar un ejercicio, marca el ritmo.
  Usa la frontal con el mayor ángulo que ofrezca el móvil, enseña la imagen sin recortar y avisa si no se te ve entero.
  Cada regla está en `REGLAS` de `js/pose.js`. El vídeo no se graba ni sale del móvil: `index.html` impide conectarse a otros
  sitios, y eso bloquea también el registro de uso que MediaPipe envía a Google. No quites esa línea.
- **Clips.** 41 ejercicios tienen un vídeo corto en bucle, todos con el mismo aspecto (fondo oscuro, luz cálida y contorno
  lima). Se bajan solos la primera vez, unos 4 MB, y funcionan sin conexión. Si cambias uno, sube el número de `CLIPS` en `sw.js`.
- **Pantalla grande.** En el PC o con el móvil tumbado, el entrenador se reparte a lo ancho. Desde el PC se puede abrir en otra
  ventana o enviar a una pantalla que encuentre el navegador (Presentation API). Desde el móvil, duplicando la pantalla.
  Teclas: Intro sigue, espacio pausa y F pone pantalla completa.
- **Plato.** Si lo usas en el mismo navegador, avisa de carreras duras y puedes aplazar la pierna ese día; sus hitos se
  reajustan. Con déficit de calorías, «Fácil» suma la mitad y la descarga llega antes. Sin Plato, todo funciona igual.
- **Calentamiento.** De 3 a 5 minutos, opcional, con las zonas que pide la sesión (y la figura, si toca).
  Se puede quitar ese día o siempre, en Ajustes. No cuenta para la progresión.
- **Prueba de nivel.** La primera vez que entrenas una cadena (o si cambias su nivel en Ajustes), haces
  una serie al máximo. Si te sobra, en la misma sesión puedes probar el paso siguiente.
- **Regulador.** Cada paso tiene un rango, por ejemplo supinas de 3 a 10 reps.
  - «Fácil» y cumplido: +2 reps o +10 s. Si todas las series llegan al máximo del rango, subes de paso.
  - «En plan» y cumplido: +1 rep o +5 s. Al cumplir el máximo del rango, subes de paso.
  - «Duro» o no llegas: repites. Dos fallos seguidos: baja el objetivo y, si ya estabas abajo del rango,
    vuelves un paso atrás.
  - Tres sesiones seguidas sin avanzar: la siguiente es de descarga (2 series al 70 %).
- **Pausas y semanas malas.** Nunca se pierden pasos y siempre puedes pedir el plan normal.
  - Menos de 10 días sin entrenar: retomas la sesión que tocaba.
  - De 10 a 20 días: la primera vuelta de cada cadena es suave (2 series al 70 %).
  - 21 días o más: se vuelve a medir el nivel con una prueba, en el mismo paso.
  - Semana mala: 2 o más sesiones en 7 días con el 60 % de los ejercicios en «Duro» o sin llegar. Lo próximo es suave.
- **Cambio de días.** Sigue tocando la misma sesión; si la rotación nueva no la tiene, la más parecida.
- **Temporizador.** Al marcar una serie (✓) empieza el descanso, más largo cuanto más avanzado es el paso:
  de 1 a 3 minutos en las cadenas y de 1,5 a 3 en las figuras. Los ejercicios por segundos llevan
  cronómetro (▶), que apunta el tiempo solo. Marcar es opcional: cuentan los números de cada serie.
- **Figuras.** Eliges una como objetivo en **Árbol** y entra la primera en las sesiones que le van bien.
  Usa el mismo regulador que las cadenas. Si superas un paso pero te falta base para el siguiente, te
  quedas en él hasta que las cadenas lleguen. Cambiar de figura no borra lo avanzado. Se da por
  conseguida al llegar al mínimo del último paso, y solo con la figura real, no con un ejercicio sustituto.
- **Figuras de brazos rectos.** Front lever, back lever y planche piden al menos 3 sesiones en cada paso
  (`ritmo` en `figuras.json`) y una semana entre subidas, para dar tiempo a codos y hombros. Es una regla
  prudente, no una cifra demostrada. Las primeras pruebas de nivel quedan libres.
- **Equipo.** Cada paso tiene variantes; se usa la primera que puedes hacer con lo que tienes y siempre
  hay una sin equipo. Si cambias el equipo en Ajustes, todo se adapta.

## Probar en el ordenador

```
python -m http.server 8000
```

Abre `http://localhost:8000`. Las pruebas: `node tests/run.js` (Node 18 o más, sin instalar nada).

## Publicar una versión nueva

Sube `VERSION` en `sw.js` y `VERSION_APP` en `js/comun.js` (las pruebas comprueban que coinciden). Así
los móviles descargan la versión nueva. Si añades un archivo, añádelo también a `SHELL` en `sw.js`.

Para publicarla, igual que Táper: repositorio `dominada` en GitHub y GitHub Pages desde `main`, carpeta raíz.
Quedará en `https://davidcaptart-glitch.github.io/dominada/`.

## Cambiar el catálogo

Los datos guardan el `id` de cada paso, así que se pueden añadir pasos o cadenas sin mover a nadie de ejercicio.
No cambies ni reutilices un `id` publicado, ni toques `PASOS_V1` en `js/estado.js`: sirve para abrir datos antiguos.
Una copia se comprueba entera antes de restaurarla y se guarda de una vez; si algo falla, no cambia nada.

## Fases

1. **Entrenar hoy** (hecha): configuración, prueba de nivel, las cadenas, sesión de hoy, regulador,
   funcionamiento sin conexión y copia de seguridad.
2. **Árbol y figuras** (hecha): árbol visual, muscle-up, front lever, back lever, planche, bandera,
   handstand, flexión de pino y V-sit, con lo que te falta, bloque de figura en la sesión y equipo opcional.
3. **Regulador fino e historial** (hecha): pausas y semanas malas, cambio de días sin saltos, gráfica e
   historial por cadena, y temporizador de descanso y de aguante.
4. **Plan personal** (hecha): objetivo al empezar, plazos y etapas, hitos semanales, tiempo por sesión, fichas con
   errores y músculos, y mapa muscular.
5. **Conexión con Plato** (hecha), que coordina Dominada, Zancada y Táper.

Referencias de diseño, no de código: Kalimory (cadenas) y Dredfit (regulador). No se ha usado código de ninguna.
