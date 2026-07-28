import type { AdministeredAnswer } from './types.js';

/**
 * Modelo de Rasch (IRT de 1 parámetro).
 *
 *   P(acierto | θ, b) = 1 / (1 + e^-(θ - b))
 *
 * θ = habilidad del usuario, b = dificultad de la pregunta. Ambos viven en la
 * misma escala logit, así que θ = b significa 50% de probabilidad de acertar.
 */

/** Probabilidad de que alguien con habilidad θ acierte una pregunta de dificultad b. */
export function probabilityCorrect(theta: number, difficulty: number): number {
  return 1 / (1 + Math.exp(-(theta - difficulty)));
}

/**
 * Factor de aprendizaje del ajuste de θ. Decrece con el número de respuestas:
 * los primeros aciertos mueven mucho la estimación, los últimos la afinan.
 */
export function stepSize(answerCount: number, initialK: number, kDecay: number): number {
  return initialK / (1 + answerCount / kDecay);
}

/**
 * Actualiza θ tras una respuesta (aproximación estocástica al máximo de
 * verosimilitud, ~40 líneas en vez de un Newton-Raphson completo):
 *
 *   θ' = θ + K · (respuesta − P)
 *
 * Si el usuario acierta algo que tenía poca probabilidad de acertar, θ sube
 * bastante. Si acierta algo fácil, casi no se mueve.
 */
export function updateTheta(
  theta: number,
  difficulty: number,
  correct: boolean,
  step: number,
  bounds: readonly [number, number],
): number {
  const p = probabilityCorrect(theta, difficulty);
  const next = theta + step * ((correct ? 1 : 0) - p);
  return clamp(next, bounds[0], bounds[1]);
}

/**
 * Información de Fisher de una pregunta en θ. En Rasch es P·(1−P): una pregunta
 * informa al máximo (0.25) cuando su dificultad coincide con la habilidad, y
 * casi nada cuando es trivial o imposible. Por eso el test adaptativo sirve
 * preguntas cerca de θ.
 */
export function itemInformation(theta: number, difficulty: number): number {
  const p = probabilityCorrect(theta, difficulty);
  return p * (1 - p);
}

/** Información total acumulada por las preguntas ya administradas. */
export function testInformation(theta: number, answers: readonly AdministeredAnswer[]): number {
  return answers.reduce((sum, a) => sum + itemInformation(theta, a.difficulty), 0);
}

/**
 * Error estándar de la estimación: SE(θ) = 1 / √I(θ).
 * Sin respuestas todavía es Infinity — no sabemos nada del usuario.
 */
export function standardError(theta: number, answers: readonly AdministeredAnswer[]): number {
  const info = testInformation(theta, answers);
  if (info <= 0) return Infinity;
  return 1 / Math.sqrt(info);
}

/**
 * Estimación de θ a partir de un conjunto de respuestas, replayeando el ajuste
 * desde cero. Se usa para el desglose por habilidad de la pantalla de resultado.
 * Devuelve null si no hay respuestas.
 */
export function estimateTheta(
  answers: readonly AdministeredAnswer[],
  opts: { initialTheta: number; initialK: number; kDecay: number; bounds: readonly [number, number] },
): number | null {
  if (answers.length === 0) return null;

  let theta = opts.initialTheta;
  answers.forEach((answer, i) => {
    theta = updateTheta(
      theta,
      answer.difficulty,
      answer.correct,
      stepSize(i, opts.initialK, opts.kDecay),
      opts.bounds,
    );
  });
  return theta;
}

/**
 * Estimación de θ por máxima verosimilitud sobre el patrón completo de
 * respuestas (Newton-Raphson).
 *
 *   θ' = θ + Σ(uᵢ − Pᵢ) / Σ Pᵢ(1 − Pᵢ)
 *
 * ¿Por qué existe esto además de `updateTheta`?
 *
 * El ajuste incremental es rápido y sirve para elegir la siguiente pregunta en
 * vivo, pero con 18 respuestas y K decreciente se queda encogido hacia el
 * centro: un usuario de habilidad real −2 se estima cerca de −1.1, y eso lo
 * clasifica A2 en vez de A1, mandándolo a contenido demasiado difícil.
 *
 * El MLE usa todas las respuestas a la vez y no arrastra ese sesgo. Por eso el
 * motor combina las dos cosas: incremental para seleccionar, MLE para el
 * resultado final. Es la práctica habitual en tests adaptativos.
 *
 * Con un patrón perfecto (todo correcto o todo incorrecto) la verosimilitud no
 * tiene máximo finito: se recorta a los límites, que es justo lo que queremos
 * (todo correcto → C1, todo incorrecto → A1).
 */
export function mleTheta(
  answers: readonly AdministeredAnswer[],
  bounds: readonly [number, number],
  opts: { start?: number; maxIterations?: number; tolerance?: number } = {},
): number | null {
  if (answers.length === 0) return null;

  const { start = 0, maxIterations = 50, tolerance = 1e-5 } = opts;
  let theta = start;

  for (let i = 0; i < maxIterations; i++) {
    let gradient = 0;
    let information = 0;

    for (const a of answers) {
      const p = probabilityCorrect(theta, a.difficulty);
      gradient += (a.correct ? 1 : 0) - p;
      information += p * (1 - p);
    }

    // Información nula: θ se fue tan lejos que ninguna pregunta discrimina.
    // Es el caso del patrón perfecto; el recorte de abajo lo resuelve.
    if (information < 1e-9) break;

    const delta = gradient / information;
    // Paso máximo de 1 logit por iteración: evita que un patrón casi perfecto
    // dispare la estimación a ±40 en la primera vuelta.
    theta += clamp(delta, -1, 1);

    if (Math.abs(delta) < tolerance) break;
    if (theta <= bounds[0] || theta >= bounds[1]) break;
  }

  return clamp(theta, bounds[0], bounds[1]);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
