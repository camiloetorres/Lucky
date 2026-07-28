# Flujo de Onboarding

> Transcrito de `docs/original-pdfs/flujo-onboarding.pdf`. Este Markdown es
> ahora la versión viva; el PDF queda como respaldo.

**Objetivo:** que el usuario llegue a su primera lección completada en menos de
4 minutos. Cada paso extra antes de esa primera victoria cuesta usuarios.

**Regla de oro:** no pedir registro hasta después del test. Duolingo aprendió
esto tarde; pedir email al inicio mata ~20-40% del funnel. El usuario invierte
3 minutos, ve su nivel, y ahí crear cuenta se siente como "guardar mi progreso"
y no como un peaje.

## Mapa de pantallas

```
[0] Landing / Splash
       │
       ▼
[1] ¿Por qué quieres aprender inglés?      → UserGoal.reason
       │
       ▼
[2] ¿Cuánto tiempo al día?                 → UserGoal.dailyMinutesGoal
       │
       ▼
[3] Elige tus intereses (mín. 3)           → UserInterest[]
       │
       ▼
[4] ¿Ya sabes algo de inglés?
       ├── "Soy principiante"  → nivel A1, salta el test
       └── "Sé algo"           → [5]
       │
       ▼
[5] Test adaptativo (12-18 preguntas)      → PlacementTest
       │
       ▼
[6] 🎉 Resultado: "Tu nivel es A2"          ← momento de mayor motivación
       │
       ▼
[7] CREAR CUENTA (email / Google)          → User
       │
       ▼
[8] Elige tu tutor                         → User.selectedTutorId
       │
       ▼
[9] Recordatorios: hora + canal            → NotificationPreference
       │
       ▼
[10] Primera lección ✅                     → onboardingStep = COMPLETED
```

**Estado antes del paso 7:** todo se guarda en localStorage / AsyncStorage bajo
una `sessionId` anónima, y se hace merge al crear la cuenta. Nada se pierde si
el usuario refresca.

## Detalle por pantalla

### [1] Motivación

Una pregunta, opciones grandes con emoji. Trabajo 💼 · Viajes ✈️ · Estudios 🎓 ·
Migrar 🌎 · Series y música 🎬 · Familia 👨‍👩‍👧

