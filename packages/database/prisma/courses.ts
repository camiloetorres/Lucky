// =============================================================================
// Lucky — catálogo de cursos
//
// Vive fuera de seed.ts porque son cientos de líneas de contenido y allí no
// dejaban ver la mecánica del sembrado.
//
// Criterio para escribir ejercicios:
//
//  - El enunciado va en español, la respuesta en inglés. La app es para
//    hispanohablantes y leer la consigna no debería ser parte del reto.
//  - Cada distractor tiene que ser un error que un hispanohablante comete de
//    verdad: calcos, falsos amigos, sujeto omitido, preposiciones. Una opción
//    absurda no enseña nada y regala el punto.
//  - `explanationEs` es donde está el valor: el usuario falla, lee por qué, y
//    esa frase es la clase. Sin ella el ejercicio es un test, no una lección.
//  - LISTEN_TYPE se dice con la voz del navegador, así que el texto tiene que
//    sonar natural leído en voz alta. Nada de "(pausa)" ni notación rara.
//  - SPEAK compara palabra a palabra contra `targetText`: solo sirve para
//    frases modelo. La respuesta abierta de IELTS Parte 2 la trabaja el tutor
//    en la conversación, que sí la sabe evaluar.
// =============================================================================

import { CefrLevel, ExerciseType, LessonType, SkillType, type Prisma } from '@prisma/client';
import { CABANA } from './world-cabana';

export interface ExerciseSeed {
  type: ExerciseType;
  sortOrder: number;
  promptEs: string;
  hintEs?: string;
  content: Prisma.InputJsonValue;
  explanationEs?: string;
}

export interface LessonSeed {
  slug: string;
  title: string;
  descriptionEs?: string;
  skill: SkillType;
  type?: LessonType;
  estimatedMinutes: number;
  xpReward: number;
  sortOrder: number;
  exercises: ExerciseSeed[];
}

export interface UnitSeed {
  slug: string;
  title: string;
  descriptionEs: string;
  colorHex: string;
  sortOrder: number;
  lessons: LessonSeed[];
}

export interface CourseSeed {
  slug: string;
  title: string;
  descriptionEs: string;
  level: CefrLevel;
  units: UnitSeed[];
}

const { MULTIPLE_CHOICE, FILL_BLANK, MATCH_PAIRS, LISTEN_TYPE, SPEAK, TRANSLATE, ORDER_WORDS } =
  ExerciseType;

// =============================================================================
// A1 — Inglés desde cero
// =============================================================================

const A1: CourseSeed = {
  slug: 'english-a1',
  title: 'Inglés desde cero',
  descriptionEs: 'Tus primeras conversaciones en inglés, desde el saludo.',
  level: CefrLevel.A1,
  units: [
    {
      slug: 'greetings',
      title: 'Saludos y presentaciones',
      descriptionEs: 'Aprende a saludar, presentarte y decir de dónde eres.',
      colorHex: '#4ADE80',
      sortOrder: 1,
      lessons: [
        {
          slug: 'hello',
          title: 'Hello!',
          skill: SkillType.VOCABULARY,
          estimatedMinutes: 4,
          xpReward: 10,
          sortOrder: 1,
          exercises: [
            {
              type: MULTIPLE_CHOICE,
              sortOrder: 1,
              promptEs: '¿Cómo se dice "Buenos días"?',
              content: {
                options: [
                  { id: 'a', text: 'Good night' },
                  { id: 'b', text: 'Good morning' },
                  { id: 'c', text: 'Good afternoon' },
                ],
                correct: 'b',
              },
              explanationEs: 'Good morning se usa desde que amanece hasta el mediodía.',
            },
            {
              type: MATCH_PAIRS,
              sortOrder: 2,
              promptEs: 'Une cada palabra con su traducción.',
              content: {
                pairs: [
                  ['Hello', 'Hola'],
                  ['Goodbye', 'Adiós'],
                  ['Thank you', 'Gracias'],
                  ['Please', 'Por favor'],
                ],
              },
            },
            {
              type: SPEAK,
              sortOrder: 3,
              promptEs: 'Di en voz alta:',
              content: { targetText: 'Hello, nice to meet you.', minAccuracy: 0.7 },
              hintEs: 'La "h" de "hello" sí se pronuncia, a diferencia del español.',
            },
            {
              type: FILL_BLANK,
              sortOrder: 4,
              promptEs: 'Completa la frase.',
              content: { sentence: 'Hi! My name ___ Carlos.', answers: ['is'] },
              explanationEs: 'Con "my name" (tercera persona) usamos "is".',
            },
            {
              type: LISTEN_TYPE,
              sortOrder: 5,
              promptEs: 'Escucha y escribe lo que oyes.',
              content: { answer: 'Good morning' },
            },
          ],
        },
        {
          slug: 'where-are-you-from',
          title: 'Where are you from?',
          descriptionEs: 'El verbo to be y cómo decir de dónde eres.',
          skill: SkillType.GRAMMAR,
          estimatedMinutes: 5,
          xpReward: 10,
          sortOrder: 2,
          exercises: [
            {
              type: MULTIPLE_CHOICE,
              sortOrder: 1,
              promptEs: '¿Cómo preguntas de dónde es alguien?',
              content: {
                options: [
                  { id: 'a', text: 'From where are you?' },
                  { id: 'b', text: 'Where are you from?' },
                  { id: 'c', text: 'Where you are from?' },
                ],
                correct: 'b',
              },
              explanationEs:
                'En inglés la preposición se queda al final: "Where are you from?". Traducir "¿De dónde eres?" en orden da "From where are you?", que suena a libro antiguo.',
            },
            {
              type: FILL_BLANK,
              sortOrder: 2,
              promptEs: 'Completa con el verbo to be.',
              content: { sentence: 'I ___ from Colombia.', answers: ['am', "'m"] },
              explanationEs: 'Con "I" siempre va "am". Nunca "I is" ni "I are".',
            },
            {
              type: TRANSLATE,
              sortOrder: 3,
              promptEs: 'Traduce: "Tengo 25 años."',
              content: { answers: ['I am 25 years old', "I'm 25 years old", 'I am 25'] },
              hintEs: 'En inglés la edad se "es", no se "tiene".',
              explanationEs:
                '"I have 25 years" es el error número uno del hispanohablante. La edad va con to be: I AM 25 years old.',
            },
            {
              type: ORDER_WORDS,
              sortOrder: 4,
              promptEs: 'Ordena la frase.',
              content: { sentence: 'She is not from Canada' },
              explanationEs:
                'La negación va después del verbo to be: she IS NOT. En español el "no" va antes, y por eso sale "she not is".',
            },
            {
              type: LISTEN_TYPE,
              sortOrder: 5,
              promptEs: 'Escucha y escribe lo que oyes.',
              content: { answer: 'Where are you from' },
            },
            {
              type: SPEAK,
              sortOrder: 6,
              promptEs: 'Preséntate en voz alta:',
              content: {
                targetText: "I'm from Colombia and I live in Toronto.",
                minAccuracy: 0.65,
              },
              hintEs: 'Colombia en inglés se dice /kuh-LUHM-bee-uh/, con "u", no "o".',
            },
          ],
        },
        {
          slug: 'meet-lucky',
          title: 'Conoce a Lucky',
          descriptionEs: 'Tu primera conversación de verdad, con el tutor.',
          skill: SkillType.SPEAKING,
          type: LessonType.CONVERSATION,
          estimatedMinutes: 5,
          xpReward: 25,
          sortOrder: 3,
          exercises: [],
        },
      ],
    },
  ],
};

