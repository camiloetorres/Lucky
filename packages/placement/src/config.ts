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
 * La config que usa producción. DEFAULT_CONFIG se mantiene fiel a los números
 * del documento original, que no son alcanzables (ver arriba).
 *
 * Números medidos con 1.000 usuarios simulados por configuración
 * (`calibration.test.ts`), banco de 150 preguntas:
 *
 *   máximo   preguntas   acierto de nivel   error medio de θ
 *     18       18.0            75%               0.41
 *     22       21.4            78%               0.38
 *     28       21.5            78%               0.37
 *     40       21.5            78%               0.37
 *
 * Dos conclusiones:
 *
 * 1. Subir de 18 a 22 gana 3 puntos de acierto por ~35 segundos más. Merece
 *    la pena para un test que decide un plan de seis meses.
 * 2. A partir de 22 no mejora nada: la regla de parada dispara sobre las 21
 *    preguntas y el resto sobran. Alargarlo más solo cansa al usuario.
 *
 * **El techo es 78%**: uno de cada cinco usuarios recibe el nivel contiguo al
 * suyo. No es un fallo de implementación, es el límite de un modelo de Rasch
 * de un parámetro con respuestas dicotómicas. Por eso el nivel final NO sale
 * solo de aquí: se combina con la prueba oral (`combineLevels`), que es la que
 * corrige los casos en que el usuario reconoce mucho más de lo que produce.
 */
export const CALIBRATED_CONFIG: PlacementConfig = {
  ...DEFAULT_CONFIG,
  minQuestions: 14,
  maxQuestions: 22,
  // Alcanzable sobre las 20 preguntas: así la regla principal sí se cumple y
  // el test termina antes con quien responde de forma consistente.
  targetSe: 0.45,
  relaxedAfter: 18,
  relaxedSe: 0.5,
};
