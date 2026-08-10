// =============================================================================
// La Expedición de Lucky — mundos, niveles y subniveles
//
// Es la capa que el usuario ve como mapa. El contenido de cada subnivel vive
// en una Lesson del catálogo (courses.ts), a la que se apunta por
// `unidad/leccion`. Un subnivel sin lección todavía existe en el mapa y se
// enseña como "en preparación": así el camino se ve entero desde el primer
// día y publicar contenido nuevo no obliga a mover el mapa.
//
// Los seis mundos y sus temas salen de la especificación v2 §3.2. El mapa se
// ve entero desde el primer día: quien cierra el paso es el motor de
// progresión, no el publicado.
// =============================================================================

import { CefrLevel, SublevelKind } from '@prisma/client';

export interface SublevelSeed {
  order: number;
  kind: SublevelKind;
  /** `unidad/leccion` del catálogo. Sin esto, el subnivel queda pendiente. */
  lesson?: string;
}

export interface LevelSeed {
  slug: string;
  order: number;
  title: string;
  topicEs: string;
  isBoss?: boolean;
  sublevels: SublevelSeed[];
}

export interface WorldSeed {
  slug: string;
  order: number;
  name: string;
  descriptionEs: string;
  cefr: CefrLevel;
  colorHex: string;
  emoji: string;
  levels: LevelSeed[];
}

const { VOCAB, GRAMMAR, LISTENING, SPEAKING, REVIEW } = SublevelKind;

/** Los cinco subniveles de un nivel normal, en el orden de la especificación. */
function subniveles(lecciones: Partial<Record<SublevelKind, string>>): SublevelSeed[] {
  return [VOCAB, GRAMMAR, LISTENING, SPEAKING, REVIEW].map((kind, i) => ({
    order: i + 1,
    kind,
    ...(lecciones[kind] ? { lesson: lecciones[kind] } : {}),
  }));
}

