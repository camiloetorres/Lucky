import { describe, expect, it } from 'vitest';
import { CALIBRATED_CONFIG, DEFAULT_CONFIG, minAchievableSe } from './config.js';
import {
  beginnerResult,
  buildBreakdown,
  buildResult,
  createState,
  findWeakSkills,
  recordAnswer,
  runPlacement,
  shouldStop,
} from './engine.js';
import {
  buildSyntheticBank,
  deterministicLearner,
  seededRng,
  simulatedLearner,
  unevenLearner,
} from './simulation.js';
import type { PlacementItem, PlacementState } from './types.js';

const BANK = buildSyntheticBank(150);
const ITEM: PlacementItem = { id: 'q1', skill: 'GRAMMAR', difficulty: 0 };

describe('createState', () => {
  it('arranca en θ = 0 y sin certeza', () => {
    const state = createState();
    expect(state.theta).toBe(0);
    expect(state.standardError).toBe(Infinity);
    expect(state.answers).toHaveLength(0);
  });
});

describe('recordAnswer', () => {
  it('no muta el estado recibido', () => {
    const state = createState();
    recordAnswer(state, ITEM, true);
    expect(state.answers).toHaveLength(0);
    expect(state.theta).toBe(0);
  });

  it('devuelve la traza completa del paso, para poder auditar', () => {
    const outcome = recordAnswer(createState(), ITEM, true);
    expect(outcome.thetaBefore).toBe(0);
    expect(outcome.thetaAfter).toBeGreaterThan(0);
    expect(outcome.seAfter).toBeGreaterThan(0);
    expect(outcome.state.answers[0]).toMatchObject({ itemId: 'q1', correct: true });
  });
});

describe('shouldStop', () => {
  function stateWith(count: number, se: number): PlacementState {
    return {
      theta: 0,
      standardError: se,
      answers: Array.from({ length: count }, (_, i) => ({
        itemId: `q${i}`,
        skill: 'GRAMMAR' as const,
        difficulty: 0,
        correct: true,
      })),
    };
  }

  it('no para antes de la primera respuesta', () => {
    expect(shouldStop(createState())).toBe(false);
  });

  it('para al llegar al máximo de 18 preguntas', () => {
    expect(shouldStop(stateWith(18, 9))).toBe(true);
  });

  it('para en cuanto SE baja del objetivo', () => {
    expect(shouldStop(stateWith(5, 0.3))).toBe(true);
  });

  it('aplica el umbral relajado solo a partir de 12 preguntas', () => {
    expect(shouldStop(stateWith(11, 0.44))).toBe(false);
    expect(shouldStop(stateWith(12, 0.44))).toBe(true);
  });

  it('para si el banco se quedó sin preguntas', () => {
    expect(shouldStop(stateWith(3, 9), DEFAULT_CONFIG, true)).toBe(true);
  });
});

describe('reglas de parada frente al suelo teórico de Rasch', () => {
  it('el suelo de SE es 2/√n', () => {
    expect(minAchievableSe(12)).toBeCloseTo(0.577, 3);
    expect(minAchievableSe(18)).toBeCloseTo(0.471, 3);
  });

  it('con DEFAULT_CONFIG el test siempre agota las 18 preguntas: los umbrales del documento están bajo el suelo', () => {
    const { result } = runPlacement(BANK, deterministicLearner(0.4), DEFAULT_CONFIG, seededRng(7));
    expect(result.questionCount).toBe(18);
    expect(result.standardError).toBeGreaterThan(DEFAULT_CONFIG.relaxedSe);
  });

  it('con CALIBRATED_CONFIG el test sí termina antes del máximo', () => {
    const { result } = runPlacement(BANK, deterministicLearner(0.4), CALIBRATED_CONFIG, seededRng(7));

    // Lo que importa es que la regla de parada se cumpla de verdad, no el
    // número exacto: con DEFAULT_CONFIG nunca se cumplía y el test siempre
    // agotaba el máximo.
    expect(result.questionCount).toBeGreaterThanOrEqual(CALIBRATED_CONFIG.minQuestions);
    expect(result.questionCount).toBeLessThan(CALIBRATED_CONFIG.maxQuestions);
  });

  it('los umbrales de CALIBRATED_CONFIG sí son alcanzables', () => {
    // Es la diferencia con DEFAULT_CONFIG: allí el umbral quedaba por debajo
    // del suelo teórico y por eso no se cumplía nunca.
    expect(CALIBRATED_CONFIG.targetSe).toBeGreaterThan(
      minAchievableSe(CALIBRATED_CONFIG.maxQuestions),
    );
    expect(CALIBRATED_CONFIG.relaxedSe).toBeGreaterThan(
      minAchievableSe(CALIBRATED_CONFIG.relaxedAfter),
    );
  });
});

