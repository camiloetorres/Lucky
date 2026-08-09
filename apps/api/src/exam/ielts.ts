/**
 * IELTS General Training — conocimiento del examen.
 *
 * Es el examen que pide Canadá para Express Entry y residencia permanente.
 * Este archivo es puro (sin Nest, sin Prisma) para poder testearlo solo y
 * para que el tutor y el plan de estudio compartan una única fuente de verdad.
 *
 * Fuentes: descriptores públicos de banda de IELTS y la tabla de equivalencias
 * IELTS → CLB de IRCC (Immigration, Refugees and Citizenship Canada).
 */

import type { CefrLevel, ExamTarget, SkillType } from '@prisma/client';

/** Las 4 destrezas que puntúa IELTS, cada una con su propia banda. */
export const IELTS_SKILLS = ['LISTENING', 'READING', 'WRITING', 'SPEAKING'] as const;
export type IeltsSkill = (typeof IELTS_SKILLS)[number];

/** Los 4 criterios de IELTS Speaking. El tutor puntúa cada uno por separado. */
export const SPEAKING_CRITERIA = [
  'fluency',
  'lexical',
  'grammar',
  'pronunciation',
] as const;
export type SpeakingCriterion = (typeof SPEAKING_CRITERIA)[number];

// =============================================================================
// BANDAS
// =============================================================================

/** Banda mínima y máxima. IELTS puntúa de 0 a 9 en pasos de 0.5. */
export const MIN_BAND = 0;
export const MAX_BAND = 9;

/**
 * Redondea al medio punto más cercano, que es la regla oficial de IELTS para
 * la banda global: .25 sube a .5 y .75 sube al entero siguiente.
 */
export function roundToHalfBand(value: number): number {
  const clamped = Math.min(MAX_BAND, Math.max(MIN_BAND, value));
  return Math.round(clamped * 2) / 2;
}

/** Banda global de speaking: media de los 4 criterios, redondeada. */
export function overallSpeakingBand(bands: Record<SpeakingCriterion, number>): number {
  const sum = SPEAKING_CRITERIA.reduce((acc, c) => acc + bands[c], 0);
  return roundToHalfBand(sum / SPEAKING_CRITERIA.length);
}

// =============================================================================
// EQUIVALENCIAS
// =============================================================================

/**
 * IELTS General Training → CLB (IRCC). Cada nivel CLB exige un mínimo distinto
 * por destreza, así que la tabla no se puede colapsar en un solo número.
 *
 * Express Entry pide CLB 7 como mínimo en las 4 destrezas para el programa de
 * trabajadores calificados; CLB 9 es el que da el máximo de puntos.
 */
const CLB_TABLE: ReadonlyArray<{ clb: number } & Record<IeltsSkill, number>> = [
  { clb: 10, LISTENING: 8.5, READING: 8.0, WRITING: 7.5, SPEAKING: 7.5 },
  { clb: 9, LISTENING: 8.0, READING: 7.0, WRITING: 7.0, SPEAKING: 7.0 },
  { clb: 8, LISTENING: 7.5, READING: 6.5, WRITING: 6.5, SPEAKING: 6.5 },
  { clb: 7, LISTENING: 6.0, READING: 6.0, WRITING: 6.0, SPEAKING: 6.0 },
  { clb: 6, LISTENING: 5.5, READING: 5.0, WRITING: 5.5, SPEAKING: 5.5 },
  { clb: 5, LISTENING: 5.0, READING: 4.0, WRITING: 5.0, SPEAKING: 5.0 },
  { clb: 4, LISTENING: 4.5, READING: 3.5, WRITING: 4.0, SPEAKING: 4.0 },
];

/** CLB que otorga una banda concreta en una destreza concreta. 0 si no llega a CLB 4. */
export function bandToClb(skill: IeltsSkill, band: number): number {
  for (const row of CLB_TABLE) {
    if (band >= row[skill]) return row.clb;
  }
  return 0;
}

/** Banda mínima que hay que sacar en esa destreza para alcanzar un CLB. */
export function bandNeededForClb(skill: IeltsSkill, clb: number): number | null {
  return CLB_TABLE.find((row) => row.clb === clb)?.[skill] ?? null;
}

/**
 * IELTS → CEFR. Aproximación estándar; sirve para conectar el resultado del
 * speaking con el nivel que da el test adaptativo (que ya habla en CEFR).
 */
