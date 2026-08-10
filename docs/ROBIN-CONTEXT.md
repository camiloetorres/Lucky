# Robin — Contexto del proyecto

> Documento de traspaso. Súbelo al inicio de cualquier sesión nueva (o guárdalo
> en el Proyecto de Claude) para que el contexto se recupere completo.
>
> Transcrito de `docs/original-pdfs/ROBIN-CONTEXT.pdf`. Este Markdown es ahora
> la versión viva; el PDF queda como respaldo.

## Qué es Robin

Plataforma para aprender inglés, diseñada exclusivamente para hispanohablantes.
Web primero, Android después.

El diferenciador no es el contenido, es el **tutor IA con personalidad elegible +
práctica real de speaking**, y el hecho de que todo está pensado para el
hispanohablante (explicaciones en español, falsos amigos, errores típicos de
nuestra gramática). Los competidores globales (Duolingo, Talkpal, Praktika,
Speak) son multiidioma y genéricos.

## Nombre

**Robin.** Elegido porque:

- un hispanohablante de nivel A1 lo escribe bien al primer intento en Play Store
  (ya conoce Robin Hood);
- es ave (mascota, un petirrojo) y nombre de persona a la vez, así que el tutor
  por defecto se llama Robin;
- 5 letras, se ve limpio en un ícono.

Descartados tras verificación: **Lark** (ByteDance, marca registrada), **Unmute**
(ya existe "Unmute: Speak Daily" en App Store, categoría casi idéntica), **Pal**
(saturado: LinguaPal, Talkpal), **Perch** (Catapult Sports).

**Riesgo conocido:** "Robin" es palabra común y existe Robin AI (contratos
legales, otro sector). Por eso registrar el compuesto: *Robin English* o
*Hey Robin*.

Dominios objetivo: `heyrobin.app`, `robinenglish.com`.

## Modelo de negocio

- Free con publicidad (AdSense web / AdMob Android)
- Premium 5 USD/mes sin publicidad
- Pagos: Stripe en web + Google Play Billing en Android (obligatorio, 15% de comisión)

## Stack técnico decidido

| Capa            | Elección                                          |
| --------------- | ------------------------------------------------- |
| Web             | Next.js 15 + TypeScript + Tailwind + shadcn/ui     |
| Android         | Kotlin nativo (Jetpack Compose)                    |
| Backend         | NestJS (Node + TypeScript)                        |
| DB              | PostgreSQL (Supabase o Neon) + Prisma             |
| Cache / colas   | Redis (Upstash) — rachas, sesiones, recordatorios  |
| Tutor IA        | Claude API                                        |
| Speech-to-text  | Whisper                                           |
| Text-to-speech  | ElevenLabs                                        |
| Email           | Resend                                            |
| WhatsApp        | WhatsApp Cloud API (Meta)                         |
| Push            | FCM                                               |
| Diseño UI       | Figma                                             |
| Diseño DB       | dbdiagram.io → Prisma como fuente de verdad       |

**Revisada (2026-08-10):** el cliente Android pasa de React Native/Expo a
**Kotlin nativo + Jetpack Compose**, para tener acceso directo a `SpeechRecognizer`
/ `TextToSpeech` y mejor integración con Play Billing. No vive dentro de este
monorepo pnpm (Kotlin no encaja en un workspace de Node): el proyecto está en
`C:\ProuectoLucky\Lucky Movil`, como repositorio aparte. Consume `apps/api` por
HTTP igual que lo haría cualquier otro cliente — el backend, la base de datos y
las reglas de negocio de este documento no cambian.

## Archivos que ya existen

1. **`packages/database/prisma/schema.prisma`** — schema completo, 10 módulos:
   usuarios/auth · metas e intereses · test de nivelación · contenido
   (curso → unidad → lección → ejercicio) · progreso, estrellas y XP · rachas y
   tareas diarias · tutor IA y conversaciones · suscripciones · notificaciones ·
   examen objetivo y plan de estudio
2. **`docs/flujo-onboarding.md`** — 10 pantallas, algoritmo del test adaptativo,
   endpoints, generación de la ruta de aprendizaje, métricas.
3. **`packages/database/prisma/seed.ts`** — 14 intereses, 7 tutores (con el
   system prompt completo de Robin y de Nora, la de exámenes), curso A1 unidad 1.
   El banco de nivelación vive aparte en `placement-questions.ts`: **131
   preguntas** repartidas sin huecos entre -2.5 y +2.5 de dificultad.
4. **`packages/placement/`** — motor del test adaptativo (IRT / Rasch) con
   62 tests, incluida la calibración medida. Ver `docs/motor-nivelacion.md`.
5. **`apps/api/src/exam/ielts.ts`** — conocimiento de IELTS General Training:
   equivalencias banda ↔ CLB ↔ CEFR, las 4 partes con sus trampas para el
   hispanohablante, descriptores de banda de speaking. Puro y testeado.
