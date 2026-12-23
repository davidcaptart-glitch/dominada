# Contrato de datos de Dominada con la suite

Estado: **diseñado, no implementado** salvo `cargaDelDia()` en `js/logica.js`, que ya genera el
mensaje que Dominada publicará. Cada sesión guardada lo lleva en su campo `carga`.

## Principios

1. **Cada app funciona sola.** Si no llega ningún dato de fuera, Dominada entrena igual. Si nadie lee
   lo que publica, no pasa nada.
2. **Sin servidor ni cuenta.** Los datos viajan entre apps del mismo móvil. Hay dos transportes:
   - **A. Mismo origen.** Hoy todas las apps viven en `davidcaptart-glitch.github.io/<app>/`, así que
     pueden leer la base IndexedDB `suite` (ver abajo) sin pedir nada al usuario.
   - **B. Archivo.** Si una app se vende aparte en otro dominio, el intercambio se hace con un
     archivo `.json` (Compartir o Descargar en una app y Abrir en la otra). Es el mismo documento que en A.
3. **Mensajes con versión.** Cada documento lleva `esquema` (por ejemplo, `dominada.carga.v1`). Un
   cambio que rompa la compatibilidad sube la versión y se publican las dos durante un tiempo.
4. **Solo resúmenes.** Se comparte lo que la otra app necesita, no el historial completo.
5. **Sin datos personales sensibles.** Ni peso ni salud: eso lo gestiona Plato o Objetivo.

## Sobre compartido (los dos transportes)

```json
{
  "esquema": "dominada.carga.v1",
  "origen": "dominada",
  "versionApp": 1,
  "generado": "2026-12-15T19:42:00.000Z",
  "desde": "2026-12-14",
  "hasta": "2026-12-20",
  "datos": [ ... ]
}
```

En el transporte A se guarda en la base IndexedDB **`suite`**, almacén `buzon`, con la clave igual
a `esquema`. Cada app solo escribe sus propias claves y lee las de las demás.
La ventana es de 4 semanas atrás y 2 adelante. Lo planificado se reescribe cada vez que cambia.

## 1. Lo que publica Dominada: `dominada.carga.v1`

Una entrada por día con entreno, realizado o planificado:

| Campo | Tipo | Significado |
|---|---|---|
| `fecha` | `YYYY-MM-DD` | Día local |
| `origen` | `"dominada"` | |
| `tipo` | `"fuerza"` | |
| `sesion` | `tiron` · `empuje` · `pierna` · `tiron_empuje` · `completa_a` · `completa_b` | Plantilla de la sesión |
| `estado` | `realizada` · `planificada` | Planificada = la próxima prevista según los días configurados |
| `grupos` | lista de `espalda`, `biceps`, `pecho`, `triceps`, `hombro`, `pierna`, `core` | Lo que se ha trabajado |
| `seriesEfectivas` | entero | Series con al menos 1 rep o 1 s |
| `intensidad` | `suave` · `media` · `dura` | Dura: la mitad o más de los ejercicios marcados «Duro» o de prueba. Suave: descarga o todo «Fácil» |
| `piernaDura` | booleano | Pierna en «Duro» o de prueba; Zancada lo usa para no poner series o tiradas largas justo después |

Ejemplo (es lo que devuelve `cargaDelDia()` hoy):

```json
{ "fecha": "2026-12-14", "origen": "dominada", "tipo": "fuerza", "sesion": "tiron", "estado": "realizada",
  "grupos": ["espalda", "biceps", "core"], "seriesEfectivas": 7, "intensidad": "media", "piernaDura": false }
```

Si hay una figura objetivo, su bloque suma a `grupos`, `seriesEfectivas` e `intensidad` como un ejercicio
más. El formato no cambia.

### Qué hace cada app con esto
- **Plato** sube proteína y calorías los días de fuerza, sobre todo con `intensidad: dura` y muchas
  `seriesEfectivas`, y ajusta la recuperación al día siguiente. Táper ya hace algo parecido con el
  deporte «Calistenia» y sus días fijos. Este mensaje lo sustituye por los días reales.
- **Zancada** evita poner series o tiradas largas el día siguiente a una sesión con `piernaDura`.
- **Objetivo** suma sesiones y series por semana para su resumen.

## 2. Lo que Dominada recibe de Zancada: `zancada.carga.v1`

| Campo | Tipo | Significado |
|---|---|---|
| `fecha` | `YYYY-MM-DD` | |
| `estado` | `realizada` · `planificada` | |
| `tipo` | `rodaje` · `series` · `tirada_larga` · `competicion` · `descanso` | |
| `intensidad` | `suave` · `media` · `dura` | |
| `cargaPierna` | `baja` · `media` · `alta` | |

**Uso previsto en el regulador (fase 4):**
- Si hoy o mañana hay carrera con `cargaPierna: alta`, la sesión de pierna se cambia por la
  siguiente de la rotación sin pierna, y pierna pasa al siguiente día libre.
- Con 1 a 3 días todas las sesiones son de cuerpo completo: en ese caso se quitan de la sesión `pierna` e `isquios`
  (cadena `bisagra`) en vez de cambiarla.
- Si ayer hubo carrera `dura`, la sesión de hoy no incluye pruebas de nivel de pierna.
- Nunca se salta un entreno por esto: solo se reordena.

## 3. Lo que Dominada recibe de Plato (opcional): `plato.energia.v1`

| Campo | Tipo | Significado |
|---|---|---|
| `fecha` | `YYYY-MM-DD` | |
| `deficit` | booleano | El usuario está en déficit calórico |

**Uso previsto:** en déficit, el regulador es más prudente. «Fácil» suma +1 en vez de +2 y la
descarga salta a las 2 sesiones sin avanzar en vez de 3.

## 4. Lo que Dominada publica para Objetivo: `dominada.resumen.v1`

Uno por semana (lunes):

```json
{ "semana": "2026-12-14", "sesiones": 3, "seriesEfectivas": 24, "pasosSubidos": 2,
  "cadenas": { "tiron_v": { "paso": "supinas", "objetivo": 7, "unidad": "reps" } } }
```

## Qué está hecho y qué falta

| Pieza | Estado |
|---|---|
| `cargaDelDia()` y campo `carga` en cada sesión | Hecho (fase 1) |
| Escribir `dominada.carga.v1` en el `buzon` de `suite` | Fase 4 |
| Exportar o importar como archivo | Fase 4 |
| Leer `zancada.carga.v1` y reordenar sesiones | Fase 4 |
| Leer `plato.energia.v1` | Fase 4 |
| `dominada.resumen.v1` | Fase 4 |

## Aviso sobre compartir dominio

Las apps del mismo dominio comparten también las cachés del service worker. Hoy `taper/sw.js` borra
al actualizarse todas las cachés que no son suyas. Dominada se repara sola (vuelve a guardar lo que
falta), pero conviene cambiar en Táper el filtro a `k.startsWith("taper-")`. Plato y Zancada deben
borrar solo las cachés que empiecen por su nombre.
