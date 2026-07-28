import type { PlacementConfig } from './types.js';

/**
 * Parámetros por defecto del test adaptativo.
 * Valores tomados de flujo-onboarding.md; cambiarlos aquí afecta a todo el motor.
 */
export const DEFAULT_CONFIG: PlacementConfig = {
  initialTheta: 0,
  initialK: 0.5,
  kDecay: 6,
  thetaBounds: [-3, 3],

  minQuestions: 12,
  maxQuestions: 18,
  targetSe: 0.35,
  relaxedAfter: 12,
  relaxedSe: 0.45,

  // 40% gramática, 30% vocabulario, 30% listening.
  skillQuota: {
    GRAMMAR: 0.4,
    VOCABULARY: 0.3,
    LISTENING: 0.3,
  },

  exposureWindow: 3,
  weakSkillGap: 20,
};

/**
 * SE mínimo teóricamente alcanzable con n preguntas en un modelo de Rasch.
 *
 * La información de una pregunta es P·(1−P), que vale como máximo 0.25 (cuando
 * su dificultad coincide exactamente con θ). Entonces:
 *
 *   SE = 1/√I  ≥  1/√(0.25·n)  =  2/√n
 *
 * ⚠️ Consecuencia para las reglas de parada de flujo-onboarding.md:
 *
 *   n = 12 → SE ≥ 0.577
 *   n = 18 → SE ≥ 0.471
 *
 * Los umbrales del documento (0.35 y 0.45) están por debajo de ese suelo, así
 * que nunca se cumplen: con DEFAULT_CONFIG el test siempre llega al máximo de
 * 18 preguntas. Funciona y mide bien, pero no es adaptativo en duración.
 *
 * Para llegar a SE < 0.35 harían falta ~33 preguntas, o un modelo de 2
 * parámetros con discriminación a ≈ 1.5 (el doc pidió Rasch, 1 parámetro).
 */
export function minAchievableSe(questionCount: number): number {
  if (questionCount <= 0) return Infinity;
  return 2 / Math.sqrt(questionCount);
}

/**
 * Umbrales alcanzables con Rasch y 12-18 preguntas. Con esta config el test
 * sí termina antes cuando el usuario responde de forma consistente, que es lo
 * que el documento buscaba ("termina en 12-18 preguntas").
 *
 * Es la config recomendada para producción; DEFAULT_CONFIG se mantiene fiel a
 * los números del documento original.
 */
export const CALIBRATED_CONFIG: PlacementConfig = {
  ...DEFAULT_CONFIG,
  targetSe: 0.5,
  relaxedSe: 0.56,
};