6. **`apps/api/src/interview/`** — entrevista conversacional del onboarding.
7. **`apps/api/src/speaking/`** — prueba oral con formato IELTS Speaking.
8. **`apps/api/src/study-plan/`** — diseño del programa por semanas.
9. **`apps/web/src/app/tutor/page.tsx`** — el onboarding entero por voz.

## El onboarding conducido por el tutor

El usuario nunca rellena un formulario para empezar. El flujo es:

1. **Entrevista** (`POST /interview/start`) — el tutor habla en español y
   pregunta, uno por turno: para qué necesita el inglés, qué examen le piden,
   si tiene fecha y puntaje objetivo, qué le interesa, cuánto tiempo tiene y
   qué intentó antes. Al cerrar emite `[ENTREVISTA_COMPLETA]` (marca interna,
   nunca se le muestra) y `POST /interview/:id/finish` extrae los datos con
   salida estructurada y los vuelca en la sesión anónima.
2. **Test adaptativo** (`/placement/*`) — sin cambios: mide gramática,
   vocabulario y listening con el motor de Rasch.
3. **Prueba oral** (`/speaking/*`) — el tutor hace de examinador de IELTS
   Speaking (Parts 1-3) y **no corrige durante la prueba**. Al terminar, una
   llamada aparte puntúa los 4 criterios contra los descriptores oficiales.
   El nivel final combina escrito y hablado con `combineLevels`, que redondea
   hacia abajo a propósito.
4. **Plan** (`POST /study-plan/preview`) — el tutor diseña el programa semana a
   semana con clases de vocabulario, gramática y speaking (más listening,
   reading, writing, técnica de examen y simulacros si hay examen). La vista
   previa no persiste nada: es el gancho para pedir la cuenta.

5. **Guardar el plan** — la pantalla de registro va al final, debajo del plan.
   El copy habla de lo que conserva, nunca de "crear una cuenta". `POST
   /auth/register` hace el merge y **adopta la vista previa que el usuario
   acaba de aprobar** (`OnboardingSession.planPreview`), sin volver a llamar al
   modelo: el registro tarda 0,4 s y el plan guardado es exactamente el que vio.
   `planSaved` en la respuesta dice si se pudo. `POST /study-plan/generate`
   existe para regenerarlo más adelante.

## Pantallas

| Ruta        | Qué es                                                              |
| ----------- | ------------------------------------------------------------------- |
| `/`         | Portada. Los enlaces cambian según si hay sesión (`StartLinks`).      |
| `/tutor`    | El onboarding completo por voz. Redirige a `/inicio` si ya hay cuenta.|
| `/entrar`   | Login para volver al día siguiente.                                   |
| `/inicio`   | Pantalla principal: nivel, racha, examen, la semana en curso del plan.|
| `/hablar`   | Conversación libre con el tutor, con las correcciones aparte.         |
| `/clase/[itemId]` | Una clase del plan, conducida por el tutor.                     |
| `/tutores`  | Elegir tutor: cara, acento y muestra de voz.                          |

## Trabajos automáticos

**Tareas diarias: perezosas, no por cron.** `ProgressService.ensureTodayTasks()`
las crea cuando el usuario las mira o cuando estudia. Un cron a medianoche
falla si el servidor estuvo caído, se descuadra con las zonas horarias y deja
al usuario sin tareas justo el día que vuelve. Así se autorepara, y quien no
abre la app no genera filas que nadie va a mirar.

**Recordatorios: cron cada hora**, no diario (`RemindersService`). Cada usuario
eligió a qué hora quiere que le escriban y vive en su zona horaria: un cron
diario le mandaría el aviso a las 3 de la mañana a media base. Cada ejecución
solo toca a quien, en SU hora local, es justo la hora que pidió. No se insiste
al mismo usuario hasta pasados `DAYS_BETWEEN_REMINDERS` días, y hay tope de
200 por ejecución para no dar un pico a Meta.

## Identidad

El logo es una **guacamaya bandera** (*Ara macao*), la de la Amazonía
colombiana, dibujada en SVG (`components/Guacamaya.tsx`). Sus colores —
escarlata, amarillo y azul — son también los de la bandera de Colombia. No es
una imagen: escala sin pixelarse y no depende de ningún servidor de assets.

## Tutores

Siete, con cuatro acentos: americano, británico, australiano y **sudafricano**
(Thandi). El acento decide el locale de la voz (`ACCENT_LOCALE`) y la bandera
que se muestra. `en-ZA` casi nunca está instalado en Windows, así que la voz
cae a otra en inglés: se pierde el acento, no la clase.