describe('runPlacement', () => {
  it('nunca repite una pregunta', () => {
    const { served } = runPlacement(BANK, deterministicLearner(0), DEFAULT_CONFIG, seededRng(1));
    expect(new Set(served.map((i) => i.id)).size).toBe(served.length);
  });

  it('respeta la composición 40/30/30 del banco', () => {
    const { served } = runPlacement(BANK, deterministicLearner(0), DEFAULT_CONFIG, seededRng(3));
    const count = (skill: string) => served.filter((i) => i.skill === skill).length;
    expect(count('GRAMMAR')).toBe(7);
    expect(count('VOCABULARY')).toBe(6);
    expect(count('LISTENING')).toBe(5);
  });

  it('termina aunque el banco sea más pequeño que el máximo de preguntas', () => {
    const tiny = buildSyntheticBank(10);
    const { result } = runPlacement(tiny, deterministicLearner(0), DEFAULT_CONFIG, seededRng(5));
    expect(result.questionCount).toBeLessThanOrEqual(10);
    expect(result.level).toBeDefined();
  });

  it('converge cerca de la habilidad real del usuario simulado', () => {
    // Promedio sobre varias corridas: una sola es ruidosa por diseño.
    for (const trueTheta of [-2, 0, 1.5]) {
      const estimates = Array.from({ length: 30 }, (_, seed) => {
        const rng = seededRng(seed + 1);
        return runPlacement(BANK, simulatedLearner(trueTheta, rng), DEFAULT_CONFIG, rng).result.theta;
      });
      const mean = estimates.reduce((a, b) => a + b, 0) / estimates.length;
      expect(Math.abs(mean - trueTheta)).toBeLessThan(0.8);
    }
  });

  it('ordena a los usuarios correctamente: más habilidad, nivel igual o mayor', () => {
    const levelOf = (trueTheta: number) => {
      const rng = seededRng(42);
      return runPlacement(BANK, deterministicLearner(trueTheta), DEFAULT_CONFIG, rng).result.theta;
    };
    expect(levelOf(-2)).toBeLessThan(levelOf(0));
    expect(levelOf(0)).toBeLessThan(levelOf(2));
  });

  it('a quien falla todo lo manda a A1', () => {
    const { result } = runPlacement(BANK, () => false, DEFAULT_CONFIG, seededRng(9));
    expect(result.level).toBe('A1');
  });

  it('a quien acierta todo lo manda a C1', () => {
    const { result } = runPlacement(BANK, () => true, DEFAULT_CONFIG, seededRng(9));
    expect(result.level).toBe('C1');
  });
});

describe('buildBreakdown y weakSkills', () => {
  it('detecta la habilidad rezagada del caso "listening 40 vs gramática 75"', () => {
    const rng = seededRng(11);
    const learner = unevenLearner({ GRAMMAR: 1.2, VOCABULARY: 1.0, LISTENING: -1.5 }, rng);
    const { state } = runPlacement(BANK, learner, DEFAULT_CONFIG, rng);

    const breakdown = buildBreakdown(state);
    const listening = breakdown.find((b) => b.skill === 'LISTENING')!;
    const grammar = breakdown.find((b) => b.skill === 'GRAMMAR')!;

    expect(listening.score).toBeLessThan(grammar.score);
    expect(findWeakSkills(breakdown)).toContain('LISTENING');
  });

  it('no marca habilidades débiles con una sola pregunta: sería ruido', () => {
    const breakdown = buildBreakdown({
      theta: 0,
      standardError: 1,
      answers: [
        { itemId: 'g1', skill: 'GRAMMAR', difficulty: 0, correct: true },
        { itemId: 'l1', skill: 'LISTENING', difficulty: 0, correct: false },
      ],
    });
    expect(findWeakSkills(breakdown)).toEqual([]);
  });

  it('reporta las tres habilidades aunque alguna no se haya preguntado', () => {
    expect(buildBreakdown(createState())).toHaveLength(3);
  });
});

describe('buildResult', () => {
  it('incluye todo lo que necesita la pantalla de resultado', () => {
    const { state } = runPlacement(BANK, deterministicLearner(0.5), DEFAULT_CONFIG, seededRng(2));
    const result = buildResult(state);

    expect(result.level).toBeDefined();
    expect(result.questionCount).toBeGreaterThan(0);
    expect(result.breakdown).toHaveLength(3);
    expect(result.breakdown.every((b) => b.score >= 0 && b.score <= 100)).toBe(true);
  });
});

describe('beginnerResult', () => {
  it('a quien se autodeclara principiante le da A1 sin inventar una medición', () => {
    const result = beginnerResult();
    expect(result.level).toBe('A1');
    expect(result.questionCount).toBe(0);
    expect(result.standardError).toBe(Infinity);
    expect(result.weakSkills).toEqual([]);
  });
});
