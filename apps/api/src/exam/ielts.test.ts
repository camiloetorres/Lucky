import { describe, expect, it } from 'vitest';
import {
  IELTS_GENERAL_PARTS,
  bandNeededForClb,
  bandToCefr,
  bandToClb,
  cefrToBand,
  overallSpeakingBand,
  planWeeks,
  roundToHalfBand,
} from './ielts';

describe('roundToHalfBand', () => {
  it('redondea al medio punto más cercano', () => {
    expect(roundToHalfBand(6.24)).toBe(6);
    expect(roundToHalfBand(6.26)).toBe(6.5);
    expect(roundToHalfBand(6.74)).toBe(6.5);
    expect(roundToHalfBand(6.76)).toBe(7);
  });

  it('acota a 0-9', () => {
    expect(roundToHalfBand(-3)).toBe(0);
    expect(roundToHalfBand(12)).toBe(9);
  });
});

describe('overallSpeakingBand', () => {
  it('promedia los 4 criterios y redondea', () => {
    // 6+6+6+6 = 6.0 exacto
    expect(
      overallSpeakingBand({ fluency: 6, lexical: 6, grammar: 6, pronunciation: 6 }),
    ).toBe(6);

    // 6+6+6+7 = 6.25 → sube a 6.5, que es la regla oficial
    expect(
      overallSpeakingBand({ fluency: 6, lexical: 6, grammar: 6, pronunciation: 7 }),
    ).toBe(6.5);

    // 5+5+6+6 = 5.5
    expect(
      overallSpeakingBand({ fluency: 5, lexical: 5, grammar: 6, pronunciation: 6 }),
    ).toBe(5.5);
  });
});

describe('bandToClb', () => {
  it('aplica el mínimo de cada destreza, que no es el mismo', () => {
    // Banda 6.0 da CLB 7 en las cuatro: es el piso de Express Entry.
    expect(bandToClb('LISTENING', 6.0)).toBe(7);
    expect(bandToClb('READING', 6.0)).toBe(7);
    expect(bandToClb('WRITING', 6.0)).toBe(7);
    expect(bandToClb('SPEAKING', 6.0)).toBe(7);
  });

  it('reading es más indulgente que listening al mismo CLB', () => {
    // Banda 7.0: reading ya es CLB 9, listening se queda en CLB 7.
    expect(bandToClb('READING', 7.0)).toBe(9);
    expect(bandToClb('LISTENING', 7.0)).toBe(7);
  });

  it('devuelve 0 por debajo de CLB 4', () => {
    expect(bandToClb('WRITING', 3.5)).toBe(0);
    expect(bandToClb('SPEAKING', 2.0)).toBe(0);
  });
});

describe('bandNeededForClb', () => {
  it('devuelve el mínimo por destreza del nivel competitivo', () => {
    expect(bandNeededForClb('LISTENING', 9)).toBe(8.0);
    expect(bandNeededForClb('READING', 9)).toBe(7.0);
    expect(bandNeededForClb('SPEAKING', 9)).toBe(7.0);
  });

  it('devuelve null para un CLB que no está en la tabla', () => {
    expect(bandNeededForClb('SPEAKING', 3)).toBeNull();
    expect(bandNeededForClb('SPEAKING', 11)).toBeNull();
  });
});

describe('bandToCefr', () => {
  it('mapea las fronteras', () => {
    expect(bandToCefr(2.5)).toBe('A1');
    expect(bandToCefr(3.5)).toBe('A2');
    expect(bandToCefr(5.0)).toBe('B1');
    expect(bandToCefr(6.0)).toBe('B2');
    expect(bandToCefr(7.5)).toBe('C1');
    expect(bandToCefr(9)).toBe('C2');
  });

  it('es coherente con cefrToBand en ambos sentidos', () => {
    for (const level of ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const) {
      expect(bandToCefr(cefrToBand(level))).toBe(level);
    }
  });
});

describe('planWeeks', () => {
  const today = new Date('2026-01-01T00:00:00Z');

  it('manda la fecha del examen cuando la hay', () => {
    expect(
      planWeeks({
        examDate: new Date('2026-04-02T00:00:00Z'),
        startLevel: 'A1',
        targetLevel: 'C1',
        today,
      }),
    ).toBe(13);
  });

  it('nunca baja de 4 semanas aunque el examen sea mañana', () => {
    expect(
      planWeeks({
        examDate: new Date('2026-01-03T00:00:00Z'),
        startLevel: 'B1',
        targetLevel: 'B2',
        today,
      }),
    ).toBe(4);
  });

  it('sin fecha, estima por la distancia entre niveles', () => {
    expect(planWeeks({ startLevel: 'A2', targetLevel: 'B1', today })).toBe(24);
    expect(planWeeks({ startLevel: 'A1', targetLevel: 'B1', today })).toBe(48);
  });

  it('sin fecha y sin salto, cae al mínimo', () => {
    expect(planWeeks({ startLevel: 'B2', targetLevel: 'B2', today })).toBe(4);
  });

  it('tope de un año', () => {
    expect(
      planWeeks({
        examDate: new Date('2030-01-01T00:00:00Z'),
        startLevel: 'A1',
        targetLevel: 'C2',
        today,
      }),
    ).toBe(52);
  });
});

describe('IELTS_GENERAL_PARTS', () => {
  it('cubre las 4 destrezas del examen', () => {
    expect(IELTS_GENERAL_PARTS.map((p) => p.skill)).toEqual([
      'LISTENING',
      'READING',
      'WRITING',
      'SPEAKING',
    ]);
  });

  it('cada parte trae trampas del hispanohablante: es el foso competitivo', () => {
    for (const part of IELTS_GENERAL_PARTS) {
      expect(part.trapsEs.length).toBeGreaterThan(0);
    }
  });
});