Los retratos son **ilustraciones vectoriales, no fotos**: una foto de una
persona que no existe confunde sobre si el tutor es humano, y una de alguien
real necesita derechos de imagen. `Tutor.imageUrl` sustituye la ilustración
cuando haya arte definitivo; `Tutor.avatarKey` decide qué dibujo se pinta.

## Cada clase son tres bloques

Una clase de 15 minutos es **5 de gramática, 5 de lectura y 5 de conversación**
(`lessonSegments`). Antes cada clase era una sola actividad, y como el canal
siempre es conversar, todas acababan sintiéndose igual: una charla. Con los
tres bloques cambia la modalidad dentro de la misma sesión y se cubren las tres
destrezas cada día.

Los tres bloques giran sobre el mismo tema: la regla que se explica es la que
aparece en el texto, y de eso es de lo que se habla al final. El `kind` del
ítem deja de ser la única actividad y pasa a ser el eje; se lleva los minutos
sobrantes cuando la duración no es divisible entre tres.

Los simulacros (`MOCK_EXAM`) y las tareas de escritura (`WRITING`) **no se
parten**: solo tienen sentido enteros.

## Las clases del plan las da el tutor

No hay contenido sembrado para casi ningún nivel (`StudyPlanItem.lessonId` es
null en la práctica), así que la clase la conduce el tutor a partir de los
`focusPoints` que el plan ya fijó. `lessonPrompt()` cambia el modo de
conducción según `kind`: una clase de vocabulario no se da como una de
gramática.

La clase se marca hecha **en el servidor** cuando el tutor emite
`[CLASE_COMPLETA]`, no cuando lo pide el cliente: si al usuario se le cae la
pestaña en el último turno, ya pagó la clase y tiene que contar. Salir a
medias la deja `IN_PROGRESS` y se retoma donde estaba.

Cuando exista contenido real, las clases con `lessonId` irán a un reproductor
de lecciones y esto se queda para las que no lo tengan.

El access token dura 15 minutos y el cliente lo renueva solo con el refresh
token (`request()` reintenta una vez ante un 401). El refresh token se rota al
usarlo, así que los refrescos concurrentes comparten una única promesa: dos a
la vez invalidarían la sesión.

## Voz

Hoy corre con la Web Speech API del navegador (`apps/web/src/lib/voice.ts`):
coste cero, sin API keys, funciona en Chrome/Edge. La interfaz `VoiceProvider`
es el punto de cambio: para pasar a ElevenLabs + Whisper se escribe otro
provider y `getVoiceProvider()` decide cuál. La UI no se toca.

## Decisiones tomadas (no volver a discutir sin motivo)

1. **No pedir registro hasta después del test de nivel.** Todo el onboarding
   corre con sesión anónima en localStorage/AsyncStorage y hace merge al crear
   la cuenta. Pedir email al inicio cuesta 20-40% del funnel.
2. **Test adaptativo con IRT (modelo de Rasch)**, no test fijo. *(Revisada.)*
   Los umbrales del documento original (SE < 0.35) eran **inalcanzables**: con
   Rasch el suelo es SE = 2/√n, o sea 0.47 con 18 preguntas. `CALIBRATED_CONFIG`
   los sustituye por 14-22 preguntas con umbrales de 0.45 / 0.50, elegidos
   midiendo 1.000 usuarios simulados. Ver `docs/motor-nivelacion.md`.

   **El test acierta el nivel ~80% de las veces** (49/60 medido contra el banco
   real). Los extremos salen perfectos, las bandas centrales rondan el 75%. Es
   el techo de un Rasch de un parámetro, no un bug. Por eso el nivel final se
   combina con la prueba oral.
3. **WhatsApp: opt-in explícito y separado.** *(Revisada.)* Ahora se pide en el
   registro, con casilla **desmarcada** y fuera de cualquier otra aceptación,
   porque Meta suspende cuentas por opt-in ambiguo. Hacen falta las dos cosas
   —casilla marcada y número válido— para sellar `whatsappOptInAt`; sin ese
   sello `NotificationsService` no envía nada. Cada mensaje se registra en
   `NotificationLog` con su `costUsd`: Meta cobra por conversación iniciada.
   Sin credenciales de Meta los mensajes se encolan como QUEUED y se registran
   en el log de la aplicación, pero no salen.
4. **Nada de "vidas"/corazones agresivos al estilo Duolingo.** Suben el churn y
   chocan con una propuesta de valor basada en el tutor conversacional. Sí:
   rachas, XP, estrellas por lección, tareas diarias.
5. **Repaso espaciado SM-2** ya modelado en `UserLessonProgress`
   (`reviewDueAt`, `reviewInterval`, `easeFactor`).
6. **Resumen de conversación** en `Conversation.summary` para no reenviar todo
   el historial al modelo en cada turno (control de costo de tokens).
7. **Examen objetivo: IELTS General Training.** Es el que pide Canadá para
   Express Entry y residencia permanente. CELPIP queda modelado en el enum
   `ExamTarget` pero sin contenido todavía.
