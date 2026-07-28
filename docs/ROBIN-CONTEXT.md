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
| Android         | React Native + Expo                               |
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

## Archivos que ya existen

1. **`packages/database/prisma/schema.prisma`** — schema completo, 9 módulos:
   usuarios/auth · metas e intereses · test de nivelación · contenido
   (curso → unidad → lección → ejercicio) · progreso, estrellas y XP · rachas y
   tareas diarias · tutor IA y conversaciones · suscripciones · notificaciones
2. **`docs/flujo-onboarding.md`** — 10 pantallas, algoritmo del test adaptativo,
   endpoints, generación de la ruta de aprendizaje, métricas.
3. **`packages/database/prisma/seed.ts`** — 14 intereses, 5 tutores (con el
   system prompt completo de Robin), 16 preguntas de nivelación calibradas,
   curso A1 unidad 1.
4. **`packages/placement/`** — motor del test adaptativo (IRT / Rasch) con
   57 tests. Ver `docs/motor-nivelacion.md`.

## Decisiones tomadas (no volver a discutir sin motivo)

1. **No pedir registro hasta después del test de nivel.** Todo el onboarding
   corre con sesión anónima en localStorage/AsyncStorage y hace merge al crear
   la cuenta. Pedir email al inicio cuesta 20-40% del funnel.
2. **Test adaptativo con IRT (modelo de Rasch)**, no test fijo. Termina en 12-18
   preguntas. Para cuando SE(θ) < 0.35, o n = 18, o n ≥ 12 con SE < 0.45. Mapeo
   θ → CEFR está en `flujo-onboarding.md`.
   *(Ver `docs/motor-nivelacion.md`: esos umbrales de SE no son alcanzables con
   Rasch y 18 preguntas. Hay una decisión pendiente al respecto.)*
3. **WhatsApp desactivado por defecto.** Meta cobra por mensaje y suspende
   cuentas por opt-in ambiguo. Ofrecerlo solo a premium o desde el día 3. El
   schema guarda `whatsappOptInAt` y `costUsd` por mensaje.
4. **Nada de "vidas"/corazones agresivos al estilo Duolingo.** Suben el churn y
   chocan con una propuesta de valor basada en el tutor conversacional. Sí:
   rachas, XP, estrellas por lección, tareas diarias.
5. **Repaso espaciado SM-2** ya modelado en `UserLessonProgress`
   (`reviewDueAt`, `reviewInterval`, `easeFactor`).
6. **Resumen de conversación** en `Conversation.summary` para no reenviar todo
   el historial al modelo en cada turno (control de costo de tokens).

## Pendientes inmediatos

- [x] Motor del test adaptativo (IRT) en código
- [ ] Wireframes de las 10 pantallas del onboarding
- [ ] Ampliar el banco de preguntas de 16 a ~150 calibradas
- [ ] `voiceId` reales de ElevenLabs para los 5 tutores
- [ ] Grabar/generar los audios de listening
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
