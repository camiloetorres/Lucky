/**
 * Tipos del motor de nivelación adaptativa.
 *
 * El paquete es TypeScript puro, sin dependencias de Prisma ni de Nest: se
 * puede testear en aislamiento y correr también en el cliente si hiciera falta.
 */

export type PlacementSkill = 'GRAMMAR' | 'VOCABULARY' | 'LISTENING';

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

/** Una pregunta del banco, con su parámetro de dificultad calibrado. */
export interface PlacementItem {
  id: string;
  skill: PlacementSkill;
  /** Parámetro b del modelo de Rasch. Rango útil: -2.5 a +2.5. */
  difficulty: number;
}

/** Una respuesta ya administrada dentro de un test. */
export interface AdministeredAnswer {
  itemId: string;
  skill: PlacementSkill;
  difficulty: number;
  correct: boolean;
}

/** Estado completo de un test en curso. Es serializable: se puede persistir. */
export interface PlacementState {
  /** θ: habilidad estimada. Empieza en 0. */
  theta: number;
  /** SE(θ). Infinity mientras no haya respuestas. */
  standardError: number;
  answers: AdministeredAnswer[];
}

export interface SkillBreakdown {
  skill: PlacementSkill;
  asked: number;
  correct: number;
  /** Porcentaje de aciertos, 0-100. Es lo que se pinta en las barras. */
  score: number;
  /** θ estimado solo con las preguntas de esta habilidad. */
  theta: number | null;
}

export interface PlacementResult {
  level: CefrLevel;
  theta: number;
  standardError: number;
  questionCount: number;
  breakdown: SkillBreakdown[];
  /** Habilidades notablemente por debajo del resto: piden refuerzo en la ruta. */
  weakSkills: PlacementSkill[];
}

export interface PlacementConfig {
  /** θ de partida. */
  initialTheta: number;
  /** K inicial del ajuste. Decrece con el número de respuestas. */
  initialK: number;
  /** Controla qué tan rápido decae K: K(n) = initialK / (1 + n / kDecay). */
  kDecay: number;
  /** θ se recorta a este rango para que un patrón extremo no lo dispare. */
  thetaBounds: readonly [number, number];

  /** Mínimo de preguntas antes de poder parar. */
  minQuestions: number;
  /** Máximo absoluto de preguntas. */
  maxQuestions: number;
  /** Para si SE < este valor. */
  targetSe: number;
  /** A partir de relaxedAfter preguntas, para también si SE < relaxedSe. */
  relaxedAfter: number;
  relaxedSe: number;

  /** Cuota objetivo por habilidad. Debe sumar 1. */
  skillQuota: Record<PlacementSkill, number>;

  /**
   * Entre las N preguntas más cercanas a θ se elige una al azar (regla
   * "randomesque"): evita que todos los usuarios vean el mismo test y que
   * el banco se queme. Con 1 el motor es determinista.
   */
  exposureWindow: number;

  /** Diferencia en puntos frente a la media para marcar una habilidad débil. */
  weakSkillGap: number;
}

export type Rng = () => number;