**Para qué sirve realmente:** personaliza el copy de los recordatorios ("Tu
ascenso no se va a esperar 😉") y el vocabulario de las primeras unidades. No es
decorativo.

### [2] Compromiso diario

5 / 10 / 15 / 30 min. Etiquetas: Casual · Constante · Serio · Intenso.

Este número define `targetValue` de los `DailyTask` y la hora sugerida de
recordatorio.

### [3] Intereses

Grid de chips, mínimo 3, máximo 8. Tecnología, negocios, viajes, deportes,
música, cine, gastronomía, salud, videojuegos, arte, ciencia, moda.

Alimentan `LessonInterest` (qué lecciones priorizar) y el campo `topic` de las
conversaciones con el tutor. **Este es tu diferenciador frente a Duolingo:** si
al usuario le gusta el fútbol, su tutor habla de fútbol.

### [4] Autodeclaración

Bifurcación simple. Si dice principiante → `currentLevel = A1`, `TEST_DONE`,
directo al paso 6 con un mensaje distinto ("Empezamos desde cero, perfecto").

### [5] Test adaptativo

Algoritmo: IRT de 1 parámetro (modelo de Rasch). Suena complejo pero son
~40 líneas.

```
θ (habilidad) inicial = 0.0
Repetir:
  1. Elegir la pregunta activa cuya dificultad b esté más cerca de θ
     (que no se haya usado, balanceando GRAMMAR/VOCABULARY/LISTENING)
  2. El usuario responde
  3. Actualizar θ:
        P = 1 / (1 + e^(-(θ - b)))
        θ = θ + K * (respuesta - P)        // K ≈ 0.5, decrece con n
  4. Calcular error estándar SE(θ)

Parar cuando: SE < 0.35  ó  n = 18  ó  n ≥ 12 y SE < 0.45
```

Mapeo θ → CEFR:

| θ           | Nivel |
| ----------- | ----- |
| < -1.5      | A1    |
| -1.5 a -0.5 | A2    |
| -0.5 a 0.7  | B1    |
| 0.7 a 1.8   | B2    |
| > 1.8       | C1    |

**Composición del banco:** ~150 preguntas para arrancar. 40% gramática, 30%
vocabulario, 30% listening. Distribuidas uniformemente en dificultad de -2.5 a
+2.5.

**UX:** barra de progreso sin número exacto de preguntas (es adaptativo, varía).
Sin cronómetro visible — genera ansiedad y arruina la medición. Sí se guarda
`responseMs` en silencio.

> Implementado en `packages/placement`. Ver `docs/motor-nivelacion.md` para dos
> desviaciones necesarias: los umbrales de SE y la estimación final de θ.

### [6] Resultado

Pantalla celebratoria. Nivel + desglose por habilidad (barras) + "esto es lo que
vas a lograr en 3 meses". Es el pico emocional del funnel; aquí es donde se pide
la cuenta.

### [7] Registro

Email + contraseña, Google, Apple. Un solo tap si es OAuth. Copy: "Guarda tu
progreso", nunca "Regístrate".

### [8] Selección de tutor

3-4 tutores gratis + 2 premium (con candado — primer roce con el paywall, suave).

Cada tarjeta: avatar, nombre, acento, un audio de 5 segundos de su voz real, y
una frase de personalidad. Escuchar la voz antes de elegir sube muchísimo el
apego.

### [9] Recordatorios

Hora (prellenada según el compromiso del paso 2) + canales.

⚠️ **WhatsApp requiere manejo especial:** opt-in explícito y separado, con texto
claro de que recibirá mensajes. Guarda `whatsappOptInAt`. Meta suspende cuentas
por opt-ins ambiguos, y cada mensaje cuesta dinero. Sugerencia: ofrecer WhatsApp
solo a usuarios premium o después del día 3 — así el costo se paga solo.

### [10] Primera lección

Ajustada al nivel detectado y al interés principal. Debe ser fácil de ganar:
3 estrellas casi garantizadas. La primera experiencia debe ser una victoria.

## Endpoints (NestJS)

```
POST   /onboarding/session                → { sessionId }  anónimo
PATCH  /onboarding/session/:id/goal       → { reason, dailyMinutesGoal }
PATCH  /onboarding/session/:id/interests  → { interestIds[] }
POST   /placement/start                   → { testId, firstQuestion }
POST   /placement/:testId/answer          → { nextQuestion } | { finished: true }
GET    /placement/:testId/result          → { level, score, breakdown }
POST   /auth/register                     → { user, tokens }   body incluye sessionId
POST   /auth/oauth/google
GET    /tutors                            → lista filtrada por plan
PATCH  /users/me/tutor                    → { tutorId }
PUT    /users/me/notifications            → prefs
GET    /users/me/path                     → ruta de aprendizaje generada
```

## Generación de la ruta de aprendizaje

Al terminar el onboarding, un job construye la ruta:

1. Cargar el `Course` del nivel detectado.
2. Ordenar unidades por `sortOrder`.
3. Dentro de cada unidad, subir de prioridad las lecciones que hacen match con
   `UserInterest`.
4. Desbloquear la unidad 1 (`AVAILABLE`), el resto `LOCKED`.
5. Insertar una lección `CONVERSATION` con el tutor cada 4-5 lecciones.
6. Crear los `DailyTask` del día según `dailyMinutesGoal`.

Si el test mostró una habilidad muy por debajo (ej. listening 40 vs gramática
75), inyectar 2-3 lecciones de refuerzo de esa habilidad al inicio.

> El motor ya devuelve esas habilidades en `PlacementResult.weakSkills`.

## Métricas a instrumentar desde el día 1

- Drop-off por pantalla (la [5] y la [7] son las críticas)
- % que completa el test vs lo abandona
- Tiempo total del onboarding (meta: < 4 min)
- % que llega a la primera lección completada
- D1 / D7 retention segmentado por nivel detectado y por motivación

## Siguiente paso sugerido

Con esto definido, lo natural es: (a) el motor del test adaptativo en código,
(b) el seed de datos (intereses, tutores, banco de preguntas), o (c) los
wireframes de estas 10 pantallas.

*(a) y (b) están hechos.*
