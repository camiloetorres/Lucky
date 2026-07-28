import { describe, expect, it } from 'vitest';
import { cefrToThetaRange, thetaToCefr } from './cefr.js';

describe('thetaToCefr', () => {
  it('mapea el rango de cada nivel', () => {
    expect(thetaToCefr(-3)).toBe('A1');
    expect(thetaToCefr(-2)).toBe('A1');
    expect(thetaToCefr(-1)).toBe('A2');
    expect(thetaToCefr(0)).toBe('B1');
    expect(thetaToCefr(1.2)).toBe('B2');
    expect(thetaToCefr(2.5)).toBe('C1');
  });

  it('trata los umbrales como límite inferior del nivel superior', () => {
    expect(thetaToCefr(-1.5)).toBe('A2');
    expect(thetaToCefr(-0.5)).toBe('B1');
    expect(thetaToCefr(0.7)).toBe('B2');
    expect(thetaToCefr(1.8)).toBe('C1');
  });

  it('nunca asigna C2: requiere evaluar producción escrita y oral', () => {
    expect(thetaToCefr(99)).toBe('C1');
  });
});

describe('cefrToThetaRange', () => {
  it('es coherente con thetaToCefr', () => {
    for (const level of ['A2', 'B1', 'B2'] as const) {
      const [min, max] = cefrToThetaRange(level);
      const middle = (min + max) / 2;
      expect(thetaToCefr(middle)).toBe(level);
    }
  });
});
