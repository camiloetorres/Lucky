# Motor de nivelación adaptativa (`@robin/placement`)

Implementa el algoritmo del paso [5] del onboarding: IRT de 1 parámetro
(modelo de Rasch). TypeScript puro, sin dependencias de Prisma ni de Nest, para
poder testearlo aislado y reusarlo en web y Android.

```
packages/placement/src/
  types.ts        interfaces y configuración
  config.ts       DEFAULT_CONFIG, CALIBRATED_CONFIG, minAchievableSe()
  rasch.ts        el modelo: P, θ incremental, información, SE, MLE
  cefr.ts         mapeo θ → CEFR
  selector.ts     qué pregunta sirve ahora (cuota 40/30/30 + cercanía a θ)
  engine.ts       orquestación: estado, regla de parada, resultado
  simulation.ts   bancos y usuarios sintéticos para tests y calibración
```

## Uso

```ts
import {
  createState, recordAnswer, shouldStop, buildResult, selectNextItem,
} from '@robin/placement';

let state = createState();

while (!shouldStop(state)) {
  const item = selectNextItem(bank, state.theta, state.answers, DEFAULT_CONFIG);
  if (!item) break;                       // banco agotado
  const correct = await preguntarAlUsuario(item);
  state = recordAnswer(state, item, correct).state;
}

const { level, breakdown, weakSkills } = buildResult(state);
```

`recordAnswer` devuelve además `thetaBefore`, `thetaAfter` y `seAfter`: eso es
justo lo que guarda `PlacementAnswer` para poder auditar y recalibrar después.

Para quien se autodeclara principiante en el paso [4], `beginnerResult()`
devuelve A1 sin inventar una medición.

---

## Dos desviaciones respecto al documento original

Ambas salieron de escribir los tests. Están implementadas y documentadas en el
código; la primera necesita una decisión de producto.

### 1. Los umbrales de SE no son alcanzables ⚠️ decisión pendiente

`flujo-onboarding.md` dice: *parar cuando SE < 0.35, o n = 18, o n ≥ 12 con
SE < 0.45.*

En un modelo de Rasch la información de una pregunta es `P·(1−P)`, con máximo
`0.25` cuando su dificultad coincide exactamente con θ. Como `SE = 1/√I`:

```
SE ≥ 2/√n
```

| preguntas | SE mínimo posible |
| --------- | ----------------- |
| 12        | 0.577             |
| 18        | 0.471             |
| 33        | 0.348             |

Los umbrales de 0.35 y 0.45 quedan **por debajo del suelo teórico**, así que no
se cumplen nunca: el test siempre llega a 18 preguntas. Funciona y mide bien,
pero pierde la parte de "termina en 12-18 preguntas" — siempre son 18.

Está verificado en un test (`engine.test.ts`, bloque *reglas de parada frente al
suelo teórico de Rasch*).

**Opciones:**

| | Qué implica |
| --- | --- |
| **A. Umbrales calibrados** (`CALIBRATED_CONFIG`, SE 0.50 / 0.56) | El test termina entre 12 y 18 preguntas como se diseñó. Un minuto menos de onboarding. Es lo recomendado. |
| **B. Dejar 18 fijas** (`DEFAULT_CONFIG`) | Máxima precisión, test siempre igual de largo. Si son siempre 18, el algoritmo adaptativo sigue sirviendo para *elegir* preguntas, no para acortar. |
| **C. Pasar a 2 parámetros (2PL)** | Añadir discriminación `a` a cada pregunta. Con `a ≈ 1.5` sí se alcanza SE < 0.35 en ~18. Cuesta calibrar `a` con datos reales; no se puede estimar a ojo como `b`. |

Por ahora `DEFAULT_CONFIG` mantiene los números del documento y
`CALIBRATED_CONFIG` ofrece la opción A. Cambiar el default es una línea.

### 2. El θ final se estima con máxima verosimilitud

El ajuste incremental `θ += K·(u−P)` del documento es correcto para elegir la
siguiente pregunta, pero con 18 respuestas y K decreciente se queda **encogido
hacia el centro**: un usuario de habilidad real −2 se estima en ≈ −1.1.

Eso cae en A2 en vez de A1, y manda a un principiante a contenido demasiado
difícil — justo lo contrario de lo que busca la pantalla [10] ("la primera
experiencia debe ser una victoria").

El motor combina las dos cosas, que es la práctica habitual en tests adaptativos:

- **θ incremental** → seleccionar preguntas y evaluar la regla de parada (rápido,
  estable, no se dispara con los primeros aciertos);
- **θ por MLE** sobre el patrón completo → nivel final y desglose por habilidad
  (`mleTheta`, Newton-Raphson, ~30 líneas).

Con patrón perfecto (todo correcto o todo incorrecto) la verosimilitud no tiene
máximo finito: se recorta a ±3, que da C1 y A1 respectivamente.

---

## Detalles de implementación que no estaban en el documento

- **Exposición del banco.** Servir siempre la pregunta más cercana a θ significa
  que todos los usuarios de un mismo nivel ven exactamente el mismo test, y el
  banco se quema. El selector toma las `exposureWindow` (3) más cercanas y elige
  una al azar. Con `exposureWindow: 1` el motor es determinista, que es como
  corren los tests.
- **Desempate estable.** Ante dos preguntas equidistantes de θ se desempata por
  `id`, no por el orden en que las devolvió la base de datos.
- **Banco agotado.** Con 16 preguntas en el seed y un máximo de 18, el banco se
  acaba antes que el test. `selectNextItem` devuelve `null` y el motor cierra el
  test en vez de romperse. Deja de importar cuando el banco llegue a ~150.
- **Habilidades débiles.** `weakSkills` marca las que están ≥ 20 puntos por
  debajo de la media, exigiendo mínimo 2 preguntas de esa habilidad: con una
  sola el dato es ruido. Es la entrada del paso 6 de la generación de ruta
  ("inyectar 2-3 lecciones de refuerzo").

## Calibración del banco

`simulation.ts` sirve para validar el banco antes de tener usuarios reales:

```ts
const bank = buildSyntheticBank(150);
const rng = seededRng(42);
const { result } = runPlacement(bank, simulatedLearner(-1.2, rng), DEFAULT_CONFIG, rng);
```

Cuando haya usuarios reales, recalibrar `difficulty` con `timesServed` y
`timesCorrect` de `PlacementQuestion`: la dificultad empírica en escala logit es
`b = -ln(aciertos / fallos)`.

## Tests

57 tests en `pnpm --filter @robin/placement test`. Cubren el modelo, el mapeo
CEFR, el selector, las reglas de parada, la convergencia contra usuarios
simulados y los casos límite (banco agotado, patrones perfectos, una sola
pregunta por habilidad).
