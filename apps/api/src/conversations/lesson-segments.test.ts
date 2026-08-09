import { describe, expect, it } from 'vitest';
import { LESSON_BLOCKS, lessonSegments } from './prompts';

/**
 * El reparto de minutos de una clase.
 *
 * Antes cada clase era una sola actividad y, como el canal siempre es
 * conversar, todas se sentían igual. Estos tests fijan que el reparto sea el
 * que se prometió: 15 minutos = 5 de gramática, 5 de lectura y 5 de habla.
 */
describe('lessonSegments', () => {
  it('reparte 15 minutos en 5, 5 y 5', () => {
    const segments = lessonSegments(15, 'SPEAKING');

    expect(segments.map((s) => s.block)).toEqual(['GRAMMAR', 'READING', 'SPEAKING']);
    expect(segments.map((s) => s.minutes)).toEqual([5, 5, 5]);
  });

  it('nunca reparte más minutos de los que dura la clase', () => {
    for (const minutes of [9, 10, 15, 20, 30, 45, 60]) {
      const total = lessonSegments(minutes, 'GRAMMAR').reduce((a, s) => a + s.minutes, 0);
      expect(total).toBe(minutes);
    }
  });

  it('el minuto sobrante va al bloque que da nombre a la clase', () => {
    // 20 no es divisible entre 3: sobran 2 minutos.
    const gramatica = lessonSegments(20, 'GRAMMAR');
    expect(gramatica.find((s) => s.block === 'GRAMMAR')?.minutes).toBe(8);

    const habla = lessonSegments(20, 'SPEAKING');
    expect(habla.find((s) => s.block === 'SPEAKING')?.minutes).toBe(8);

    // Una clase de vocabulario se apoya en la lectura.
    const vocabulario = lessonSegments(20, 'VOCABULARY');
    expect(vocabulario.find((s) => s.block === 'READING')?.minutes).toBe(8);
  });

  it('los tres bloques aparecen siempre, aunque la clase sea corta', () => {
    const segments = lessonSegments(9, 'LISTENING');
    expect(segments).toHaveLength(LESSON_BLOCKS.length);
    expect(segments.every((s) => s.minutes >= 3)).toBe(true);
  });

  it('un simulacro no se parte: solo tiene sentido entero', () => {
    expect(lessonSegments(60, 'MOCK_EXAM')).toEqual([]);
    expect(lessonSegments(45, 'WRITING')).toEqual([]);
    expect(lessonSegments(10, 'EXAM_DRILL')).toEqual([]);
  });

  it('una clase demasiado corta tampoco se parte', () => {
    // Con menos de 3 minutos por bloque no da tiempo ni a plantearlo.
    expect(lessonSegments(5, 'GRAMMAR')).toEqual([]);
    expect(lessonSegments(8, 'SPEAKING')).toEqual([]);
  });
});
