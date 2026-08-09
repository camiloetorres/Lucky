import { describe, expect, it } from 'vitest';
import { lessonXp } from './progress.service';

describe('lessonXp', () => {
  it('paga por minuto de clase', () => {
    expect(lessonXp(15)).toBe(30);
    expect(lessonXp(20)).toBe(40);
    expect(lessonXp(60)).toBe(120);
  });

  it('nunca baja del suelo: una clase corta también cuenta', () => {
    expect(lessonXp(5)).toBe(10);
    expect(lessonXp(1)).toBe(10);
    expect(lessonXp(0)).toBe(10);
  });

  it('una clase más larga siempre vale más que una corta', () => {
    const minutes = [5, 10, 15, 20, 30, 45, 60];
    const values = minutes.map(lessonXp);

    for (let i = 1; i < values.length; i++) {
      expect(values[i]!).toBeGreaterThanOrEqual(values[i - 1]!);
    }
  });
});
