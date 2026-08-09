/**
 * JSON Schema de lo que el tutor extrae de la entrevista.
 *
 * Va a `output_config.format` de la API de Claude, así que tiene que cumplir
 * sus reglas: `additionalProperties: false` en todos los objetos, todo lo que
 * se espera en `required`, y nada de `minimum` / `maxLength` (no soportados).
 * Lo que se puede acotar se acota con `enum`.
 */

import { ExamTarget, GoalReason } from '@prisma/client';

/** Campo opcional: se pide siempre, pero el tutor puede devolver null. */
const nullable = (schema: Record<string, unknown>) => ({
  anyOf: [schema, { type: 'null' }],
});

export interface InterviewExtraction {
  userName: string | null;
  reason: GoalReason;
  reasonOther: string | null;
  motivationEs: string;
  examTarget: ExamTarget;
  targetBand: number | null;
  examDate: string | null;
  dailyMinutesGoal: number;
  interestSlugs: string[];
  interviewNotesEs: string;
}

export const INTERVIEW_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'userName',
    'reason',
    'reasonOther',
    'motivationEs',
    'examTarget',
    'targetBand',
    'examDate',
    'dailyMinutesGoal',
    'interestSlugs',
    'interviewNotesEs',
  ],
  properties: {
    userName: nullable({
      type: 'string',
      description:
        'Cómo se llama, tal y como lo dijo. null si no llegó a decirlo: no lo deduzcas del correo ni de nada más.',
    }),
    reason: {
      type: 'string',
      enum: Object.values(GoalReason),
      description: 'Motivación principal. MIGRATE si el objetivo es emigrar o residencia.',
    },
    reasonOther: nullable({
      type: 'string',
      description: 'Solo si reason es OTHER: en qué consiste, en español.',
    }),
    motivationEs: {
      type: 'string',
      description:
        'Para qué necesita el inglés, concreto y en sus propias palabras. Una o dos frases en español.',
    },
    examTarget: {
      type: 'string',
      enum: Object.values(ExamTarget),
      description:
        'NONE si no mencionó examen. Si habló de Canadá, PR o Express Entry sin precisar, usa IELTS_GENERAL.',
    },
    targetBand: nullable({
      type: 'number',
      description: 'Banda o puntaje objetivo que dijo. null si no lo mencionó.',
    }),
    examDate: nullable({
      type: 'string',
      description: 'Fecha del examen en formato YYYY-MM-DD. null si no tiene fecha.',
    }),
    dailyMinutesGoal: {
      type: 'integer',
      enum: [5, 10, 15, 30],
      description:
        'Minutos diarios que dijo que puede dedicar, redondeados al valor más cercano de la lista.',
    },
    interestSlugs: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Entre 3 y 8 slugs del catálogo que se te pasa. Elige por lo que contó, no por lo que suene bien. Si no dio pistas suficientes, complétalos con los relacionados con su motivación.',
    },
    interviewNotesEs: {
      type: 'string',
      description:
        'Notas para el tutor en futuras clases: contexto laboral o familiar, qué intentó antes, qué le da miedo, qué le motiva. En español, máximo 6 líneas.',
    },
  },
} as const satisfies Record<string, unknown>;