// =============================================================================
// B1 — el nivel con el que se llega a Canadá y no alcanza
//
// A este nivel el usuario ya se defiende, pero se le nota el calco del
// español y se queda corto en el examen. Las unidades atacan las tres
// situaciones donde eso le cuesta dinero: la entrevista de trabajo, los
// trámites y el examen.
// =============================================================================

const B1: CourseSeed = {
  slug: 'english-b1',
  title: 'Inglés para vivir en Canadá',
  descriptionEs:
    'Trabajo, trámites y el IELTS General Training, que es el que pide inmigración.',
  level: CefrLevel.B1,
  units: [
    {
      slug: 'work-b1',
      title: 'Trabajo y entrevistas',
      descriptionEs: 'Contar tu experiencia sin sonar a traducción literal.',
      colorHex: '#38BDF8',
      sortOrder: 1,
      lessons: [
        {
          slug: 'past-experience',
          title: 'Contar tu experiencia',
          descriptionEs: 'Past simple y present perfect, que en español son el mismo tiempo.',
          skill: SkillType.GRAMMAR,
          estimatedMinutes: 6,
          xpReward: 15,
          sortOrder: 1,
          exercises: [
            {
              type: MULTIPLE_CHOICE,
              sortOrder: 1,
              promptEs: 'En una entrevista, ¿cuál es correcta?',
              content: {
                options: [
                  { id: 'a', text: 'I work here since 2019.' },
                  { id: 'b', text: 'I have worked here since 2019.' },
                  { id: 'c', text: 'I worked here since 2019.' },
                ],
                correct: 'b',
              },
              explanationEs:
                'Algo que empezó en el pasado y sigue hoy va en present perfect: "I HAVE WORKED here since 2019". En español decimos "trabajo aquí desde 2019" en presente, y de ahí sale el error.',
            },
            {
              type: FILL_BLANK,
              sortOrder: 2,
              promptEs: 'Completa: la empresa cerró el año pasado.',
              content: { sentence: 'The company ___ last year.', answers: ['closed'] },
              explanationEs:
                'Con un momento terminado y concreto ("last year") va past simple, no present perfect.',
            },
            {
              type: MULTIPLE_CHOICE,
              sortOrder: 3,
              promptEs: '¿Cómo dices "Llevo tres años en este puesto"?',
              content: {
                options: [
                  { id: 'a', text: 'I have three years in this role.' },
                  { id: 'b', text: "I've been in this role for three years." },
                  { id: 'c', text: 'I am in this role since three years.' },
                ],
                correct: 'b',
              },
              explanationEs:
                'Dos trampas a la vez: "llevar" no es "have", y con una duración va FOR (for three years), no SINCE. Since es para el punto de partida: since 2022.',
            },
            {
              type: TRANSLATE,
              sortOrder: 4,
              promptEs: 'Traduce: "Asistí a la reunión."',
              content: { answers: ['I attended the meeting', 'I went to the meeting'] },
              hintEs: 'Cuidado con el falso amigo.',
              explanationEs:
                '"Assist" no es asistir, es ayudar. "I assisted the meeting" significa que ayudaste a la reunión. Asistir es ATTEND.',
            },
            {
              type: ORDER_WORDS,
              sortOrder: 5,
              promptEs: 'Ordena la respuesta de entrevista.',
              content: { sentence: 'I have managed a team of eight people' },
            },
            {
              type: SPEAK,
              sortOrder: 6,
              promptEs: 'Dilo en voz alta, como en una entrevista:',
              content: {
                targetText: "I've been working in logistics for five years.",
                minAccuracy: 0.6,
              },
            },
          ],
        },
        {
          slug: 'job-interview',
          title: 'La entrevista de trabajo',
          descriptionEs: 'Las preguntas que siempre caen y cómo no quedarse en blanco.',
          skill: SkillType.SPEAKING,
          estimatedMinutes: 6,
          xpReward: 15,
          sortOrder: 2,
          exercises: [
            {
              type: MATCH_PAIRS,
              sortOrder: 1,
              promptEs: 'Une la pregunta con lo que de verdad te están preguntando.',
              content: {
                pairs: [
                  ['Tell me about yourself', 'Tu resumen profesional en 90 segundos'],
                  ['Why are you leaving?', 'Que no hables mal de tu jefe anterior'],
                  ['What are your weaknesses?', 'Algo real y qué haces para mejorarlo'],
                  ['Do you have any questions?', 'Que demuestres que investigaste la empresa'],
                ],
              },
            },
            {
              type: MULTIPLE_CHOICE,
              sortOrder: 2,
              promptEs: '¿Cuál suena profesional en Canadá?',
              content: {
                options: [
                  { id: 'a', text: 'I want this job because I need money.' },
                  { id: 'b', text: "I'm interested in this role because of your work in clean energy." },
                  { id: 'c', text: 'I am very responsible and very hard worker.' },
                ],
                correct: 'b',
              },
              explanationEs:
                'La respuesta buena habla de la empresa, no de ti. Y ojo: "a hard worker" necesita el artículo — "I am a hard worker".',
            },
            {
              type: FILL_BLANK,
              sortOrder: 3,
              promptEs: 'Completa la frase de cortesía.',
              content: {
                sentence: 'Thank you ___ taking the time to meet me.',
                answers: ['for'],
              },
              explanationEs: 'Thank you FOR + verbo en -ing. Nunca "thank you to take".',
            },
            {
              type: TRANSLATE,
              sortOrder: 4,
              promptEs: 'Traduce: "Me encargo de los informes mensuales."',
              content: {
                answers: [
                  "I'm in charge of the monthly reports",
                  'I am in charge of the monthly reports',
                  "I'm responsible for the monthly reports",
                  'I am responsible for the monthly reports',
                ],
              },
              explanationEs:
                'In charge OF, responsible FOR. Cambiar la preposición es el error más frecuente y el que más delata el nivel.',
            },
            {
              type: SPEAK,
              sortOrder: 5,
              promptEs: 'Responde a "Tell me about yourself":',
              content: {
                targetText:
                  "I'm a logistics coordinator with five years of experience in international shipping.",
                minAccuracy: 0.55,
              },
              hintEs: 'Empieza siempre por el puesto y los años. Nunca por dónde naciste.',
            },
          ],
        },
      ],
    },
    {
      slug: 'admin-b1',
      title: 'Trámites, casa y salud',
      descriptionEs: 'El inglés del banco, el arriendo y la clínica.',
      colorHex: '#A78BFA',
      sortOrder: 2,
      lessons: [
        {
          slug: 'renting',
          title: 'Alquilar un apartamento',
          descriptionEs: 'Vocabulario del arriendo y cómo pedir sin sonar brusco.',
          skill: SkillType.VOCABULARY,
          estimatedMinutes: 6,
          xpReward: 15,
          sortOrder: 1,
          exercises: [
            {
              type: MATCH_PAIRS,
              sortOrder: 1,
              promptEs: 'Une cada término del arriendo con su significado.',
              content: {
                pairs: [
                  ['Lease', 'El contrato de arriendo'],
                  ['Deposit', 'El dinero que dejas en garantía'],
                  ['Utilities', 'Luz, agua y calefacción'],
                  ['Landlord', 'El dueño del apartamento'],
                  ['Tenant', 'El inquilino'],
                ],
              },
            },
            {
              type: MULTIPLE_CHOICE,
              sortOrder: 2,
              promptEs: '¿Cuál es la forma educada de pedir algo al arrendador?',
              content: {
                options: [
                  { id: 'a', text: 'I want you to fix the heater.' },
                  { id: 'b', text: 'Could you please have the heater looked at?' },
                  { id: 'c', text: 'Fix the heater, please.' },
                ],
                correct: 'b',
              },
              explanationEs:
                'En inglés canadiense la cortesía va en la estructura, no en el "please". "I want you to..." se lee como una orden aunque añadas please.',
            },
            {
              type: FILL_BLANK,
              sortOrder: 3,
              promptEs: 'Completa: ¿está incluida la calefacción?',
              content: { sentence: 'Is heating ___ in the rent?', answers: ['included'] },
            },
            {
              type: LISTEN_TYPE,
              sortOrder: 4,
              promptEs: 'Escucha el precio y escríbelo tal cual.',
              content: { answer: 'The rent is fifteen hundred a month' },
              hintEs: 'En Canadá los precios se dicen así: 1500 = fifteen hundred.',
              explanationEs:
                'Fifteen hundred, no "one thousand five hundred". Y no confundas fifteen (15) con fifty (50): el acento cae distinto — FIF-teen, FIF-ty.',
            },
            {
              type: TRANSLATE,
              sortOrder: 5,
              promptEs: 'Traduce: "¿Puedo ver el apartamento el sábado?"',
              content: {
                answers: [
                  'Can I see the apartment on Saturday',
                  'Could I see the apartment on Saturday',
                  'May I see the apartment on Saturday',
                ],
              },
              explanationEs: 'Los días de la semana llevan ON: on Saturday. Nunca "in Saturday".',
            },
          ],
        },
        {
          slug: 'doctor',
          title: 'En la clínica',
          descriptionEs: 'Explicar un síntoma sin que te entiendan mal.',
          skill: SkillType.VOCABULARY,
          estimatedMinutes: 5,
          xpReward: 15,
          sortOrder: 2,
          exercises: [
            {
              type: MULTIPLE_CHOICE,
              sortOrder: 1,
              promptEs: '¿Cómo dices "Me duele la cabeza"?',
              content: {
                options: [
                  { id: 'a', text: 'My head hurts me.' },
                  { id: 'b', text: 'I have a headache.' },
                  { id: 'c', text: 'It hurts me the head.' },
                ],
                correct: 'b',
              },
              explanationEs:
                'El inglés no usa el "me" del español. O "I have a headache" o "My head hurts", pero nunca "hurts me".',
            },
            {
              type: MATCH_PAIRS,
              sortOrder: 2,
              promptEs: 'Une el síntoma con su nombre en inglés.',
              content: {
                pairs: [
                  ['Fiebre', 'A fever'],
                  ['Tos', 'A cough'],
                  ['Mareo', 'Dizziness'],
                  ['Sarpullido', 'A rash'],
                ],
              },
            },
            {
              type: FILL_BLANK,
              sortOrder: 3,
              promptEs: 'Completa: llevo tres días así.',
              content: {
                sentence: "I've had it ___ three days.",
                answers: ['for'],
              },
              explanationEs: 'FOR + duración. SINCE + momento de inicio: since Monday.',
            },
            {
              type: TRANSLATE,
              sortOrder: 4,
              promptEs: 'Traduce: "Soy alérgico a la penicilina."',
              content: {
                answers: ["I'm allergic to penicillin", 'I am allergic to penicillin'],
              },
              explanationEs:
                'Allergic TO. Es una frase que conviene saber decir de memoria: en urgencias no da tiempo a construirla.',
            },
            {
              type: SPEAK,
              sortOrder: 5,
              promptEs: 'Dilo en voz alta:',
              content: {
                targetText: "I've had a sore throat and a fever since Monday.",
                minAccuracy: 0.6,
              },
            },
          ],
        },
      ],
    },
    IELTS_UNIT_B1(),
  ],
};

