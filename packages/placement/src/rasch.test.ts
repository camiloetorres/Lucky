import { describe, expect, it } from 'vitest';
import {
  clamp,
  estimateTheta,
  itemInformation,
  mleTheta,
  probabilityCorrect,
  standardError,
  stepSize,
  updateTheta,
} from './rasch.js';
import type { AdministeredAnswer } from './types.js';

const BOUNDS = [-3, 3] as const;

function answer(difficulty: number, correct: boolean): AdministeredAnswer {
  return { itemId: `q-${difficulty}-${correct}`, skill: 'GRAMMAR', difficulty, correct };
}

describe('probabilityCorrect', () => {
  it('da 50% cuando la dificultad iguala la habilidad', () => {
    expect(probabilityCorrect(0, 0)).toBeCloseTo(0.5);
    expect(probabilityCorrect(1.7, 1.7)).toBeCloseTo(0.5);
  });

  it('crece con la habilidad y decrece con la dificultad', () => {
    expect(probabilityCorrect(2, 0)).toBeGreaterThan(0.85);
    expect(probabilityCorrect(-2, 0)).toBeLessThan(0.15);
    expect(probabilityCorrect(0, 2.5)).toBeLessThan(probabilityCorrect(0, -2.5));
  });

  it('se mantiene dentro de (0, 1) en los extremos del banco', () => {
    const p = probabilityCorrect(-3, 2.5);
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThan(1);
  });
});

describe('stepSize', () => {
  it('parte de K y decrece con el número de respuestas', () => {
    expect(stepSize(0, 0.5, 6)).toBeCloseTo(0.5);
    expect(stepSize(6, 0.5, 6)).toBeCloseTo(0.25);
    expect(stepSize(18, 0.5, 6)).toBeLessThan(stepSize(12, 0.5, 6));
  });
});

describe('updateTheta', () => {
  it('sube al acertar y baja al fallar', () => {
    expect(updateTheta(0, 0, true, 0.5, BOUNDS)).toBeGreaterThan(0);
    expect(updateTheta(0, 0, false, 0.5, BOUNDS)).toBeLessThan(0);
  });

  it('premia más acertar una pregunta difícil que una fácil', () => {
    const hard = updateTheta(0, 2, true, 0.5, BOUNDS);
    const easy = updateTheta(0, -2, true, 0.5, BOUNDS);
    expect(hard).toBeGreaterThan(easy);
  });

  it('castiga más fallar una fácil que fallar una difícil', () => {
    const failedEasy = updateTheta(0, -2, false, 0.5, BOUNDS);
    const failedHard = updateTheta(0, 2, false, 0.5, BOUNDS);
    expect(failedEasy).toBeLessThan(failedHard);
  });

  it('recorta θ a los límites configurados', () => {
    let theta = 0;
    for (let i = 0; i < 200; i++) {
      theta = updateTheta(theta, -2.5, true, 0.5, BOUNDS);
    }
    expect(theta).toBeLessThanOrEqual(3);
    expect(theta).toBeGreaterThan(0);
  });
});

describe('itemInformation', () => {
  it('es máxima (0.25) cuando la dificultad coincide con la habilidad', () => {
    expect(itemInformation(0, 0)).toBeCloseTo(0.25);
  });

  it('cae rápido cuando la pregunta queda lejos de la habilidad', () => {
    // Por eso el test es adaptativo: una pregunta del extremo del banco
    // aporta ~3.5 veces menos información que una centrada en θ.
    expect(itemInformation(0, 2.5)).toBeLessThan(0.08);
    expect(itemInformation(0, 2.5)).toBeLessThan(itemInformation(0, 1));
  });
});

describe('mleTheta', () => {
  const BOUNDS_MLE = [-3, 3] as const;

  it('devuelve null sin respuestas', () => {
    expect(mleTheta([], BOUNDS_MLE)).toBeNull();
  });

  it('recupera la habilidad de un patrón coherente mejor que el ajuste incremental', () => {
    // Usuario de habilidad ≈ -2: acierta lo de -2.5 y falla el resto.
    const difficulties = [-2.5, -2, -1.5, -1, -0.5, 0, 0.5, 1];
    const answers = difficulties.map((d) => answer(d, d <= -2));

    const incremental = estimateTheta(answers, {
      initialTheta: 0,
      initialK: 0.5,
      kDecay: 6,
      bounds: BOUNDS_MLE,
    })!;
    const mle = mleTheta(answers, BOUNDS_MLE)!;

    expect(Math.abs(mle - -2)).toBeLessThan(Math.abs(incremental - -2));
  });

  it('recorta a los límites con patrones perfectos, sin diverger', () => {
    const allCorrect = [-2, -1, 0, 1, 2].map((d) => answer(d, true));
    const allWrong = [-2, -1, 0, 1, 2].map((d) => answer(d, false));

    expect(mleTheta(allCorrect, BOUNDS_MLE)).toBe(3);
    expect(mleTheta(allWrong, BOUNDS_MLE)).toBe(-3);
  });

  it('no depende del punto de partida', () => {
    const answers = [-1.5, -0.5, 0.5, 1.5].map((d) => answer(d, d < 0));
    const fromZero = mleTheta(answers, BOUNDS_MLE, { start: 0 })!;
    const fromHigh = mleTheta(answers, BOUNDS_MLE, { start: 2.5 })!;
    expect(fromZero).toBeCloseTo(fromHigh, 2);
  });
});

describe('standardError', () => {
  it('es infinito sin respuestas: no sabemos nada del usuario', () => {
    expect(standardError(0, [])).toBe(Infinity);
  });

  it('decrece a medida que se acumulan respuestas informativas', () => {
    const few = standardError(0, [answer(0, true), answer(0, false)]);
    const many = standardError(0, Array.from({ length: 12 }, (_, i) => answer(0, i % 2 === 0)));
    expect(many).toBeLessThan(few);
  });

  it('respeta el suelo teórico 2/√n del modelo de Rasch', () => {
    const answers = Array.from({ length: 18 }, (_, i) => answer(0, i % 2 === 0));
    expect(standardError(0, answers)).toBeGreaterThanOrEqual(2 / Math.sqrt(18) - 1e-9);
  });
});

describe('estimateTheta', () => {
  const opts = { initialTheta: 0, initialK: 0.5, kDecay: 6, bounds: BOUNDS };

  it('devuelve null sin respuestas', () => {
    expect(estimateTheta([], opts)).toBeNull();
  });

  it('estima habilidad alta si acierta preguntas difíciles', () => {
    const strong = estimateTheta([answer(1.5, true), answer(1.7, true), answer(2.1, true)], opts);
    expect(strong).not.toBeNull();
    expect(strong!).toBeGreaterThan(0.5);
  });

  it('estima habilidad baja si falla preguntas fáciles', () => {
    const weak = estimateTheta([answer(-2, false), answer(-1.8, false), answer(-1.6, false)], opts);
    expect(weak).not.toBeNull();
    expect(weak!).toBeLessThan(-0.5);
  });
});

describe('clamp', () => {
  it('recorta por ambos lados', () => {
    expect(clamp(5, -3, 3)).toBe(3);
    expect(clamp(-5, -3, 3)).toBe(-3);
    expect(clamp(1, -3, 3)).toBe(1);
  });
});
