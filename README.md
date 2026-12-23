# Dominada

App de calistenia por cadenas de progresión. Mide tu nivel real, propone la sesión de hoy y se ajusta
sola con tus repeticiones y con cómo te ha ido. Se instala en el móvil desde el navegador, funciona sin
conexión y no tiene cuenta: tus datos se guardan solo en tu móvil (usa **Ajustes > Descargar copia de
seguridad** de vez en cuando).

## Qué hay en cada carpeta

| Archivo | Para qué sirve |
|---|---|
| `index.html`, `css/`, `js/app.js` | La interfaz: configuración inicial, Hoy, Sesión, Árbol, figuras, Progreso con gráficas y Ajustes |
| `js/logica.js` | El cerebro: variantes según el equipo, sesión de hoy, rotación y regulador. Sin pantalla, se prueba con Node |
| `js/estado.js` | Pone al día los datos de versiones anteriores y comprueba las copias antes de restaurarlas |
| `js/db.js` | Guardado en el móvil (IndexedDB) y copia de seguridad |
| `data/catalogo.json` | Las 7 cadenas, cada paso con su rango para subir, su técnica y sus variantes por equipo |
| `data/figuras.json` | Las 6 figuras: sus pasos, qué pide cada uno de las cadenas (`pide`), qué cadenas la construyen y el equipo opcional |
| `data/movilidad.json` | El calentamiento: movimientos, zonas que preparan y qué zonas pide cada cadena y figura |
| `manifest.webmanifest`, `sw.js`, `icons/` | Para instalarla y usarla sin conexión |
| `docs/contrato.md` | Qué datos compartirá con Plato, Zancada y Objetivo |
| `tests/run.js` | Las pruebas |

## Cómo decide

- **Sesión de hoy.** Según cuántos días entrenas: de 1 a 3 días, cuerpo completo A/B; 5 o más, tirón,
  empuje y pierna; con 4 se añade tirón y empuje. Con 3 días salen 9 series semanales de tirón, empuje,
  pierna y core. La rotación avanza solo cuando terminas una sesión:
  si pierdes un día o una semana, retomas la que tocaba, sin acumular.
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

Sube `VERSION` en `sw.js` y `VERSION_APP` en `js/app.js` (las pruebas comprueban que coinciden). Así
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
2. **Árbol y figuras** (hecha): árbol visual, muscle-up, front lever, back lever, planche, bandera y
   handstand, con lo que te falta, bloque de figura en la sesión y equipo opcional.
3. **Regulador fino e historial** (hecha): pausas y semanas malas, cambio de días sin saltos, gráfica e
   historial por cadena, y temporizador de descanso y de aguante.
4. Interconexión con Plato, Zancada y Objetivo según `docs/contrato.md`.

Referencias de diseño, no de código: Kalimory (cadenas) y Dredfit (regulador). No se ha usado código de ninguna.