// =============================================================================
// B2 — de "me defiendo" a la banda que dan puntos
//
// En B2 el usuario ya se hace entender. Lo que le falta no es vocabulario:
// es precisión, registro y estructura. Por eso estas unidades corrigen cosas
// que a B1 le parecen detalles.
// =============================================================================

const B2: CourseSeed = {
  slug: 'english-b2',
  title: 'Inglés profesional y de examen',
  descriptionEs:
    'Precisión, registro y la técnica que separa una banda 6 de una banda 7.',
  level: CefrLevel.B2,
  units: [
    {
      slug: 'workplace-b2',
      title: 'Inglés profesional',
      descriptionEs: 'Reuniones, correos y desacuerdos sin sonar agresivo.',
      colorHex: '#F472B6',
      sortOrder: 1,
      lessons: [
        {
          slug: 'meetings',
          title: 'Opinar en una reunión',
          descriptionEs: 'Estar en desacuerdo en inglés canadiense sin quemar puentes.',
          skill: SkillType.SPEAKING,
          estimatedMinutes: 7,
          xpReward: 20,
          sortOrder: 1,
          exercises: [
            {
              type: MULTIPLE_CHOICE,
              sortOrder: 1,
              promptEs: 'Quieres decir que no estás de acuerdo. ¿Cuál usarías?',
              content: {
                options: [
                  { id: 'a', text: 'I disagree.' },
                  { id: 'b', text: "I see your point, but I'd approach it differently." },
                  { id: 'c', text: "That's not correct." },
                ],
                correct: 'b',
              },
              explanationEs:
                'Las tres son gramaticalmente correctas. En una oficina canadiense la primera y la tercera suenan cortantes: el desacuerdo se envuelve. Esto no es rodeo, es registro, y en IELTS Speaking sube la nota.',
            },
            {
              type: MATCH_PAIRS,
              sortOrder: 2,
              promptEs: 'Une la frase con lo que significa de verdad en una oficina canadiense.',
              content: {
                pairs: [
                  ["That's an interesting idea", 'No me convence'],
                  ['I might be missing something', 'Creo que te equivocas'],
                  ["Let's circle back on this", 'Ahora no, lo dejamos'],
                  ['Just to clarify', 'Voy a corregir algo que dijiste'],
                ],
              },
              explanationEs:
                'El inglés de oficina dice las cosas de lado. Entender esta capa evita malentendidos que parecen de idioma pero son culturales.',
            },
            {
              type: FILL_BLANK,
              sortOrder: 3,
              promptEs: 'Completa la sugerencia.',
              content: {
                sentence: 'What if we ___ the deadline by a week?',
                answers: ['moved', 'pushed', 'extended'],
              },
              explanationEs:
                '"What if" + pasado propone algo hipotético y suena menos impositivo que "we must move it".',
            },
            {
              type: ORDER_WORDS,
              sortOrder: 4,
              promptEs: 'Ordena la frase para pedir tiempo.',
              content: { sentence: 'I would like to give it some more thought' },
            },
            {
              type: SPEAK,
              sortOrder: 5,
              promptEs: 'Dilo en voz alta con tono neutro:',
              content: {
                targetText: "I see where you're coming from, but I have a couple of concerns.",
                minAccuracy: 0.55,
              },
            },
          ],
        },
        {
          slug: 'emails',
          title: 'Correos que se leen bien',
          descriptionEs: 'El registro escrito, que es donde más se nota el calco.',
          skill: SkillType.WRITING,
          estimatedMinutes: 6,
          xpReward: 20,
          sortOrder: 2,
          exercises: [
            {
              type: MULTIPLE_CHOICE,
              sortOrder: 1,
              promptEs: 'Escribes a alguien que no conoces. ¿Qué saludo usas?',
              content: {
                options: [
                  { id: 'a', text: 'Dear Sir/Madam,' },
                  { id: 'b', text: 'Hello Ms. Chen,' },
                  { id: 'c', text: 'Hi!' },
                ],
                correct: 'b',
              },
              explanationEs:
                'Si sabes el nombre, úsalo: "Dear Sir/Madam" solo cuando no lo sabes. En IELTS Writing Task 1 esto decide el registro de toda la carta, y equivocarse baja la banda.',
            },
            {
              type: MULTIPLE_CHOICE,
              sortOrder: 2,
              promptEs: '¿Cuál es la versión profesional?',
              content: {
                options: [
                  { id: 'a', text: 'I am writing you for asking about the position.' },
                  { id: 'b', text: 'I am writing to ask about the position.' },
                  { id: 'c', text: 'I write you to ask for the position.' },
                ],
                correct: 'b',
              },
              explanationEs:
                'Propósito = TO + infinitivo. "For asking" es calco de "para preguntar" y es de los errores que más se repiten en las cartas del examen.',
            },
            {
              type: TRANSLATE,
              sortOrder: 3,
              promptEs: 'Traduce: "Adjunto mi hoja de vida."',
              content: {
                answers: [
                  'Please find my resume attached',
                  'I have attached my resume',
                  "I've attached my resume",
                  'Please find attached my resume',
                ],
              },
              explanationEs:
                'En Canadá se dice resume (o résumé), no CV, salvo en el mundo académico.',
            },
            {
              type: ORDER_WORDS,
              sortOrder: 4,
              promptEs: 'Ordena el cierre del correo.',
              content: { sentence: 'I look forward to hearing from you' },
              explanationEs:
                'Look forward TO + verbo en -ing. "I look forward to hear" es incorrecto, y es un error tan común que casi suena bien.',
            },
            {
              type: FILL_BLANK,
              sortOrder: 5,
              promptEs: 'Completa la disculpa formal.',
              content: {
                sentence: 'I apologize ___ the delay in my response.',
                answers: ['for'],
              },
            },
          ],
        },
      ],
    },
    IELTS_UNIT_B2(),
  ],
};

