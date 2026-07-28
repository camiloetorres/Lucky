import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from './config.js';
import { pickSkill, selectNextItem } from './selector.js';
import { buildSyntheticBank } from './simulation.js';
import type { AdministeredAnswer, PlacementItem, PlacementSkill } from './types.js';

/** Config determinista: siempre la pregunta más cercana, sin azar. */
const DETERMINISTIC = { ...DEFAULT_CONFIG, exposureWindow: 1 };

function answered(skill: PlacementSkill, n: number): AdministeredAnswer[] {
  return Array.from({ length: n }, (_, i) => ({
    itemId: `${skill}-${i}`,
    skill,
    difficulty: 0,
    correct: true,
  }));
}

describe('pickSkill', () => {
  it('empieza por gramática, que tiene la cuota mayor', () => {
    expect(pickSkill([], DEFAULT_CONFIG.skillQuota)).toBe('GRAMMAR');
  });

  it('cambia de habilidad cuando una se adelanta a su cuota', () => {
    expect(pickSkill(answered('GRAMMAR', 3), DEFAULT_CONFIG.skillQuota)).not.toBe('GRAMMAR');
  });

  it('mantiene la composición 40/30/30 a lo largo de 18 preguntas', () => {
    const answers: AdministeredAnswer[] = [];
    const counts: Record<PlacementSkill, number> = { GRAMMAR: 0, VOCABULARY: 0, LISTENING: 0 };

    for (let i = 0; i < 18; i++) {
      const skill = pickSkill(answers, DEFAULT_CONFIG.skillQuota);
      counts[skill]++;
      answers.push({ itemId: `q${i}`, skill, difficulty: 0, correct: true });
    }

    expect(counts.GRAMMAR).toBe(7); // 40% de 18 = 7.2
    expect(counts.VOCABULARY).toBe(6); // 30% de 18 = 5.4
    expect(counts.LISTENING).toBe(5);
  });
});

describe('selectNextItem', () => {
  const bank = buildSyntheticBank(150);

  it('elige la pregunta cuya dificultad está más cerca de θ', () => {
    const item = selectNextItem(bank, 1.5, [], DETERMINISTIC);
    expect(item).not.toBeNull();
    const closest = Math.min(
      ...bank.filter((q) => q.skill === item!.skill).map((q) => Math.abs(q.difficulty - 1.5)),
    );
    expect(Math.abs(item!.difficulty - 1.5)).toBeCloseTo(closest, 5);
  });

  it('nunca repite una pregunta ya usada', () => {
    const answers: AdministeredAnswer[] = [];
    const seen = new Set<string>();

    for (let i = 0; i < 40; i++) {
      const item = selectNextItem(bank, 0, answers, DETERMINISTIC);
      expect(item).not.toBeNull();
      expect(seen.has(item!.id)).toBe(false);
      seen.add(item!.id);
      answers.push({ itemId: item!.id, skill: item!.skill, difficulty: item!.difficulty, correct: true });
    }
  });

  it('devuelve null cuando el banco se agota', () => {
    const tiny: PlacementItem[] = [{ id: 'only', skill: 'GRAMMAR', difficulty: 0 }];
    const used: AdministeredAnswer[] = [
      { itemId: 'only', skill: 'GRAMMAR', difficulty: 0, correct: true },
    ];
    expect(selectNextItem(tiny, 0, used, DETERMINISTIC)).toBeNull();
  });

  it('cae a otra habilidad si la que tocaba se quedó sin preguntas', () => {
    // Solo hay listening disponible, pero por cuota tocaría gramática.
    const onlyListening: PlacementItem[] = [{ id: 'l1', skill: 'LISTENING', difficulty: 0 }];
    const item = selectNextItem(onlyListening, 0, [], DETERMINISTIC);
    expect(item?.skill).toBe('LISTENING');
  });

  it('con exposureWindow > 1 no le sirve siempre el mismo test a todo el mundo', () => {
    const first = new Set<string>();
    for (let seed = 0; seed < 20; seed++) {
      const rng = () => seed / 20;
      first.add(selectNextItem(bank, 0, [], DEFAULT_CONFIG, rng)!.id);
    }
    expect(first.size).toBeGreaterThan(1);
  });

  it('desempata de forma estable, sin depender del orden del banco', () => {
    // Dos preguntas equidistantes de θ = 0.
    const tie: PlacementItem[] = [
      { id: 'b', skill: 'GRAMMAR', difficulty: 1 },
      { id: 'a', skill: 'GRAMMAR', difficulty: -1 },
    ];
    const forward = selectNextItem(tie, 0, [], DETERMINISTIC);
    const reversed = selectNextItem([...tie].reverse(), 0, [], DETERMINISTIC);
    expect(forward?.id).toBe(reversed?.id);
  });
});