export const WORLDS: WorldSeed[] = [
  // ---------------------------------------------------------------------------
  {
    slug: 'la-cabana',
    order: 1,
    name: 'La Cabaña',
    descriptionEs: 'Donde empieza el viaje. Presentarte y hablar de tu día a día.',
    cefr: CefrLevel.A1,
    colorHex: '#6FB7E8',
    emoji: '🛖',
    levels: [
      {
        slug: 'saludos',
        order: 1,
        title: 'Saludos',
        topicEs: 'Hello, good morning y las primeras palabras',
        sublevels: subniveles({
          [VOCAB]: 'greetings/hello',
          [GRAMMAR]: 'saludos/gramatica',
          [LISTENING]: 'saludos/listening',
          [SPEAKING]: 'saludos/speaking',
          [REVIEW]: 'saludos/repaso',
        }),
      },
      {
        slug: 'to-be',
        order: 2,
        title: 'El verbo to be',
        topicEs: 'I am, you are, y de dónde eres',
        sublevels: subniveles({
          [VOCAB]: 'to-be/vocab',
          [GRAMMAR]: 'greetings/where-are-you-from',
          [LISTENING]: 'to-be/listening',
          [SPEAKING]: 'to-be/speaking',
          [REVIEW]: 'to-be/repaso',
        }),
      },
      {
        slug: 'conocer-a-lucky',
        order: 3,
        title: 'Conocer a Lucky',
        topicEs: 'Tu primera conversación de verdad',
        sublevels: subniveles({
          [VOCAB]: 'conocer-a-lucky/vocab',
          [GRAMMAR]: 'conocer-a-lucky/gramatica',
          [LISTENING]: 'conocer-a-lucky/listening',
          [SPEAKING]: 'greetings/meet-lucky',
          [REVIEW]: 'conocer-a-lucky/repaso',
        }),
      },
      {
        slug: 'presente-simple',
        order: 4,
        title: 'Presente simple',
        topicEs: 'Rutinas, y la -s de la tercera persona',
        sublevels: subniveles({
          [VOCAB]: 'presente-simple/vocab',
          [GRAMMAR]: 'presente-simple/gramatica',
          [LISTENING]: 'presente-simple/listening',
          [SPEAKING]: 'presente-simple/speaking',
          [REVIEW]: 'presente-simple/repaso',
        }),
      },
      {
        slug: 'do-does',
        order: 5,
        title: 'Preguntas con do y does',
        topicEs: 'Do you…? Does she…? y las respuestas cortas',
        sublevels: subniveles({
          [VOCAB]: 'do-does/vocab',
          [GRAMMAR]: 'do-does/gramatica',
          [LISTENING]: 'do-does/listening',
          [SPEAKING]: 'do-does/speaking',
          [REVIEW]: 'do-does/repaso',
        }),
      },
      {
        slug: 'jefe-cabana',
        order: 6,
        title: 'Salir de la cabaña',
        topicEs: 'Examen del mundo: todo lo de La Cabaña',
        isBoss: true,
        sublevels: [{ order: 1, kind: REVIEW, lesson: 'jefe-cabana/examen' }],
      },
    ],
  },

  // ---------------------------------------------------------------------------
  {
    slug: 'el-valle-nevado',
    order: 2,
    name: 'El Valle Nevado',
    descriptionEs: 'Contar lo que ya pasó y comparar las cosas.',
    cefr: CefrLevel.A2,
    colorHex: '#3E8FC7',
    emoji: '🏔',
    levels: [
      {
        slug: 'pasado-simple',
        order: 1,
        title: 'Pasado simple',
        topicEs: 'Lo que hiciste ayer, con -ed',
        sublevels: subniveles({}),
      },
      {
        slug: 'irregulares',
        order: 2,
        title: 'Verbos irregulares',
        topicEs: 'go/went, see/saw: los que hay que saberse',
        sublevels: subniveles({}),
      },
      {
        slug: 'comparativos',
        order: 3,
        title: 'Comparativos',
        topicEs: 'Bigger, more expensive, y el "than" que se olvida',
        sublevels: subniveles({}),
      },
      {
        slug: 'there-is-are',
        order: 4,
        title: 'There is / there are',
        topicEs: 'Decir qué hay, que en español es un solo verbo',
        sublevels: subniveles({}),
      },
      {
        slug: 'jefe-valle',
        order: 5,
        title: 'Cruzar el valle',
        topicEs: 'Examen del mundo: el pasado y las comparaciones',
        isBoss: true,
        sublevels: [{ order: 1, kind: REVIEW }],
      },
    ],
  },

  // ---------------------------------------------------------------------------
  {
    slug: 'el-bosque-de-pinos',
    order: 3,
    name: 'El Bosque de Pinos',
    descriptionEs: 'Lo que empezó antes y sigue hoy. Y lo que pasaría si.',
    cefr: CefrLevel.B1,
    colorHex: '#2E7D6B',
    emoji: '🌲',
    levels: [
      {
        slug: 'presente-perfecto',
        order: 1,
        title: 'Presente perfecto',
        topicEs: 'I have worked: lo que en español decimos en presente',
        sublevels: subniveles({ [GRAMMAR]: 'work-b1/past-experience' }),
      },
      {
        slug: 'for-since',
        order: 2,
        title: 'For y since',
        topicEs: 'For tres años, since 2022. Confundirlos delata el nivel',
        sublevels: subniveles({}),
      },
      {
        slug: 'condicional-1',
        order: 3,
        title: 'Primer condicional',
        topicEs: 'If it rains, I will stay: lo posible',
        sublevels: subniveles({}),
      },
      {
        slug: 'condicional-2',
        order: 4,
        title: 'Segundo condicional',
        topicEs: 'If I had time, I would go: lo hipotético',
        sublevels: subniveles({}),
      },
      {
        slug: 'entrevista',
        order: 5,
        title: 'La entrevista de trabajo',
        topicEs: 'Contar tu experiencia sin sonar a traducción',
        sublevels: subniveles({ [SPEAKING]: 'work-b1/job-interview' }),
      },
      {
        slug: 'ielts-b1',
        order: 6,
        title: 'IELTS: las 4 partes',
        topicEs: 'Qué te ponen en cada parte y dónde se cae la gente',
        sublevels: [
          { order: 1, kind: LISTENING, lesson: 'ielts-b1/ielts-listening-b1' },
          { order: 2, kind: VOCAB, lesson: 'ielts-b1/ielts-reading-b1' },
          { order: 3, kind: GRAMMAR, lesson: 'ielts-b1/ielts-writing-b1' },
          { order: 4, kind: SPEAKING, lesson: 'ielts-b1/ielts-speaking-b1' },
        ],
      },
      {
        slug: 'jefe-bosque',
        order: 7,
        title: 'Salir del bosque',
        topicEs: 'Examen del mundo: el perfecto y los condicionales',
        isBoss: true,
        sublevels: [{ order: 1, kind: REVIEW }],
      },
    ],
  },

  // ---------------------------------------------------------------------------
  {
    slug: 'el-lago-helado',
    order: 4,
    name: 'El Lago Helado',
    descriptionEs: 'Contar lo que dijo otro y lo que se hizo sin decir quién.',
    cefr: CefrLevel.B1,
    colorHex: '#5E7690',
    emoji: '🧊',
    levels: [
      {
        slug: 'pasiva',
        order: 1,
        title: 'La voz pasiva',
        topicEs: 'It was built in 1920: cuando el quién no importa',
        sublevels: subniveles({}),
      },
      {
        slug: 'reported-speech',
        order: 2,
        title: 'Estilo indirecto',
        topicEs: 'He said that… y el tiempo verbal que retrocede',
        sublevels: subniveles({}),
      },
      {
        slug: 'used-to',
        order: 3,
        title: 'Used to',
        topicEs: 'Lo que solías hacer y ya no',
        sublevels: subniveles({}),
      },
      {
        slug: 'tramites',
        order: 4,
        title: 'Trámites y vivienda',
        topicEs: 'El inglés del arriendo, el banco y la clínica',
        sublevels: subniveles({
          [VOCAB]: 'admin-b1/renting',
          [LISTENING]: 'admin-b1/doctor',
        }),
      },
      {
        slug: 'jefe-lago',
        order: 5,
        title: 'Cruzar el lago',
        topicEs: 'Examen del mundo: pasiva, indirecto y used to',
        isBoss: true,
        sublevels: [{ order: 1, kind: REVIEW }],
      },
    ],
  },

  // ---------------------------------------------------------------------------
  {
    slug: 'las-montanas-articas',
    order: 5,
    name: 'Las Montañas Árticas',
    descriptionEs: 'Los matices que separan hacerse entender de hablar bien.',
    cefr: CefrLevel.B2,
    colorHex: '#7C5CBF',
    emoji: '⛰',
    levels: [
      {
        slug: 'phrasal-verbs',
        order: 1,
        title: 'Phrasal verbs',
        topicEs: 'Give up, put off: el verbo cambia con la partícula',
        sublevels: subniveles({}),
      },
      {
        slug: 'condicional-3',
        order: 2,
        title: 'Tercer condicional',
        topicEs: 'If I had known: lamentar lo que ya no tiene arreglo',
        sublevels: subniveles({}),
      },
      {
        slug: 'reuniones',
        order: 3,
        title: 'Reuniones y desacuerdo',
        topicEs: 'Decir que no estás de acuerdo sin sonar agresivo',
        sublevels: subniveles({ [SPEAKING]: 'workplace-b2/meetings' }),
      },
      {
        slug: 'correos',
        order: 4,
        title: 'Correos profesionales',
        topicEs: 'El registro escrito, donde más se nota el calco',
        sublevels: subniveles({ [VOCAB]: 'workplace-b2/emails' }),
      },
      {
        slug: 'ielts-b2',
        order: 5,
        title: 'IELTS: de banda 6 a 7',
        topicEs: 'Lo que separa un 6 de un 7, que casi nunca es vocabulario',
        sublevels: [
          { order: 1, kind: LISTENING, lesson: 'ielts-b2/ielts-listening-b2' },
          { order: 2, kind: VOCAB, lesson: 'ielts-b2/ielts-reading-b2' },
          { order: 3, kind: GRAMMAR, lesson: 'ielts-b2/ielts-writing-b2' },
          { order: 4, kind: SPEAKING, lesson: 'ielts-b2/ielts-speaking-b2' },
        ],
      },
      {
        slug: 'jefe-montanas',
        order: 6,
        title: 'Coronar la cumbre',
        topicEs: 'Examen del mundo: matices y registro',
        isBoss: true,
        sublevels: [{ order: 1, kind: REVIEW }],
      },
    ],
  },

  // ---------------------------------------------------------------------------
  {
    slug: 'la-aurora-boreal',
    order: 6,
    name: 'La Aurora Boreal',
    descriptionEs: 'El final del viaje: sonar natural, no solo correcto.',
    cefr: CefrLevel.C1,
    colorHex: '#2E9E8F',
    emoji: '🌌',
    levels: [
      {
        slug: 'idioms',
        order: 1,
        title: 'Expresiones hechas',
        topicEs: 'Lo que no se puede traducir palabra por palabra',
        sublevels: subniveles({}),
      },
      {
        slug: 'registro-formal',
        order: 2,
        title: 'Registro formal',
        topicEs: 'Cuándo hablar así y cuándo no',
        sublevels: subniveles({}),
      },
      {
        slug: 'colocaciones',
        order: 3,
        title: 'Colocaciones',
        topicEs: 'Make a decision, no "take a decision"',
        sublevels: subniveles({}),
      },
      {
        slug: 'jefe-aurora',
        order: 4,
        title: 'Ver la aurora',
        topicEs: 'Examen final de la expedición',
        isBoss: true,
        sublevels: [{ order: 1, kind: REVIEW }],
      },
    ],
  },
];

/**
 * El mapa se publica entero.
 *
 * Quien cierra el paso es el motor de progresión, no el campo `isPublished`:
 * esconder mundos dejaría el viaje sin horizonte, y ver a dónde se llega es
 * justo lo que hace que alguien siga. Los subniveles sin lección sembrada se
 * enseñan como "en preparación" y no bloquean el avance.
 */
export const PUBLISHED_WORLDS = new Set(WORLDS.map((w) => w.slug));
