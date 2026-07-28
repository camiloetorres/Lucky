import { DEFAULT_CONFIG } from './config.js';
import { thetaToCefr } from './cefr.js';
import { mleTheta, standardError, stepSize, updateTheta } from './rasch.js';
import { selectNextItem } from './selector.js';
import type {
  AdministeredAnswer,
  PlacementConfig,
  PlacementItem,
  PlacementResult,
  PlacementSkill,
  PlacementState,
  Rng,
  SkillBreakdown,
} from './types.js';

const SKILLS: readonly PlacementSkill[] = ['GRAMMAR', 'VOCABULARY', 'LISTENING'];

/** Estado inicial de un test: θ = 0 y ninguna certeza. */
export function createState(config: PlacementConfig = DEFAULT_CONFIG): PlacementState {
  return {
    theta: config.initialTheta,
    standardError: Infinity,
    answers: [],
  };
}

/** Traza de un paso, para poder auditar y recalibrar después. */
export interface AnswerOutcome {
  state: PlacementState;
  thetaBefore: number;
  thetaAfter: number;
  seAfter: number;
}

/**
 * Registra una respuesta y reestima θ. No muta el estado que recibe.
 */
export function recordAnswer(
  state: PlacementState,
  item: PlacementItem,
  correct: boolean,
  config: PlacementConfig = DEFAULT_CONFIG,
): AnswerOutcome {
  const thetaBefore = state.theta;
  const step = stepSize(state.answers.length, config.initialK, config.kDecay);
  const thetaAfter = updateTheta(thetaBefore, item.difficulty, correct, step, config.thetaBounds);

  const answers: AdministeredAnswer[] = [
    ...state.answers,
    { itemId: item.id, skill: item.skill, difficulty: item.difficulty, correct },
  ];
  const seAfter = standardError(thetaAfter, answers);

  return {
    state: { theta: thetaAfter, standardError: seAfter, answers },
    thetaBefore,
    thetaAfter,
    seAfter,
  };
}

/**
 * Regla de parada (flujo-onboarding.md):
 *   SE < 0.35  ó  n = 18  ó  n ≥ 12 con SE < 0.45
 *
 * `poolExhausted` fuerza el cierre si el banco se quedó sin preguntas: es un
 * caso real mientras el banco tenga 16 preguntas y no las ~150 objetivo.
 */
export function shouldStop(
  state: PlacementState,
  config: PlacementConfig = DEFAULT_CONFIG,
  poolExhausted = false,
): boolean {
  const n = state.answers.length;
  if (n === 0) return false;
  if (poolExhausted) return true;
  if (n >= config.maxQuestions) return true;
  if (state.standardError < config.targetSe) return true;
  if (n >= config.relaxedAfter && state.standardError < config.relaxedSe) return true;
  return false;
}

/** Desglose por habilidad para la pantalla [6] (las barras del resultado). */
export function buildBreakdown(
  state: PlacementState,
  config: PlacementConfig = DEFAULT_CONFIG,
): SkillBreakdown[] {
  return SKILLS.map((skill) => {
    const asked = state.answers.filter((a) => a.skill === skill);
    const correct = asked.filter((a) => a.correct).length;
    return {
      skill,
      asked: asked.length,
      correct,
      score: asked.length === 0 ? 0 : Math.round((correct / asked.length) * 100),
      theta: mleTheta(asked, config.thetaBounds, { start: state.theta }),
    };
  });
}

/**
 * Habilidades notablemente por debajo de las demás. La generación de la ruta
 * inyecta 2-3 lecciones de refuerzo de estas habilidades al inicio.
 * Se exige un mínimo de 2 preguntas: con una sola el dato es ruido.
 */
export function findWeakSkills(
  breakdown: readonly SkillBreakdown[],
  config: PlacementConfig = DEFAULT_CONFIG,
): PlacementSkill[] {
  const measured = breakdown.filter((b) => b.asked >= 2);
  if (measured.length < 2) return [];

  const average = measured.reduce((sum, b) => sum + b.score, 0) / measured.length;
  return measured.filter((b) => average - b.score >= config.weakSkillGap).map((b) => b.skill);
}

/**
 * Resultado final del test.
 *
 * El nivel se calcula con el θ de máxima verosimilitud sobre todas las
 * respuestas, no con el θ incremental que se fue usando para elegir preguntas:
 * ese arrastra un sesgo hacia el centro que clasificaría A2 a un A1. Ver
 * `mleTheta` en rasch.ts.
 */
export function buildResult(
  state: PlacementState,
  config: PlacementConfig = DEFAULT_CONFIG,
): PlacementResult {
  const breakdown = buildBreakdown(state, config);
  const theta = mleTheta(state.answers, config.thetaBounds, { start: state.theta }) ?? state.theta;

  return {
    level: thetaToCefr(theta),
    theta,
    standardError: standardError(theta, state.answers),
    questionCount: state.answers.length,
    breakdown,
    weakSkills: findWeakSkills(breakdown, config),
  };
}

/**
 * Resultado de quien se autodeclara principiante en el paso [4] y salta el
 * test. No se inventa un θ medido: se marca A1 con incertidumbre total.
 */
export function beginnerResult(config: PlacementConfig = DEFAULT_CONFIG): PlacementResult {
  return {
    level: 'A1',
    theta: config.thetaBounds[0],
    standardError: Infinity,
    questionCount: 0,
    breakdown: buildBreakdown(createState(config), config),
    weakSkills: [],
  };
}

/**
 * Corre un test completo contra un usuario simulado. Se usa en los tests y
 * para calibrar el banco de preguntas antes de tener usuarios reales.
 *
 * @param respond decide si el usuario simulado acierta una pregunta dada.
 */
export function runPlacement(
  pool: readonly PlacementItem[],
  respond: (item: PlacementItem) => boolean,
  config: PlacementConfig = DEFAULT_CONFIG,
  rng: Rng = Math.random,
): { state: PlacementState; result: PlacementResult; served: PlacementItem[] } {
  let state = createState(config);
  const served: PlacementItem[] = [];

  while (!shouldStop(state, config)) {
    const item = selectNextItem(pool, state.theta, state.answers, config, rng);
    if (!item) break;

    served.push(item);
    state = recordAnswer(state, item, respond(item), config).state;
  }

  return { state, result: buildResult(state, config), served };
}