// =============================================================================
// Las 4 partes del IELTS General Training
//
// Una unidad por nivel, con una lección por parte. El examen es el mismo en
// B1 y en B2: lo que cambia es la banda que se persigue. La unidad de B1
// enseña el formato y las trampas; la de B2 trabaja lo que separa un 6 de un
// 7, que casi nunca es vocabulario.
//
// Writing es la parte que ninguna app puede corregir sola: no hay un tipo de
// ejercicio que evalúe un ensayo. Así que aquí se entrena lo que sí es
// objetivo — registro, estructura, conectores y calcos — y el ensayo entero
// se escribe con el tutor, que sí lo sabe puntuar.
// =============================================================================

function IELTS_UNIT_B1(): UnitSeed {
  return {
    slug: 'ielts-b1',
    title: 'IELTS General Training: las 4 partes',
    descriptionEs:
      'Qué te van a poner en cada parte y dónde se cae la gente. Banda 6 en las cuatro = CLB 7, el mínimo que suele pedir Express Entry.',
    colorHex: '#FB923C',
    sortOrder: 3,
    lessons: [
      {
        slug: 'ielts-listening-b1',
        title: 'Parte 1 · Listening',
        descriptionEs: '40 preguntas, 30 minutos, y el audio suena UNA sola vez.',
        skill: SkillType.LISTENING,
        estimatedMinutes: 8,
        xpReward: 20,
        sortOrder: 1,
        exercises: [
          {
            type: LISTEN_TYPE,
            sortOrder: 1,
            promptEs: 'Sección 1: escribe el número que oyes.',
            content: { answer: 'thirty' },
            hintEs: 'Escribe la palabra, no la cifra.',
            explanationEs:
              'Thirteen y thirty se distinguen por el acento: thir-TEEN lleva la fuerza al final, THIR-ty al principio. Esta pareja aparece en casi todos los exámenes.',
          },
          {
            type: LISTEN_TYPE,
            sortOrder: 2,
            promptEs: 'Completa el formulario: escribe el apellido deletreado.',
            content: { answer: 'Marsden' },
            hintEs: 'M-A-R-S-D-E-N',
            explanationEs:
              'En la Sección 1 siempre deletrean un nombre o una dirección. Practica el alfabeto en voz alta: la G y la J, y la E y la I, son las que más se confunden.',
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 3,
            promptEs:
              'Oyes: "The meeting is on Tuesday... sorry, no, it\'s been moved to Thursday." ¿Qué respondes?',
            content: {
              options: [
                { id: 'a', text: 'Tuesday' },
                { id: 'b', text: 'Thursday' },
                { id: 'c', text: 'Both days' },
              ],
              correct: 'b',
            },
            explanationEs:
              'Es el distractor clásico: el hablante se corrige a sí mismo y la respuesta buena es la segunda. Escucha siempre hasta el final de la frase antes de escribir.',
          },
          {
            type: LISTEN_TYPE,
            sortOrder: 4,
            promptEs: 'Escribe la dirección que oyes.',
            content: { answer: '14 Grove Street' },
            explanationEs:
              'Las direcciones se escriben con cifra y el nombre en mayúscula inicial. Si el enunciado dice "NO MORE THAN THREE WORDS AND/OR A NUMBER", pasarse de palabras anula la respuesta aunque el contenido sea correcto.',
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 5,
            promptEs: '¿Cuánto tiempo tienes para pasar las respuestas a la hoja?',
            content: {
              options: [
                { id: 'a', text: 'No hay tiempo extra: se escribe directamente en la hoja' },
                { id: 'b', text: '10 minutos al final' },
                { id: 'c', text: '2 minutos entre sección y sección' },
              ],
              correct: 'b',
            },
            explanationEs:
              'En el IELTS en papel hay 10 minutos al final para pasar las respuestas. En el IELTS por computador no los hay, porque escribes directamente. Saber cuál vas a presentar cambia cómo tomas notas.',
          },
          {
            type: LISTEN_TYPE,
            sortOrder: 6,
            promptEs: 'Sección 2: escribe el precio.',
            content: { answer: 'fifty dollars' },
            explanationEs: 'Fifty (50) o fifteen (15). Otra vez la misma trampa, ahora con dinero.',
          },
        ],
      },
      {
        slug: 'ielts-reading-b1',
        title: 'Parte 2 · Reading',
        descriptionEs: '3 secciones, 40 preguntas, 60 minutos. No da tiempo a leerlo todo.',
        skill: SkillType.READING,
        estimatedMinutes: 8,
        xpReward: 20,
        sortOrder: 2,
        exercises: [
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 1,
            promptEs:
              'Texto: "The library opens at 9 a.m. on weekdays." Pregunta: "The library opens at 9 a.m. on Sundays."',
            content: {
              options: [
                { id: 'a', text: 'True' },
                { id: 'b', text: 'False' },
                { id: 'c', text: 'Not Given' },
              ],
              correct: 'c',
            },
            explanationEs:
              'El texto habla de weekdays (lunes a viernes) y no dice nada del domingo. NOT GIVEN, no FALSE. False solo si el texto afirma lo contrario. Esta distinción es la que más puntos cuesta en Reading.',
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 2,
            promptEs:
              'Texto: "Membership is free for students." Pregunta: "Students must pay a fee."',
            content: {
              options: [
                { id: 'a', text: 'True' },
                { id: 'b', text: 'False' },
                { id: 'c', text: 'Not Given' },
              ],
              correct: 'b',
            },
            explanationEs:
              'Aquí sí: el texto dice gratis y la pregunta dice que pagan. Se contradicen, luego FALSE.',
          },
          {
            type: MATCH_PAIRS,
            sortOrder: 3,
            promptEs:
              'El examen parafrasea: une la palabra del texto con la que aparece en la pregunta.',
            content: {
              pairs: [
                ['Purchase', 'Buy'],
                ['Commence', 'Start'],
                ['Assist', 'Help'],
                ['Obtain', 'Get'],
                ['Require', 'Need'],
              ],
            },
            explanationEs:
              'Las respuestas casi nunca repiten la palabra del texto. Buscar la palabra exacta es la forma más rápida de perder tiempo y fallar.',
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 4,
            promptEs:
              'Necesitas encontrar un número de teléfono en un folleto de 400 palabras. ¿Qué haces?',
            content: {
              options: [
                { id: 'a', text: 'Leer el texto completo con calma' },
                { id: 'b', text: 'Scanning: barrer la página buscando solo cifras' },
                { id: 'c', text: 'Leer la primera frase de cada párrafo' },
              ],
              correct: 'b',
            },
            explanationEs:
              'Scanning para datos concretos (cifras, nombres, fechas). Skimming — la opción c — es para captar de qué va cada párrafo. Son dos técnicas distintas y el examen exige las dos.',
          },
          {
            type: TRANSLATE,
            sortOrder: 5,
            promptEs: 'El texto dice "eventually". ¿Qué significa?',
            content: { answers: ['finalmente', 'al final', 'con el tiempo'] },
            explanationEs:
              '"Eventually" NO es eventualmente. Significa finalmente, al final. Eventualmente en inglés es "occasionally". Un falso amigo así puede invertir el sentido de una respuesta entera.',
          },
          {
            type: TRANSLATE,
            sortOrder: 6,
            promptEs: 'El texto dice "sensible". ¿Qué significa?',
            content: { answers: ['sensato', 'razonable', 'prudente'] },
            explanationEs:
              '"Sensible" es sensato. Sensible en español es "sensitive". Otro falso amigo que aparece mucho en textos de trabajo.',
          },
        ],
      },
      {
        slug: 'ielts-writing-b1',
        title: 'Parte 3 · Writing',
        descriptionEs: 'Task 1: una carta. Task 2: un ensayo, que vale el doble.',
        skill: SkillType.WRITING,
        estimatedMinutes: 8,
        xpReward: 20,
        sortOrder: 3,
        exercises: [
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 1,
            promptEs: 'Task 1: escribes a un amigo. ¿Cómo cierras la carta?',
            content: {
              options: [
                { id: 'a', text: 'Yours faithfully,' },
                { id: 'b', text: 'Best wishes,' },
                { id: 'c', text: 'Yours sincerely,' },
              ],
              correct: 'b',
            },
            explanationEs:
              'Tres registros: "Yours faithfully" para Dear Sir/Madam, "Yours sincerely" para Dear Mr. Smith, y "Best wishes" para un amigo. Mezclarlos baja la banda aunque la carta esté perfecta.',
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 2,
            promptEs: '¿Cuál es el mínimo de palabras de Task 2?',
            content: {
              options: [
                { id: 'a', text: '150 palabras' },
                { id: 'b', text: '250 palabras' },
                { id: 'c', text: 'No hay mínimo' },
              ],
              correct: 'b',
            },
            explanationEs:
              'Task 1: 150 palabras en 20 minutos. Task 2: 250 en 40 minutos. Quedarse corto es penalización automática, así que conviene entrenar cuánto ocupan 250 palabras de tu letra.',
          },
          {
            type: ORDER_WORDS,
            sortOrder: 3,
            promptEs: 'Ordena una frase de introducción de ensayo.',
            content: { sentence: 'This essay will discuss both views and give my opinion' },
            explanationEs:
              'Task 2 pide siempre que la introducción diga qué vas a hacer. Es una frase que puedes llevar preparada.',
          },
          {
            type: MATCH_PAIRS,
            sortOrder: 4,
            promptEs: 'Une el conector con su función.',
            content: {
              pairs: [
                ['However', 'Contraste'],
                ['Furthermore', 'Añadir un argumento'],
                ['As a result', 'Consecuencia'],
                ['For instance', 'Ejemplo'],
              ],
            },
            explanationEs:
              'La banda de Coherence and Cohesion mide precisamente esto. Pero no los amontones: un conector en cada frase se penaliza igual que ninguno.',
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 5,
            promptEs: '¿Cuál es el problema de esta frase de examen?',
            content: {
              options: [
                {
                  id: 'a',
                  text: 'In my opinion, I think that the government should to invest more in public transport.',
                },
                { id: 'b', text: 'In my view, the government should invest more in public transport.' },
                { id: 'c', text: 'The government should invest more in public transport.' },
              ],
              correct: 'a',
            },
            explanationEs:
              'La a tiene dos fallos: "in my opinion I think" repite la misma idea dos veces, y "should to" sobra el "to" — después de un modal va el infinitivo sin to. Las otras dos son correctas.',
          },
          {
            type: TRANSLATE,
            sortOrder: 6,
            promptEs: 'Traduce sin calcar: "Hoy en día mucha gente trabaja desde casa."',
            content: {
              answers: [
                'Nowadays many people work from home',
                'These days many people work from home',
                'Nowadays, many people work from home',
              ],
            },
            explanationEs:
              '"Actually" no es actualmente: es "en realidad". Actualmente es nowadays o currently. Este falso amigo aparece en muchísimos ensayos y hace que la frase diga otra cosa.',
          },
        ],
      },
      {
        slug: 'ielts-speaking-b1',
        title: 'Parte 4 · Speaking',
        descriptionEs: '11 a 14 minutos, cara a cara, en tres partes.',
        skill: SkillType.SPEAKING,
        estimatedMinutes: 8,
        xpReward: 25,
        sortOrder: 4,
        exercises: [
          {
            type: MATCH_PAIRS,
            sortOrder: 1,
            promptEs: 'Une cada parte del Speaking con lo que te piden.',
            content: {
              pairs: [
                ['Part 1', 'Preguntas sobre ti: casa, trabajo, aficiones'],
                ['Part 2', 'Hablar solo 2 minutos sobre una tarjeta'],
                ['Part 3', 'Discusión abstracta sobre el tema de la Part 2'],
              ],
            },
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 2,
            promptEs: 'Part 1: "Do you like your job?" ¿Cuál puntúa mejor?',
            content: {
              options: [
                { id: 'a', text: 'Yes.' },
                { id: 'b', text: 'Yes, I do.' },
                {
                  id: 'c',
                  text: "Yes, I really enjoy it — especially the problem-solving side, because no two days are the same.",
                },
              ],
              correct: 'c',
            },
            explanationEs:
              'En Part 1 se puntúa la fluidez. Responder y parar deja al examinador sin material para evaluarte. La regla práctica: responde, da una razón y añade un ejemplo.',
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 3,
            promptEs: 'Part 2: te quedas en blanco a los 40 segundos. ¿Qué haces?',
            content: {
              options: [
                { id: 'a', text: 'Callarte y esperar a que el examinador te rescate' },
                { id: 'b', text: 'Decir "I have finished"' },
                {
                  id: 'c',
                  text: 'Tirar de los puntos de la tarjeta que no has usado y seguir hablando',
                },
              ],
              correct: 'c',
            },
            explanationEs:
              'La tarjeta trae cuatro puntos precisamente para que no te quedes sin qué decir. Úsalos en orden. El silencio es lo único que baja la banda de forma inmediata.',
          },
          {
            type: SPEAK,
            sortOrder: 4,
            promptEs: 'Gana tiempo mientras piensas. Dilo en voz alta:',
            content: {
              targetText: "That's an interesting question. I'd say it depends on the situation.",
              minAccuracy: 0.55,
            },
            explanationEs:
              'Estas frases se llaman "fillers" y son legítimas: dan dos segundos para pensar y suenan naturales. Lo que penaliza es el "ehhh" largo.',
          },
          {
            type: SPEAK,
            sortOrder: 5,
            promptEs: 'Part 2, respuesta modelo. Dila en voz alta:',
            content: {
              targetText:
                "I'd like to talk about a place I visited last year. It's a small town on the coast, about two hours from the city.",
              minAccuracy: 0.5,
            },
            hintEs: 'Empieza siempre situando: qué, dónde, cuándo.',
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 6,
            promptEs: '¿Qué NO se evalúa en el Speaking?',
            content: {
              options: [
                { id: 'a', text: 'Que tu opinión sea la correcta' },
                { id: 'b', text: 'La pronunciación' },
                { id: 'c', text: 'La variedad de vocabulario' },
              ],
              correct: 'a',
            },
            explanationEs:
              'Se evalúan cuatro cosas: fluidez, vocabulario, gramática y pronunciación. Tu opinión da igual: puedes inventarte la respuesta entera si eso te deja hablar mejor.',
          },
        ],
      },
    ],
  };
}

