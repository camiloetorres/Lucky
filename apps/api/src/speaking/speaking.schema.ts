/**
 * JSON Schema de la evaluación oral.
 *
 * Las bandas se acotan con `enum` porque `output_config.format` no admite
 * restricciones numéricas (`minimum`, `multipleOf`). El enum garantiza que
 * salgan valores válidos de IELTS: 0 a 9 en pasos de 0.5.
 */

import { MAX_BAND } from '../exam/ielts';

/** [0, 0.5, 1, ... 9] */
export const HALF_BANDS: number[] = Array.from(
  { length: MAX_BAND * 2 + 1 },
  (_, i) => i / 2,
);

const band = (criterion: string, guidance: string) => ({
  type: 'number',
  enum: HALF_BANDS,
  description: `Banda de ${criterion}. ${guidance}`,
});

export interface SpeakingExtraction {
  fluencyBand: number;
  lexicalBand: number;
  grammarBand: number;
  pronunciationBand: number;
  strengthsEs: string[];
  weaknessesEs: string[];
  feedbackEs: string;
}

export const SPEAKING_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'fluencyBand',
    'lexicalBand',
    'grammarBand',
    'pronunciationBand',
    'strengthsEs',
    'weaknessesEs',
    'feedbackEs',
  ],
  properties: {
    fluencyBand: band(
      'Fluency and Coherence',
      'Mide si sostiene el discurso, si conecta ideas y cuánto se traba.',
    ),
    lexicalBand: band(
      'Lexical Resource',
      'Mide la riqueza y precisión del vocabulario, incluidos los falsos amigos.',
    ),
    grammarBand: band(
      'Grammatical Range and Accuracy',
      'Mide la variedad de estructuras y cuántos errores comete.',
    ),
    pronunciationBand: band(
      'Pronunciation',
      'Estimada desde la transcripción. Si no hay señal suficiente, iguálala a fluency.',
    ),
    strengthsEs: {
      type: 'array',
      items: { type: 'string' },
      description: 'Entre 1 y 3 cosas concretas que hizo bien. En español.',
    },
    weaknessesEs: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Entre 1 y 3 cosas concretas que le frenan, priorizando errores típicos del hispanohablante. En español.',
    },
    feedbackEs: {
      type: 'string',
      description:
        'Lo que el tutor le dice al usuario: 2 o 3 frases en español, de tú, empezando por lo positivo.',
    },
  },
} as const satisfies Record<string, unknown>;
