import { describe, expect, it } from 'vitest';
import {
  matchesAnswer,
  readFillBlank,
  readMatchPairs,
  readMultipleChoice,
  readOrderWords,
} from './types';

/**
 * La comparación de respuestas escritas.
 *
 * Marcar mal un "good morning" sin mayúscula es la clase de injusticia que
 * hace abandonar una app de idiomas. Estos tests fijan qué se perdona.
 */
describe('matchesAnswer', () => {
  it('perdona mayúsculas, puntuación y espacios de más', () => {
    expect(matchesAnswer('good morning', ['Good morning'])).toBe(true);
    expect(matchesAnswer('Good Morning!', ['Good morning'])).toBe(true);
    expect(matchesAnswer('  good   morning  ', ['Good morning'])).toBe(true);
    expect(matchesAnswer('¿Good morning?', ['Good morning'])).toBe(true);
  });

  it('perdona los acentos, que el hispanohablante pone por inercia', () => {
    expect(matchesAnswer('cafe', ['café'])).toBe(true);
    expect(matchesAnswer('CAFÉ', ['cafe'])).toBe(true);
  });

  it('acepta cualquiera de las respuestas válidas', () => {
    expect(matchesAnswer('is', ['is', "'s"])).toBe(true);
    expect(matchesAnswer("'s", ['is', "'s"])).toBe(true);
  });

  it('no perdona una palabra distinta', () => {
    expect(matchesAnswer('good night', ['Good morning'])).toBe(false);
    expect(matchesAnswer('are', ['is'])).toBe(false);
    expect(matchesAnswer('', ['is'])).toBe(false);
  });
});

/**
 * Los lectores de contenido. El `content` viene sin tipar de la base, así que
 * un ejercicio mal sembrado tiene que detectarse y saltarse, no reventar la
 * lección entera.
 */
describe('lectura del contenido', () => {
  it('lee una opción múltiple bien formada', () => {
    const data = readMultipleChoice({
      options: [{ id: 'a', text: 'Good night' }, { id: 'b', text: 'Good morning' }],
      correct: 'b',
    });

    expect(data?.correct).toBe('b');
    expect(data?.options).toHaveLength(2);
  });

  it('descarta opciones mal formadas sin tirar el resto', () => {
    const data = readMultipleChoice({
      options: [{ id: 'a', text: 'Bien' }, { nope: true }, 'suelta'],
      correct: 'a',
    });

    expect(data?.options).toHaveLength(1);
  });

  it('devuelve null cuando el contenido no sirve', () => {
    expect(readMultipleChoice(null)).toBeNull();
    expect(readMultipleChoice({ options: [] })).toBeNull();
    expect(readMultipleChoice({ correct: 'a' })).toBeNull();
    expect(readFillBlank({ sentence: 'sin respuestas' })).toBeNull();
    expect(readMatchPairs({ pairs: [] })).toBeNull();
    // Una sola palabra no se puede ordenar.
    expect(readOrderWords({ sentence: 'Hello' })).toBeNull();
  });

  it('parte la frase de ordenar palabras', () => {
    const data = readOrderWords({ sentence: 'I went to the office' });
    expect(data?.words).toEqual(['I', 'went', 'to', 'the', 'office']);
  });

  it('normaliza los pares aunque vengan con más elementos', () => {
    const data = readMatchPairs({ pairs: [['Hello', 'Hola', 'extra']] });
    expect(data?.pairs).toEqual([['Hello', 'Hola']]);
  });
});
