import { ErrorType } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { classifyError } from './error-classifier';

/**
 * La taxonomía de errores es el foso competitivo del producto: si clasifica
 * mal, la lista viva de errores del hispanohablante se llena de OTHER y no
 * sirve para decidir nada.
 */
describe('classifyError', () => {
  it('detecta el sujeto omitido, el calco más directo del español', () => {
    expect(classifyError('Is raining', 'It is raining', 'Falta el sujeto.')).toBe(
      ErrorType.MISSING_SUBJECT,
    );
    expect(
      classifyError(
        'Is a very interesting job',
        'It is a very interesting job',
        'En inglés no se puede omitir el sujeto de la oración.',
      ),
    ).toBe(ErrorType.MISSING_SUBJECT);
    expect(classifyError('Are three books', 'There are three books', '')).toBe(
      ErrorType.MISSING_SUBJECT,
    );
  });

  it('no confunde añadir un artículo con añadir un sujeto', () => {
    expect(
      classifyError(
        'I am software engineer',
        'I am a software engineer',
        'Siempre usamos un artículo antes de una profesión.',
      ),
    ).toBe(ErrorType.ARTICLE);
  });

  it('detecta have vs be con la edad', () => {
    expect(
      classifyError('I have 25 years', 'I am 25 years old', 'La edad se expresa con to be.'),
    ).toBe(ErrorType.HAVE_VS_BE);
  });

  it('detecta la e fantasma antes de s + consonante', () => {
    expect(classifyError('I want to espeak English', 'I want to speak English', '')).toBe(
      ErrorType.EPENTHETIC_E,
    );
    expect(classifyError('I am a estudent', 'I am a student', '')).toBe(
      ErrorType.EPENTHETIC_E,
    );
  });

  it('detecta el orden adjetivo-sustantivo invertido', () => {
    expect(classifyError('a house big', 'a big house', '')).toBe(ErrorType.ADJ_NOUN_ORDER);
  });

  it('detecta like/as, que en español son la misma palabra', () => {
    expect(
      classifyError(
        'I work like a backend developer',
        'I work as a backend developer',
        "'As' se usa para roles.",
      ),
    ).toBe(ErrorType.PREPOSITION);
  });

  it('detecta falsos amigos por la palabra y por la explicación', () => {
    expect(classifyError('Actually I live in Madrid', 'Currently I live in Madrid', '')).toBe(
      ErrorType.FALSE_FRIEND,
    );
    expect(classifyError('I am embarrassed', 'I am pregnant', 'Es un falso amigo.')).toBe(
      ErrorType.FALSE_FRIEND,
    );
  });

  it('usa la explicación en español cuando la forma no basta', () => {
    expect(classifyError('I go yesterday', 'I went yesterday', 'Se usa el pasado simple.')).toBe(
      ErrorType.VERB_TENSE,
    );
    expect(classifyError('fifteen', 'fifty', 'Cambia la sílaba tónica.')).toBe(
      ErrorType.PRONUNCIATION,
    );
    expect(classifyError('two book', 'two books', 'El plural lleva -s.')).toBe(
      ErrorType.PLURAL,
    );
  });

  it('cae en OTHER cuando de verdad no encaja, sin reventar', () => {
    expect(classifyError('', '', '')).toBe(ErrorType.OTHER);
    expect(classifyError('blah', 'blah blah', 'algo raro')).toBe(ErrorType.OTHER);
  });
});
