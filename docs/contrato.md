# Contrato de datos de Dominada con la suite

Estado: **conectada con Plato** desde la versión 7 (`js/suite.js`). Plato coordina la suite: Dominada le
manda sus entrenos y lee de él la semana. Con Zancada, Táper y Objetivo no habla directamente.
El contrato común está en `docs/contrato-suite.md` de Plato; si algo difiere, manda ese.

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
| `tipo` | `fuerza` · `descanso` | Descanso solo en días previstos |
| `minutos` | entero, opcional | Lo que duró, si el reloj de la sesión es creíble, o lo previsto |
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

## 2. Lo que Dominada recibe de Plato: `plato.semana.v1`

Un elemento por día con `fecha`, `deficit`, `carrera` (`no`, `suave`, `dura`, `larga`), `evita_pierna` y `pierna_dura`.
Plato ya ha mirado las carreras de Zancada, así que Dominada no las lee.

- **`evita_pierna`:** si hoy toca `pierna` o `bisagra`, se ofrece dejarla para otro día. Al aceptar, el cuerpo completo
  se hace sin pierna. En la rotación de 4 o más días se adelanta la sesión siguiente y pierna queda pendiente.
  No se ofrece si hace más de 8 días que no se entrena pierna. Nunca se salta un entreno por esto.
- **`deficit`:** «Fácil» suma +1 en vez de +2 y la descarga salta a las 2 sesiones sin avanzar en vez de 3.

## 3. Lo que Dominada publica para Objetivo: `dominada.resumen.v1`

Uno por semana (lunes):

```json
{ "semana": "2026-12-14", "sesiones": 3, "seriesEfectivas": 24, "pasosSubidos": 2,
  "cadenas": { "tiron_v": { "paso": "supinas", "objetivo": 7, "unidad": "reps" } } }
```

## Qué está hecho y qué falta

| Pieza | Estado |
|---|---|
| `cargaDelDia()` y campo `carga` en cada sesión | Hecho (fase 1) |
| Escribir `dominada.carga.v1` en el `buzon` de `suite` | Hecho (versión 7) |
| Exportar los entrenos como archivo | Hecho (versión 7) |
| Leer `plato.semana.v1`: aplazar pierna y prudencia con déficit | Hecho (versión 7) |
| `dominada.resumen.v1` | Fase 6 |

## Aviso sobre compartir dominio

Las apps del mismo dominio comparten también las cachés del service worker. Hoy `taper/sw.js` borra
al actualizarse todas las cachés que no son suyas. Dominada se repara sola (vuelve a guardar lo que
falta), pero conviene cambiar en Táper el filtro a `k.startsWith("taper-")`. Plato y Zancada deben
borrar solo las cachés que empiecen por su nombre.
