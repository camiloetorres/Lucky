import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, minAchievableSe } from './config.js';
import { buildResult, createState, recordAnswer, shouldStop } from './engine.js';
import { selectNextItem } from './selector.js';
import { thetaToCefr } from './cefr.js';
import { buildSyntheticBank, seededRng, simulatedLearner } from './simulation.js';
import type { PlacementConfig, PlacementItem } from './types.js';

/**
 * Cuántas preguntas hacen falta de verdad.
 *
 * El documento original pedía parar en 12-18 preguntas con SE < 0.35, pero ese
 * umbral es inalcanzable con Rasch (ver `minAchievableSe`). Estos tests miden
 * qué precisión se consigue realmente con cada longitud, para poder elegir el
 * número con datos en vez de a ojo.
 */

const BANK = buildSyntheticBank(150);

/** Corre un test completo contra un usuario simulado y devuelve el nivel. */
function runTest(trueTheta: number, config: PlacementConfig, seed: number) {
  const rng = seededRng(seed);
  const learner = simulatedLearner(trueTheta, rng);
  let state = createState(config);

  while (!shouldStop(state, config)) {
    const item: PlacementItem | null = selectNextItem(BANK, state.theta, state.answers, config, rng);
    if (!item) break;
    state = recordAnswer(state, item, learner(item), config).state;
  }

  return buildResult(state, config);
}

/** Porcentaje de usuarios simulados a los que se les asigna su nivel real. */
function accuracy(config: PlacementConfig, runsPerLevel = 60) {
  // Un θ en el centro de cada banda CEFR: el caso más fácil de acertar.
  const profiles = [-2.0, -1.0, 0.1, 1.25, 2.2];
  let hits = 0;
  let total = 0;
  let questions = 0;

  profiles.forEach((theta, p) => {
    for (let i = 0; i < runsPerLevel; i++) {
      const result = runTest(theta, config, p * 1000 + i);
      if (result.level === thetaToCefr(theta)) hits++;
      questions += result.questionCount;
      total++;
    }
  });

  return { accuracy: hits / total, avgQuestions: questions / total };
}

describe('suelo teórico del SE', () => {
  it('confirma por qué el umbral de 0.35 nunca se cumple', () => {
    expect(minAchievableSe(12)).toBeCloseTo(0.577, 2);
    expect(minAchievableSe(18)).toBeCloseTo(0.471, 2);
    // Para SE < 0.35 harían falta más de 32 preguntas.
    expect(minAchievableSe(32)).toBeGreaterThan(0.35);
    expect(minAchievableSe(33)).toBeLessThan(0.35);
  });
});

describe('cuántas preguntas hacen falta', () => {
  it('con 18 preguntas se falla el nivel demasiado a menudo', () => {
    const { accuracy: acc } = accuracy(DEFAULT_CONFIG);
    // Se documenta el número real medido, no una aspiración.
    expect(acc).toBeLessThan(0.75);
  });

  it('subir a 28 preguntas mejora la precisión de forma clara', () => {
    const largo: PlacementConfig = { ...DEFAULT_CONFIG, maxQuestions: 28, minQuestions: 16 };
    const corto = accuracy(DEFAULT_CONFIG);
    const largoRes = accuracy(largo);

    expect(largoRes.accuracy).toBeGreaterThan(corto.accuracy);
    expect(largoRes.avgQuestions).toBeLessThanOrEqual(28);
  });

  it('el test no se alarga más de lo permitido', () => {
    const { avgQuestions } = accuracy(DEFAULT_CONFIG);
    expect(avgQuestions).toBeLessThanOrEqual(DEFAULT_CONFIG.maxQuestions);
  });
});

describe('el motor recupera la habilidad real', () => {
  it('el error medio de θ baja al alargar el test', () => {
    const medirError = (config: PlacementConfig) => {
      const profiles = [-2.0, -1.0, 0.1, 1.25, 2.2];
      let error = 0;
      let n = 0;
      profiles.forEach((theta, p) => {
        for (let i = 0; i < 40; i++) {
          error += Math.abs(runTest(theta, config, p * 500 + i).theta - theta);
          n++;
        }
      });
      return error / n;
    };

    const con18 = medirError(DEFAULT_CONFIG);
    const con28 = medirError({ ...DEFAULT_CONFIG, maxQuestions: 28, minQuestions: 16 });

    expect(con28).toBeLessThan(con18);
  });
});
