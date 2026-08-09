/**
 * Los siete tipos de ejercicio.
 *
 * El `content` viene sin tipar de la base (es un Json), así que cada
 * componente valida lo suyo antes de pintar. Un ejercicio mal sembrado no
 * puede tumbar la lección entera: se salta y se cuenta como acertado, porque
 * el fallo es nuestro, no del usuario.
 */

export interface Exercise {
  id: string;
  type: string;
  promptEs: string;
  hintEs: string | null;
  audioUrl: string | null;
  content: unknown;
}

/** Lo que devuelve un ejercicio cuando el usuario responde. */
export interface ExerciseAnswer {
  isCorrect: boolean;
  response: unknown;
}

export interface ExerciseProps {
  exercise: Exercise;
  /** Se llama una sola vez, cuando el usuario confirma su respuesta. */
  onAnswer: (answer: ExerciseAnswer) => void;
  disabled: boolean;
}

// -----------------------------------------------------------------------------
// Lectores de `content`. Devuelven null si la forma no es la esperada.
// -----------------------------------------------------------------------------

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function readMultipleChoice(content: unknown) {
  const c = asRecord(content);
  if (!c || !Array.isArray(c.options) || typeof c.correct !== 'string') return null;

  const options = c.options
    .map((o) => asRecord(o))
    .filter((o): o is Record<string, unknown> => o !== null)
    .filter((o) => typeof o.id === 'string' && typeof o.text === 'string')
    .map((o) => ({ id: o.id as string, text: o.text as string }));

  return options.length > 0 ? { options, correct: c.correct } : null;
}

export function readFillBlank(content: unknown) {
  const c = asRecord(content);
  if (!c || typeof c.sentence !== 'string' || !Array.isArray(c.answers)) return null;

  const answers = c.answers.filter((a): a is string => typeof a === 'string');
  return answers.length > 0 ? { sentence: c.sentence, answers } : null;
}

export function readMatchPairs(content: unknown) {
  const c = asRecord(content);
  if (!c || !Array.isArray(c.pairs)) return null;

  const pairs = c.pairs
    .filter((p): p is [string, string] => Array.isArray(p) && p.length >= 2)
    .map(([left, right]) => [String(left), String(right)] as [string, string]);

  return pairs.length > 0 ? { pairs } : null;
}

export function readListenType(content: unknown) {
  const c = asRecord(content);
  return c && typeof c.answer === 'string' ? { answer: c.answer } : null;
}

export function readSpeak(content: unknown) {
  const c = asRecord(content);
  if (!c || typeof c.targetText !== 'string') return null;
  return {
    targetText: c.targetText,
    minAccuracy: typeof c.minAccuracy === 'number' ? c.minAccuracy : 0.7,
  };
}

export function readOrderWords(content: unknown) {
  const c = asRecord(content);
  if (!c || typeof c.sentence !== 'string') return null;
  const words = c.sentence.split(/\s+/).filter(Boolean);
  return words.length > 1 ? { sentence: c.sentence, words } : null;
}

export function readTranslate(content: unknown) {
  const c = asRecord(content);
  if (!c || !Array.isArray(c.answers)) return null;
  const answers = c.answers.filter((a): a is string => typeof a === 'string');
  return answers.length > 0 ? { answers } : null;
}

// -----------------------------------------------------------------------------

/**
 * Compara lo que escribió el usuario con la respuesta esperada.
 *
 * Se ignoran mayúsculas, acentos, puntuación y espacios de más: el ejercicio
 * mide si sabe la frase, no si sabe teclear. Marcar mal un "good morning" sin
 * mayúscula es la clase de injusticia que hace abandonar.
 */
export function matchesAnswer(written: string, accepted: readonly string[]): boolean {
  const normalize = (text: string) =>
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[.,;:!?¿¡'"]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  const value = normalize(written);
  return accepted.some((answer) => normalize(answer) === value);
}