export function bandToCefr(band: number): CefrLevel {
  if (band < 3) return 'A1';
  if (band < 4) return 'A2';
  if (band < 5.5) return 'B1';
  if (band < 7) return 'B2';
  if (band < 8.5) return 'C1';
  return 'C2';
}

/** CEFR → banda esperable. Se usa para proponer una meta realista en el plan. */
export function cefrToBand(level: CefrLevel): number {
  switch (level) {
    case 'A1':
      return 2.5;
    case 'A2':
      return 3.5;
    case 'B1':
      return 4.5;
    case 'B2':
      return 6.0;
    case 'C1':
      return 7.5;
    case 'C2':
      return 8.5;
  }
}

// =============================================================================
// ESTRUCTURA DEL EXAMEN
// =============================================================================

export interface ExamPart {
  skill: IeltsSkill;
  nameEn: string;
  descriptionEs: string;
  minutes: number;
  /** Lo que más se le atraganta al hispanohablante en esta parte. */
  trapsEs: string[];
}

export const IELTS_GENERAL_PARTS: readonly ExamPart[] = [
  {
    skill: 'LISTENING',
    nameEn: 'Listening',
    descriptionEs:
      '4 secciones, 40 preguntas, 30 minutos. Conversaciones cotidianas y monólogos. Solo se escucha UNA vez.',
    minutes: 30,
    trapsEs: [
      'Distinguir números parecidos: fifteen / fifty, thirteen / thirty',
      'Deletreo de nombres y direcciones (spelling)',
      'Acentos británico y australiano, no solo americano',
      'Los distractores: el hablante se corrige a sí mismo y la primera respuesta es falsa',
    ],
  },
  {
    skill: 'READING',
    nameEn: 'Reading (General Training)',
    descriptionEs:
      '3 secciones, 40 preguntas, 60 minutos. Avisos, folletos, textos de trabajo y un texto largo de interés general.',
    minutes: 60,
    trapsEs: [
      'Falsos amigos que cambian el sentido de la respuesta',
      'True / False / Not Given: "Not Given" no es "False"',
      'No da tiempo a leerlo todo: hay que hacer skimming y scanning',
    ],
  },
  {
    skill: 'WRITING',
    nameEn: 'Writing (General Training)',
    descriptionEs:
      'Task 1: una carta de mínimo 150 palabras en 20 minutos. Task 2: un ensayo de mínimo 250 palabras en 40 minutos. Task 2 vale el doble.',
    minutes: 60,
    trapsEs: [
      'Registro de la carta: formal, semiformal o informal según a quién se escribe',
      'Calcar la estructura del español da frases larguísimas; el inglés escrito es más corto',
      'Escribir menos del mínimo de palabras es penalización automática',
      'Repetir el vocabulario del enunciado en vez de parafrasear',
    ],
  },
  {
    skill: 'SPEAKING',
    nameEn: 'Speaking',
    descriptionEs:
      '11-14 minutos con un examinador real. Part 1: preguntas personales. Part 2: hablar 2 minutos seguidos sobre una tarjeta. Part 3: discusión abstracta.',
    minutes: 14,
    trapsEs: [
      'Part 2: quedarse callado antes del minuto. Hay que aguantar 2 minutos',
      'Respuestas de una sola palabra en Part 1; hay que extender siempre',
      'Pronunciación: la "e" fantasma antes de s+consonante (espeak, estudent)',
      'Part 3 pide opinión y justificación, no datos personales',
    ],
  },
];

/** Las 3 partes del IELTS Speaking, que es lo que evalúa la prueba oral. */
export const SPEAKING_PARTS = [
  {
    part: 1,
    nameEn: 'Introduction and interview',
    descriptionEs: 'Preguntas sobre ti: casa, trabajo, estudios, rutina, aficiones.',
    minutes: 5,
  },
  {
    part: 2,
    nameEn: 'Long turn (cue card)',
    descriptionEs: '1 minuto para preparar y 2 minutos hablando sin parar sobre un tema.',
    minutes: 4,
  },
  {
    part: 3,
    nameEn: 'Two-way discussion',
    descriptionEs: 'Discusión abstracta relacionada con el tema del Part 2. Opinión y justificación.',
    minutes: 5,
  },
] as const;

// =============================================================================
// DESCRIPTORES DE BANDA (SPEAKING)
// =============================================================================

/**
 * Resumen en español de los descriptores públicos de IELTS Speaking. Se le
 * inyectan al tutor cuando evalúa, para que puntúe contra un criterio estable
 * y no "a ojo".
 */
