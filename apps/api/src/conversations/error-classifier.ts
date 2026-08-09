import { ErrorType } from '@prisma/client';

/**
 * Clasifica una corrección del tutor en la taxonomía de errores del
 * hispanohablante.
 *
 * Esto es lo que convierte la "lista viva" de ROBIN-CONTEXT en datos:
 * con esto se puede preguntar a la base qué falla de verdad la gente real,
 * y ampliar el foso competitivo con evidencia en vez de intuición.
 *
 * Es una heurística deliberadamente simple. Cuando haya volumen real, el
 * siguiente paso es pedirle la etiqueta al propio tutor en el bloque
 * <corrections> y usar esto solo como respaldo.
 */

/** Falsos amigos: el error nº1. Pares inglés → lo que el hispanohablante creía. */
const FALSE_FRIENDS = [
  'actually',
  'assist',
  'realize',
  'carpet',
  'embarrassed',
  'exit',
  'library',
  'sensible',
  'support',
  'attend',
  'constipated',
  'fabric',
  'molest',
  'parents',
  'introduce',
];

/** Sujetos que el hispanohablante omite por calco del español. */
const SUBJECT_PRONOUNS = ['it', 'there', 'he', 'she', 'they', 'we', 'you'];

interface Rule {
  type: ErrorType;
  test: (original: string, corrected: string, ruleEs: string) => boolean;
}

const RULES: Rule[] = [
  {
    type: ErrorType.FALSE_FRIEND,
    test: (original, _corrected, ruleEs) =>
      /falso amigo/i.test(ruleEs) || FALSE_FRIENDS.some((w) => wordIn(original, w)),
  },
  {
    type: ErrorType.HAVE_VS_BE,
    // "I have 25 years" → "I am 25 years old"
    test: (original, corrected) =>
      /\bhave\s+\d+\s+years?\b/i.test(original) && /\bam\b.*\byears? old\b/i.test(corrected),
  },
  {
    type: ErrorType.MISSING_SUBJECT,
    /**
     * "Is raining" → "It is raining".
     *
     * El español deja caer el sujeto y el inglés no, así que la corrección
     * consiste en anteponer un pronombre y dejar el resto igual. Se compara
     * por palabras para que la puntuación o las mayúsculas no despisten.
     */
    test: (original, corrected) => {
      const before = words(original);
      const after = words(corrected);
      if (after.length !== before.length + 1) return false;

      const [subject, ...rest] = after;
      return (
        SUBJECT_PRONOUNS.includes(subject ?? '') && rest.join(' ') === before.join(' ')
      );
    },
  },
  {
    type: ErrorType.EPENTHETIC_E,
    // "espeak", "estudent": e- delante de s + consonante.
    test: (original) => /\be(s[bcdfgklmnpqrtvwxz])/i.test(original),
  },
  {
    type: ErrorType.ADJ_NOUN_ORDER,
    // "house big" → "big house": mismas palabras, orden invertido.
    test: (original, corrected) => {
      const a = words(original);
      const b = words(corrected);
      return a.length >= 2 && a.length === b.length && sameSet(a, b) && a.join() !== b.join();
    },
  },
  {
    type: ErrorType.AUX_DO_DOES_DID,
    test: (original, corrected, ruleEs) =>
      /\b(do|does|did)\b/i.test(corrected) !== /\b(do|does|did)\b/i.test(original) ||
      /auxiliar/i.test(ruleEs),
  },
  {
    type: ErrorType.VERB_CONFUSION,
    test: (original, corrected) =>
      swapped(original, corrected, ['make', 'do']) ||
      swapped(original, corrected, ['say', 'tell']) ||
      swapped(original, corrected, ['listen', 'hear']) ||
      swapped(original, corrected, ['look', 'watch', 'see']),
  },
  {
    type: ErrorType.PREPOSITION,
    test: (original, corrected, ruleEs) =>
      /preposici/i.test(ruleEs) ||
      swapped(original, corrected, ['in', 'on', 'at', 'to', 'for']) ||
      // "I work like a developer" → "as". El español usa "como" para las dos
      // cosas, así que este error sale prácticamente en toda entrevista.
      swapped(original, corrected, ['as', 'like']),
  },
  {
    type: ErrorType.ARTICLE,
    test: (_original, _corrected, ruleEs) => /art[ií]culo/i.test(ruleEs),
  },
  {
    type: ErrorType.PLURAL,
    test: (_original, _corrected, ruleEs) => /plural|singular/i.test(ruleEs),
  },
  {
    type: ErrorType.VERB_TENSE,
    test: (_original, _corrected, ruleEs) =>
      /tiempo verbal|pasado|presente|futuro|perfect|condicional/i.test(ruleEs),
  },
  {
    type: ErrorType.PRONUNCIATION,
    test: (_original, _corrected, ruleEs) => /pronunci|acento|s[ií]laba/i.test(ruleEs),
  },
];

export function classifyError(
  original: string,
  corrected: string,
  ruleEs: string,
): ErrorType {
  for (const rule of RULES) {
    try {
      if (rule.test(original, corrected, ruleEs)) return rule.type;
    } catch {
      // Una regla que falla no debe impedir clasificar con las demás.
    }
  }
  return ErrorType.OTHER;
}

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\s']/gu, '')
    .split(/\s+/)
    .filter(Boolean);
}

function wordIn(text: string, word: string): boolean {
  return new RegExp(`\\b${word}\\b`, 'i').test(text);
}

function sameSet(a: string[], b: string[]): boolean {
  const sortedA = [...a].sort().join('|');
  const sortedB = [...b].sort().join('|');
  return sortedA === sortedB;
}

/** ¿Se cambió una palabra del grupo por otra del mismo grupo? */
function swapped(original: string, corrected: string, group: string[]): boolean {
  const inOriginal = group.filter((w) => wordIn(original, w));
  const inCorrected = group.filter((w) => wordIn(corrected, w));
  return (
    inOriginal.length > 0 &&
    inCorrected.length > 0 &&
    inOriginal.some((w) => !inCorrected.includes(w))
  );
}