8. **El examinador y el evaluador son llamadas distintas.** El tutor que
   conduce la prueba oral no la puntúa: la transcripción se evalúa aparte con
   los descriptores oficiales. Mezclarlos hace que se ablande al puntuar, y una
   banda inflada construye el plan sobre una mentira.
9. **El nivel final redondea hacia abajo** (`combineLevels`). Quien reconoce
   gramática B2 pero no habla por encima de A2 no es B2 en la práctica.
10. **La entrevista va en español**, no en inglés. Es la primera conversación y
    el usuario puede ser A1: asustarlo en el minuto uno es la forma más rápida
    de perderlo. La prueba oral sí va en inglés.
11. **El plan tiene dos niveles de detalle.** Todas las semanas llevan un tema
    de una línea (`StudyPlan.weekThemes`); solo las 4 primeras se desglosan en
    clases (`StudyPlanItem`). Pedirle al modelo ~100 clases descritas de golpe
    tardaba 4 minutos, se pasaba de 32k tokens de salida y devolvía JSON roto.
    Además era inútil: para la semana 12 el usuario ya tiene otro nivel.
12. **La entrevista y la prueba oral tienen tope de turnos** con red de
    seguridad en código (`INTERVIEW_MAX_TURNS`, `SPEAKING_MAX_TURNS`). Si el
    modelo no emite la marca de cierre, la fase se cierra igual: dejar al
    usuario atascado en la primera pantalla es el peor fallo posible.
13. **Los fallos de la API de Claude se traducen** en `toUserFacingError`.
    Quedarse sin créditos llega como un `400 invalid_request_error`, no como un
    402, así que hay que mirar el mensaje.
14. **El registro adopta el plan, no lo regenera.** La vista previa se guarda
    en `OnboardingSession.planPreview` y el registro la persiste tal cual.
    Regenerarlo daría un plan distinto del que el usuario acaba de aprobar y
    costaría minuto y medio más justo después de dar el correo.

## Pendientes inmediatos

- [x] Motor del test adaptativo (IRT) en código
- [x] Entrevista conversacional, prueba oral y diseño del plan
- [x] Onboarding por voz en la web
- [ ] **Poner `ANTHROPIC_API_KEY` en `.env`** — sin ella el tutor devuelve 503
- [x] Banco de preguntas ampliado a 131, sin huecos de dificultad
- [x] Listening que se puede escuchar (locución con la voz del navegador)
- [ ] `voiceId` reales de ElevenLabs para los 6 tutores + provider de ElevenLabs
- [ ] Grabar audios de listening reales (hoy se locutan con síntesis de voz,
      que mide bien pero suena a robot)
- [x] Pantalla de registro al final del plan
- [x] Login, pantalla de inicio y conversación libre con el tutor
- [ ] Contenido real de examen: cursos B1/B2 y ejercicios de las 4 partes de IELTS
- [ ] Detallar el siguiente bloque de 4 semanas cuando el usuario lo alcance
- [x] Completar una clase suma XP y racha (`ProgressService`)
- [x] Guacamaya, tutores con acento e imagen, WhatsApp en el registro
- [ ] **Credenciales de WhatsApp Cloud API** y plantillas aprobadas en Meta:
      sin eso los avisos se encolan pero no salen
- [x] Tareas diarias que se recrean solas y cron horario de recordatorios
- [ ] `voiceId` de ElevenLabs, incluido `en-ZA` para Thandi
- [ ] Reproductor de lecciones y ejercicios (bloqueado por falta de contenido;
      mientras tanto la clase la da el tutor)
- [ ] Pantalla para cambiar de tutor (hoy se asigna el de la entrevista)
- [ ] Ejercicios de las lecciones 2 y 3 de la unidad 1
- [ ] Comprar dominio y verificar marca (SIC Colombia + USPTO)

## Errores de hispanohablantes — lista viva

Esta lista es el foso competitivo. Ampliar con lo que se observe de usuarios
reales. Está codificada en el enum `ErrorType` del schema y en el system prompt
de los tutores.

**Falsos amigos:** actually ≠ actualmente · assist ≠ asistir · realize ≠ realizar ·
carpet ≠ carpeta · embarrassed ≠ embarazada · exit ≠ éxito · library ≠ librería ·
sensible ≠ sensible · support ≠ soportar

**Errores gramaticales típicos:**

- Omitir el sujeto ("Is raining" → "It is raining")
- "I have 25 years" → "I am 25 years old"
- Confundir do/does/did en preguntas
- Añadir "e" antes de s+consonante ("espeak", "estudent")
- Orden adjetivo-sustantivo ("house big" → "big house")
- Confundir make/do, say/tell, in/on/at
- fifteen vs fifty (el acento cambia la sílaba tónica)
