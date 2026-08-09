/**
 * Repaso espaciado SM-2 (SuperMemo 2).
 *
 * `quality` va de 0 a 5. Aquí se deriva del porcentaje de aciertos de la
 * lección, así que el usuario nunca tiene que autoevaluarse: la app ya sabe
 * cómo le fue.
 */

export interface Sm2State {
  repetitions: number;
  easeFactor: number;
  /** Intervalo en días. */
  interval: number;
}

export interface Sm2Result extends Sm2State {
  dueAt: Date;
  quality: number;
}

/** El factor de facilidad nunca baja de 1.3, o los repasos se vuelven diarios. */
const MIN_EASE_FACTOR = 1.3;

/** A partir de 3 la respuesta se considera correcta. */
const PASSING_QUALITY = 3;

/** Convierte el score de la lección (0..1) a la escala 0-5 de SM-2. */
export function scoreToQuality(score: number): number {
  return Math.round(Math.max(0, Math.min(1, score)) * 5);
}

export function nextReview(state: Sm2State, quality: number, now = new Date()): Sm2Result {
  let { repetitions, easeFactor, interval } = state;

  if (quality < PASSING_QUALITY) {
    // Falló: vuelve a empezar, se repasa mañana.
    repetitions = 0;
    interval = 1;
  } else {
    repetitions += 1;
    if (repetitions === 1) interval = 1;
    else if (repetitions === 2) interval = 6;
    else interval = Math.round(interval * easeFactor);
  }

  // Fórmula estándar de SM-2 para el factor de facilidad.
  easeFactor = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  easeFactor = Math.max(MIN_EASE_FACTOR, easeFactor);

  const dueAt = new Date(now);
  dueAt.setDate(dueAt.getDate() + interval);

  return { repetitions, easeFactor, interval, dueAt, quality };
}

/** Estrellas de la lección: 0-3 según el porcentaje de aciertos. */
export function scoreToStars(score: number): number {
  if (score >= 0.9) return 3;
  if (score >= 0.7) return 2;
  if (score >= 0.5) return 1;
  return 0;
}