function IELTS_UNIT_B2(): UnitSeed {
  return {
    slug: 'ielts-b2',
    title: 'IELTS: de banda 6 a banda 7',
    descriptionEs:
      'Lo que separa un 6 de un 7 casi nunca es vocabulario. Es precisión, paráfrasis y no perder puntos tontos.',
    colorHex: '#FBBF24',
    sortOrder: 2,
    lessons: [
      {
        slug: 'ielts-listening-b2',
        title: 'Listening · los puntos que se escapan',
        descriptionEs: 'Acentos, paráfrasis y respuestas que se pierden por la forma, no por el fondo.',
        skill: SkillType.LISTENING,
        estimatedMinutes: 8,
        xpReward: 25,
        sortOrder: 1,
        exercises: [
          {
            type: LISTEN_TYPE,
            sortOrder: 1,
            promptEs: 'Escribe exactamente lo que oyes.',
            content: { answer: 'a return ticket' },
            explanationEs:
              'Si el enunciado pide NO MORE THAN TWO WORDS, "a return ticket" son tres y se anula. El artículo cuenta como palabra. Se pierden más puntos por esto que por no entender el audio.',
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 2,
            promptEs:
              'La pregunta dice "accommodation". El audio dice "a place to stay". ¿Qué pasa?',
            content: {
              options: [
                { id: 'a', text: 'Es otra cosa: no es la respuesta' },
                { id: 'b', text: 'Es lo mismo parafraseado: sí es la respuesta' },
                { id: 'c', text: 'Solo cuenta si dice la palabra exacta' },
              ],
              correct: 'b',
            },
            explanationEs:
              'A partir de la Sección 3 el examen casi nunca repite la palabra de la pregunta. Quien espera la palabra exacta se queda esperando.',
          },
          {
            type: LISTEN_TYPE,
            sortOrder: 3,
            promptEs: 'Sección 4, charla académica. Escribe el término.',
            content: { answer: 'renewable energy' },
          },
          {
            type: LISTEN_TYPE,
            sortOrder: 4,
            promptEs: 'Escribe la fecha como la oyes.',
            content: { answer: 'the third of April' },
            explanationEs:
              'En Canadá y Reino Unido las fechas se dicen distinto (April third / the third of April). Acostúmbrate a las dos: no eliges tú el acento del audio.',
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 5,
            promptEs: 'Te pierdes una respuesta a mitad de la Sección 3. ¿Qué haces?',
            content: {
              options: [
                { id: 'a', text: 'Volver atrás mentalmente hasta recordarla' },
                { id: 'b', text: 'Dejarla en blanco y engancharte a la siguiente pregunta' },
                { id: 'c', text: 'Parar de escuchar y copiar lo que llevas' },
              ],
              correct: 'b',
            },
            explanationEs:
              'El audio no espera. Insistir en una respuesta perdida cuesta las tres siguientes. Se marca, se sigue, y al final se rellena a ojo: no hay penalización por fallar.',
          },
        ],
      },
      {
        slug: 'ielts-reading-b2',
        title: 'Reading · velocidad y precisión',
        descriptionEs: 'Sección 3 es la que hunde la banda: un texto largo con poco tiempo.',
        skill: SkillType.READING,
        estimatedMinutes: 8,
        xpReward: 25,
        sortOrder: 2,
        exercises: [
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 1,
            promptEs: '¿Cómo repartes los 60 minutos entre las tres secciones?',
            content: {
              options: [
                { id: 'a', text: '20 / 20 / 20' },
                { id: 'b', text: '15 / 20 / 25' },
                { id: 'c', text: '25 / 20 / 15' },
              ],
              correct: 'b',
            },
            explanationEs:
              'Las tres secciones valen lo mismo por pregunta, pero la 3 es la más larga. Repartir a partes iguales deja la sección 3 a medias, que es exactamente donde se pierde la banda 7.',
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 2,
            promptEs:
              'Texto: "Critics argue the policy has been largely ineffective, though supporters point to a modest fall in emissions." Pregunta: "The policy has had no effect."',
            content: {
              options: [
                { id: 'a', text: 'True' },
                { id: 'b', text: 'False' },
                { id: 'c', text: 'Not Given' },
              ],
              correct: 'b',
            },
            explanationEs:
              'El texto reconoce una caída "modest" — pequeña, pero existe. "No effect" contradice eso, luego FALSE. En banda 7 las respuestas se juegan en matices como "largely" y "modest", no en el tema del texto.',
          },
          {
            type: MATCH_PAIRS,
            sortOrder: 3,
            promptEs: 'Une el matiz con lo que implica.',
            content: {
              pairs: [
                ['Some researchers claim', 'No todos: solo algunos'],
                ['It is widely accepted', 'Casi todos lo dan por bueno'],
                ['May contribute to', 'Posible, no seguro'],
                ['Invariably leads to', 'Siempre, sin excepción'],
              ],
            },
            explanationEs:
              'Estas palabras deciden entre True, False y Not Given. Un "may" convierte en Not Given lo que con "does" sería True.',
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 4,
            promptEs: 'Matching headings: ¿por dónde empiezas?',
            content: {
              options: [
                { id: 'a', text: 'Leer los párrafos en orden y buscar su título' },
                { id: 'b', text: 'Leer los títulos primero y luego barrer los párrafos' },
                { id: 'c', text: 'Leer solo la primera frase de cada párrafo' },
              ],
              correct: 'b',
            },
            explanationEs:
              'Los títulos te dicen qué buscar. Y ojo: siempre sobran títulos, así que no vale ir descartando por eliminación hasta el final.',
          },
          {
            type: TRANSLATE,
            sortOrder: 5,
            promptEs: 'El texto dice "ultimately". ¿Qué significa?',
            content: { answers: ['en última instancia', 'al final', 'en el fondo'] },
            explanationEs: '"Ultimately" no es "últimamente". Últimamente es "lately" o "recently".',
          },
        ],
      },
      {
        slug: 'ielts-writing-b2',
        title: 'Writing · lo que mira el examinador',
        descriptionEs: 'Los cuatro criterios y dónde se pierde el punto que faltaba.',
        skill: SkillType.WRITING,
        estimatedMinutes: 8,
        xpReward: 25,
        sortOrder: 3,
        exercises: [
          {
            type: MATCH_PAIRS,
            sortOrder: 1,
            promptEs: 'Une cada criterio de Writing con lo que mide.',
            content: {
              pairs: [
                ['Task Achievement', 'Que respondas lo que se pregunta, entero'],
                ['Coherence and Cohesion', 'Que se siga el hilo: párrafos y conectores'],
                ['Lexical Resource', 'Variedad y precisión del vocabulario'],
                ['Grammatical Range', 'Variedad de estructuras, no solo frases simples'],
              ],
            },
            explanationEs:
              'Los cuatro pesan igual. Un ensayo con vocabulario brillante que no responde exactamente a la pregunta se queda en banda 6 por Task Achievement.',
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 2,
            promptEs:
              'La pregunta dice: "Discuss both views and give your opinion." Escribes solo tu opinión. ¿Qué pasa?',
            content: {
              options: [
                { id: 'a', text: 'Nada, si está bien argumentada' },
                { id: 'b', text: 'Task Achievement queda tocado: faltó media pregunta' },
                { id: 'c', text: 'Baja solo si además hay errores de gramática' },
              ],
              correct: 'b',
            },
            explanationEs:
              'Es el fallo más caro del examen y el más fácil de evitar: subrayar el enunciado y comprobar que respondiste todas sus partes.',
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 3,
            promptEs: '¿Cuál demuestra más "Grammatical Range"?',
            content: {
              options: [
                {
                  id: 'a',
                  text: 'Cars cause pollution. Cities are crowded. Governments must act.',
                },
                {
                  id: 'b',
                  text: 'Because cars are the main source of urban pollution, governments — particularly in dense cities — need to act quickly.',
                },
                {
                  id: 'c',
                  text: 'Cars cause pollution and cities are crowded and governments must act.',
                },
              ],
              correct: 'b',
            },
            explanationEs:
              'Banda 7 pide subordinadas, no frases sueltas ni una cadena de "and". Pero cuidado: una frase compleja con un error cuenta peor que una simple correcta.',
          },
          {
            type: ORDER_WORDS,
            sortOrder: 4,
            promptEs: 'Ordena una concesión, que es lo que sube la banda de estructura.',
            content: { sentence: 'While this argument has some merit it overlooks the cost' },
            explanationEs:
              'Reconocer el otro punto de vista antes de rebatirlo demuestra control del idioma y de la argumentación a la vez.',
          },
          {
            type: TRANSLATE,
            sortOrder: 5,
            promptEs: 'Traduce sin calcar: "Cada vez más gente usa el transporte público."',
            content: {
              answers: [
                'More and more people use public transport',
                'An increasing number of people use public transport',
                'More and more people are using public transport',
              ],
            },
            explanationEs:
              '"Each time more people" es calco literal y no significa nada en inglés. "More and more" es la forma natural.',
          },
          {
            type: FILL_BLANK,
            sortOrder: 6,
            promptEs: 'Completa la frase de conclusión.',
            content: {
              sentence: 'In ___, the benefits outweigh the drawbacks.',
              answers: ['conclusion', 'summary', 'short'],
            },
            explanationEs:
              'La conclusión de Task 2 no puede traer ideas nuevas: resume y cierra. Añadir un argumento al final baja Coherence.',
          },
        ],
      },
      {
        slug: 'ielts-speaking-b2',
        title: 'Speaking · los cuatro criterios',
        descriptionEs: 'Qué está puntuando el examinador mientras hablas.',
        skill: SkillType.SPEAKING,
        estimatedMinutes: 8,
        xpReward: 30,
        sortOrder: 4,
        exercises: [
          {
            type: MATCH_PAIRS,
            sortOrder: 1,
            promptEs: 'Une cada criterio de Speaking con lo que mide.',
            content: {
              pairs: [
                ['Fluency and Coherence', 'Hablar seguido y con hilo'],
                ['Lexical Resource', 'Vocabulario variado y bien usado'],
                ['Grammatical Range', 'Variedad de tiempos y estructuras'],
                ['Pronunciation', 'Que se te entienda, no que pierdas el acento'],
              ],
            },
            explanationEs:
              'Pronunciation no mide tener acento canadiense. Un acento colombiano claro puede sacar banda 8. Lo que baja la nota es que el examinador tenga que esforzarse para entenderte.',
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 2,
            promptEs: 'Part 3: "Should governments fund the arts?" ¿Cuál es una respuesta de banda 7?',
            content: {
              options: [
                { id: 'a', text: 'Yes, because arts are important for the culture.' },
                {
                  id: 'b',
                  text: 'I think so, yes — mainly because the arts are rarely profitable on their own, so without public funding a lot of smaller theatres would simply close.',
                },
                { id: 'c', text: 'It depends on the country and the situation.' },
              ],
              correct: 'b',
            },
            explanationEs:
              'Part 3 pide desarrollo, no opinión. La b da postura, razón y consecuencia. La c evita mojarse, y eso deja al examinador sin nada que puntuar.',
          },
          {
            type: SPEAK,
            sortOrder: 3,
            promptEs: 'Matiza tu opinión en voz alta:',
            content: {
              targetText:
                "It varies quite a bit, but on the whole I'd say the benefits outweigh the drawbacks.",
              minAccuracy: 0.5,
            },
            explanationEs:
              'Matizar ("it varies", "on the whole", "broadly speaking") es vocabulario de banda alta y además da tiempo para pensar.',
          },
          {
            type: SPEAK,
            sortOrder: 4,
            promptEs: 'Corrígete sobre la marcha, que también puntúa:',
            content: {
              targetText: "I go there every— sorry, I used to go there every summer.",
              minAccuracy: 0.5,
            },
            explanationEs:
              'Autocorregirse demuestra control, no debilidad. Lo que penaliza es repetir el error sin darse cuenta.',
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 5,
            promptEs: 'No entiendes la pregunta del examinador. ¿Qué haces?',
            content: {
              options: [
                { id: 'a', text: 'Contestar cualquier cosa parecida' },
                { id: 'b', text: 'Pedir que la repita: "Sorry, could you repeat that?"' },
                { id: 'c', text: 'Quedarte callado' },
              ],
              correct: 'b',
            },
            explanationEs:
              'Pedir repetición está permitido y no resta. En Part 1 y 3 puedes pedirlo; en Part 2 la tarjeta la tienes delante. Responder otra cosa sí baja Task Response.',
          },
          {
            type: FILL_BLANK,
            sortOrder: 6,
            promptEs: 'Completa la fórmula para ganar tiempo.',
            content: {
              sentence: "I've never really ___ about that before, but I suppose…",
              answers: ['thought'],
            },
          },
        ],
      },
    ],
  };
}

/**
 * Los cursos de la expedición van sin publicar: la ruta de aprendizaje antigua
 * elige curso por nivel CEFR con findFirst, y un segundo curso A1 publicado la
 * dejaría escogiendo al azar. El mapa no mira ese campo, así que los sirve
 * igual.
 */
export const UNPUBLISHED_COURSES = new Set(['expedicion-cabana']);

export const COURSES: CourseSeed[] = [A1, B1, B2, CABANA];
