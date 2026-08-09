/**
 * JSON Schema del plan que diseña el tutor.
 *
 * El plan es la promesa que la app le hace al usuario, así que la salida se
 * acota fuerte: los tipos de clase y las habilidades vienen de los enums del
 * schema de base de datos, no de texto libre.
 */

import { CefrLevel, SkillType, StudyItemKind } from '@prisma/client';

export interface StudyPlanExtraction {
  summaryEs: string;
  targetLevel: CefrLevel;
  hoursPerWeek: number;
  focusSkills: SkillType[];
  weekThemes: Array<{ weekNumber: number; themeEs: string }>;
  items: Array<{
    weekNumber: number;
    kind: StudyItemKind;
    skill: SkillType;
    titleEs: string;
    titleEn: string;
    descriptionEs: string;
    focusPoints: string[];
    estimatedMinutes: number;
  }>;
}

export const STUDY_PLAN_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'summaryEs',
    'targetLevel',
    'hoursPerWeek',
    'focusSkills',
    'weekThemes',
    'items',
  ],
  properties: {
    summaryEs: {
      type: 'string',
      description:
        'Lo que el tutor le lee en voz alta: por qué este plan para esta persona. Español, de tú, 4 o 5 frases.',
    },
    targetLevel: {
      type: 'string',
      enum: Object.values(CefrLevel),
      description: 'Nivel CEFR realista al final del plan, dado el tiempo disponible.',
    },
    hoursPerWeek: {
      type: 'number',
      description: 'Horas semanales que implica el plan. Debe caber en su compromiso diario.',
    },
    focusSkills: {
      type: 'array',
      items: { type: 'string', enum: Object.values(SkillType) },
      description: 'Las 1 a 3 habilidades más flojas, que reciben más peso.',
    },
    weekThemes: {
      type: 'array',
      description:
        'El arco del plan: UNA línea por semana, para TODAS las semanas del plan, sin saltarse ninguna. Es lo que le enseña al usuario hacia dónde va.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['weekNumber', 'themeEs'],
        properties: {
          weekNumber: { type: 'integer', description: 'Semana del plan, empezando en 1.' },
          themeEs: {
            type: 'string',
            description:
              'El foco de esa semana en una frase corta en español: "Pasado simple y contar tu experiencia laboral".',
          },
        },
      },
    },
    items: {
      type: 'array',
      description:
        'Las clases detalladas, en orden. SOLO de las primeras semanas que se te indican, no de todo el plan: 3 a 5 clases por semana.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'weekNumber',
          'kind',
          'skill',
          'titleEs',
          'titleEn',
          'descriptionEs',
          'focusPoints',
          'estimatedMinutes',
        ],
        properties: {
          weekNumber: { type: 'integer', description: 'Semana del plan, empezando en 1.' },
          kind: { type: 'string', enum: Object.values(StudyItemKind) },
          skill: { type: 'string', enum: Object.values(SkillType) },
          titleEs: {
            type: 'string',
            description: 'Título corto en español, concreto. Es lo que ve el usuario en la lista.',
          },
          titleEn: { type: 'string', description: 'El mismo título en inglés.' },
          descriptionEs: {
            type: 'string',
            description: 'Una o dos frases: qué se practica y para qué le sirve a ESTA persona.',
          },
          focusPoints: {
            type: 'array',
            items: { type: 'string' },
            description:
              'De 2 a 5 puntos concretos: "past simple de verbos irregulares", no "gramática".',
          },
          estimatedMinutes: {
            type: 'integer',
            enum: [5, 10, 15, 20, 30, 45, 60],
            description: 'Duración de la clase. Un MOCK_EXAM puede pasar de 20 minutos.',
          },
        },
      },
    },
  },
} as const satisfies Record<string, unknown>;