export const SPEAKING_BAND_DESCRIPTORS_ES = `BANDAS DE IELTS SPEAKING (resumen de los descriptores oficiales)

Banda 9 — Fluidez total, sin esfuerzo. Vocabulario preciso e idiomático. Gramática
  totalmente correcta y variada. Pronunciación clara y natural en todo momento.
Banda 8 — Fluido, con dudas solo por contenido, no por idioma. Vocabulario amplio y
  flexible. Mayoría de frases sin errores. Se entiende sin esfuerzo.
Banda 7 — Habla con soltura y desarrolla ideas, con alguna repetición o autocorrección.
  Vocabulario suficiente para hablar de temas variados. Usa estructuras complejas con
  frecuencia. Algún error de pronunciación que no impide entenderlo.
Banda 6 — Habla de forma extendida pero pierde la coherencia por dudas y repeticiones.
  Vocabulario suficiente para hablar largo, aunque no siempre preciso. Mezcla frases
  simples y complejas con errores. Se le entiende, aunque a veces cuesta.
Banda 5 — Mantiene el turno pero con muchas pausas, muletillas y autocorrecciones.
  Vocabulario limitado a temas familiares. Frases simples con errores frecuentes. La
  pronunciación obliga al oyente a esforzarse.
Banda 4 — Pausas largas y frecuentes. No puede desarrollar un tema. Vocabulario básico.
  Errores gramaticales constantes. Cuesta entenderlo.
Banda 3 — Solo responde con frases memorizadas o palabras sueltas. Comunicación mínima.
Banda 2 — Palabras aisladas. No hay comunicación real.
Banda 1 — No dice nada evaluable.`;

/** Meta habitual por trámite migratorio, para proponerla en la entrevista. */
export const CANADA_TARGETS_ES: ReadonlyArray<{
  labelEs: string;
  clb: number;
  noteEs: string;
}> = [
  {
    labelEs: 'Mínimo para Express Entry (trabajadores calificados)',
    clb: 7,
    noteEs: 'Banda 6.0 en las 4 destrezas. Es el piso para poder aplicar.',
  },
  {
    labelEs: 'Puntaje competitivo en Express Entry',
    clb: 9,
    noteEs:
      'Listening 8.0, Reading 7.0, Writing 7.0, Speaking 7.0. Es donde se maximizan los puntos de idioma.',
  },
  {
    labelEs: 'Ciudadanía canadiense',
    clb: 4,
    noteEs: 'Solo se evalúan listening y speaking. Es un requisito mucho más bajo.',
  },
];

// =============================================================================
// UTILIDADES PARA EL PLAN
// =============================================================================

/** IELTS mide 4 destrezas; el schema de Robin tiene 6. Este es el puente. */
export function ieltsSkillToSkillType(skill: IeltsSkill): SkillType {
  return skill as SkillType;
}

/** Nombre legible del examen, para el copy de la app. */
export function examLabel(target: ExamTarget): string {
  switch (target) {
    case 'IELTS_GENERAL':
      return 'IELTS General Training';
    case 'IELTS_ACADEMIC':
      return 'IELTS Academic';
    case 'CELPIP_GENERAL':
      return 'CELPIP-General';
    case 'NONE':
      return 'sin examen';
  }
}

/**
 * Semanas de plan. Si hay fecha de examen, manda la fecha. Si no, se propone
 * el tiempo que suele costar subir del nivel actual al objetivo: contar ~12
 * semanas por medio nivel CEFR con 3-4 h/semana es lo que da la literatura.
 */
export const WEEKS_PER_HALF_LEVEL = 12;
const MIN_WEEKS = 4;
const MAX_WEEKS = 52;

export function planWeeks(params: {
  examDate?: Date | null;
  startLevel: CefrLevel;
  targetLevel: CefrLevel;
  today?: Date;
}): number {
  const { examDate, startLevel, targetLevel, today = new Date() } = params;

  if (examDate) {
    const ms = examDate.getTime() - today.getTime();
    const weeks = Math.ceil(ms / (7 * 24 * 60 * 60 * 1000));
    return Math.min(MAX_WEEKS, Math.max(MIN_WEEKS, weeks));
  }

  const order: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const gap = Math.max(0, order.indexOf(targetLevel) - order.indexOf(startLevel));
  return Math.min(MAX_WEEKS, Math.max(MIN_WEEKS, gap * 2 * WEEKS_PER_HALF_LEVEL));
}
