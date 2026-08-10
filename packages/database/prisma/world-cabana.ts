// =============================================================================
// Mundo 1 — La Cabaña (A1)
//
// El contenido de la expedición se guarda como Course/Unit/Lesson, que es la
// capa de autoría: una unidad por nivel del mapa y una lección por subnivel.
//
// El curso va sin publicar a propósito. La ruta de aprendizaje antigua elige
// curso por nivel CEFR con findFirst, y un segundo curso A1 publicado la
// dejaría escogiendo al azar entre dos. Sin publicar, la expedición lo sirve
// igual —el mapa no mira ese campo— y la ruta vieja sigue con el suyo.
//
// Cada subnivel dura ~3 minutos, así que son 4 ó 5 ejercicios. Los criterios
// para escribirlos están en courses.ts y valen igual aquí: distractores que
// son errores reales del hispanohablante, y una explicación que enseñe algo
// al fallar.
// =============================================================================

import { CefrLevel, ExerciseType, LessonType, SkillType } from '@prisma/client';
import type { CourseSeed, LessonSeed } from './courses';

const { MULTIPLE_CHOICE, FILL_BLANK, MATCH_PAIRS, LISTEN_TYPE, SPEAK, TRANSLATE, ORDER_WORDS } =
  ExerciseType;

/** Atajo: los cinco subniveles llevan siempre los mismos metadatos. */
function leccion(
  slug: string,
  title: string,
  skill: SkillType,
  sortOrder: number,
  exercises: LessonSeed['exercises'],
  descriptionEs?: string,
): LessonSeed {
  return {
    slug,
    title,
    ...(descriptionEs ? { descriptionEs } : {}),
    skill,
    estimatedMinutes: 3,
    xpReward: 10,
    sortOrder,
    exercises,
  };
}

export const CABANA: CourseSeed = {
  slug: 'expedicion-cabana',
  title: 'La Cabaña',
  descriptionEs: 'Contenido del mundo 1 de la expedición.',
  level: CefrLevel.A1,
  units: [
    // =========================================================================
    // Nivel 1 — Saludos
    // =========================================================================
    {
      slug: 'saludos',
      title: 'Saludos',
      descriptionEs: 'Hello, good morning y las primeras palabras.',
      colorHex: '#6FB7E8',
      sortOrder: 1,
      lessons: [
        leccion('gramatica', 'El sujeto que no se puede callar', SkillType.GRAMMAR, 2, [
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 1,
            promptEs: '¿Cómo se dice "Está lloviendo"?',
            content: {
              options: [
                { id: 'a', text: 'Is raining.' },
                { id: 'b', text: 'It is raining.' },
                { id: 'c', text: 'Raining.' },
              ],
              correct: 'b',
            },
            explanationEs:
              'En español el sujeto se puede omitir, en inglés nunca. Aunque no haya nadie haciendo la acción, hace falta un "it" que ocupe el sitio. Es el error número uno del hispanohablante.',
          },
          {
            type: MATCH_PAIRS,
            sortOrder: 2,
            promptEs: 'Une cada pronombre con su significado.',
            content: {
              pairs: [
                ['I', 'Yo'],
                ['You', 'Tú / usted'],
                ['He', 'Él'],
                ['She', 'Ella'],
                ['We', 'Nosotros'],
              ],
            },
          },
          {
            type: FILL_BLANK,
            sortOrder: 3,
            promptEs: 'Completa: ella es mi hermana.',
            content: { sentence: '___ is my sister.', answers: ['She'] },
            explanationEs: 'She para ella, he para él. En inglés el pronombre no se puede saltar.',
          },
          {
            type: ORDER_WORDS,
            sortOrder: 4,
            promptEs: 'Ordena la frase.',
            content: { sentence: 'They are my friends' },
          },
        ]),

        leccion('listening', 'Escucha el saludo', SkillType.LISTENING, 3, [
          {
            type: LISTEN_TYPE,
            sortOrder: 1,
            promptEs: 'Escucha y escribe lo que oyes.',
            content: { answer: 'Good afternoon' },
            explanationEs:
              'Good afternoon va desde el mediodía hasta que anochece. Después, good evening.',
          },
          {
            type: LISTEN_TYPE,
            sortOrder: 2,
            promptEs: 'Escucha y escribe lo que oyes.',
            content: { answer: 'How are you' },
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 3,
            promptEs: 'Te dicen "How are you?". ¿Qué respondes?',
            content: {
              options: [
                { id: 'a', text: "I'm fine, thanks. And you?" },
                { id: 'b', text: 'Yes, I am.' },
                { id: 'c', text: 'How are you too.' },
              ],
              correct: 'a',
            },
            explanationEs:
              'Se responde y se devuelve la pregunta. "And you?" es lo que mantiene viva la conversación.',
          },
          {
            type: LISTEN_TYPE,
            sortOrder: 4,
            promptEs: 'Escucha la despedida.',
            content: { answer: 'See you tomorrow' },
          },
        ]),

        leccion('speaking', 'Saluda en voz alta', SkillType.SPEAKING, 4, [
          {
            type: SPEAK,
            sortOrder: 1,
            promptEs: 'Di en voz alta:',
            content: { targetText: 'Good morning! How are you?', minAccuracy: 0.65 },
            hintEs: 'La "h" de "how" se pronuncia soplando, no es muda como en español.',
          },
          {
            type: SPEAK,
            sortOrder: 2,
            promptEs: 'Responde en voz alta:',
            content: { targetText: "I'm fine, thank you. And you?", minAccuracy: 0.6 },
          },
          {
            type: SPEAK,
            sortOrder: 3,
            promptEs: 'Despídete en voz alta:',
            content: { targetText: 'See you later. Have a nice day!', minAccuracy: 0.6 },
          },
        ]),

        leccion('repaso', 'Repaso de saludos', SkillType.VOCABULARY, 5, [
          {
            type: TRANSLATE,
            sortOrder: 1,
            promptEs: 'Traduce: "Buenas noches" (al llegar a una fiesta).',
            content: { answers: ['Good evening'] },
            explanationEs:
              'Good evening es el saludo al llegar de noche. Good night solo se dice al despedirse o al irse a dormir.',
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 2,
            promptEs: 'Te presentan a alguien. ¿Qué dices?',
            content: {
              options: [
                { id: 'a', text: 'Nice to meet you.' },
                { id: 'b', text: 'Nice to know you.' },
                { id: 'c', text: 'Pleased to conocer you.' },
              ],
              correct: 'a',
            },
            explanationEs:
              '"Meet" es conocer a alguien por primera vez. "Know" es saber o conocer de antes, así que "nice to know you" suena a que ya erais amigos.',
          },
          {
            type: FILL_BLANK,
            sortOrder: 3,
            promptEs: 'Completa la despedida.',
            content: { sentence: 'See ___ later!', answers: ['you'] },
          },
          {
            type: ORDER_WORDS,
            sortOrder: 4,
            promptEs: 'Ordena el saludo.',
            content: { sentence: 'It is nice to meet you' },
          },
        ]),
      ],
    },

    // =========================================================================
    // Nivel 2 — El verbo to be
    // =========================================================================
    {
      slug: 'to-be',
      title: 'El verbo to be',
      descriptionEs: 'I am, you are, y de dónde eres.',
      colorHex: '#6FB7E8',
      sortOrder: 2,
      lessons: [
        leccion('vocab', 'Países y nacionalidades', SkillType.VOCABULARY, 1, [
          {
            type: MATCH_PAIRS,
            sortOrder: 1,
            promptEs: 'Une el país con su nacionalidad.',
            content: {
              pairs: [
                ['Colombia', 'Colombian'],
                ['Spain', 'Spanish'],
                ['Canada', 'Canadian'],
                ['Mexico', 'Mexican'],
              ],
            },
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 2,
            promptEs: '¿Cuál está bien escrita?',
            content: {
              options: [
                { id: 'a', text: 'I am colombian.' },
                { id: 'b', text: 'I am Colombian.' },
                { id: 'c', text: 'I am of Colombia.' },
              ],
              correct: 'b',
            },
            explanationEs:
              'Las nacionalidades van con mayúscula en inglés, aunque en español no. Y "soy de Colombia" es "I am from Colombia", nunca "of".',
          },
          {
            type: FILL_BLANK,
            sortOrder: 3,
            promptEs: 'Completa: él es de Canadá.',
            content: { sentence: 'He is ___ Canada.', answers: ['from'] },
          },
          {
            type: TRANSLATE,
            sortOrder: 4,
            promptEs: 'Traduce: "Ella habla español."',
            content: { answers: ['She speaks Spanish'] },
            explanationEs:
              'Los idiomas también van con mayúscula: Spanish, English, French.',
          },
        ]),

        leccion('listening', 'Escucha una presentación', SkillType.LISTENING, 3, [
          {
            type: LISTEN_TYPE,
            sortOrder: 1,
            promptEs: 'Escucha y escribe.',
            content: { answer: 'My name is Ana' },
          },
          {
            type: LISTEN_TYPE,
            sortOrder: 2,
            promptEs: 'Escucha y escribe.',
            content: { answer: 'I am from Bogota' },
          },
          {
            type: LISTEN_TYPE,
            sortOrder: 3,
            promptEs: 'Escucha la edad y escríbela con letra.',
            content: { answer: 'I am thirty years old' },
            explanationEs:
              'Thirty (30) y thirteen (13) se distinguen por dónde cae el acento: THIR-ty y thir-TEEN. Es la pareja que más se confunde.',
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 4,
            promptEs: 'Oyes "Where do you live?". ¿Qué te preguntan?',
            content: {
              options: [
                { id: 'a', text: 'De dónde eres' },
                { id: 'b', text: 'Dónde vives' },
                { id: 'c', text: 'Adónde vas' },
              ],
              correct: 'b',
            },
            explanationEs:
              '"Where are you from?" pregunta el origen; "Where do you live?" pregunta dónde vives ahora. No son lo mismo.',
          },
        ]),

        leccion('speaking', 'Preséntate', SkillType.SPEAKING, 4, [
          {
            type: SPEAK,
            sortOrder: 1,
            promptEs: 'Di tu nombre en voz alta:',
            content: { targetText: 'My name is Carlos and I am from Colombia.', minAccuracy: 0.6 },
          },
          {
            type: SPEAK,
            sortOrder: 2,
            promptEs: 'Di dónde vives:',
            content: { targetText: 'I live in Toronto with my family.', minAccuracy: 0.6 },
          },
          {
            type: SPEAK,
            sortOrder: 3,
            promptEs: 'Pregunta en voz alta:',
            content: { targetText: 'Where are you from?', minAccuracy: 0.65 },
          },
        ]),

        leccion('repaso', 'Repaso de to be', SkillType.GRAMMAR, 5, [
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 1,
            promptEs: '¿Cuál es correcta?',
            content: {
              options: [
                { id: 'a', text: 'We is students.' },
                { id: 'b', text: 'We are students.' },
                { id: 'c', text: 'We am students.' },
              ],
              correct: 'b',
            },
            explanationEs: 'Am solo con I. Is con he, she, it. Are con you, we, they.',
          },
          {
            type: FILL_BLANK,
            sortOrder: 2,
            promptEs: 'Completa la negación.',
            content: { sentence: 'I ___ not from Spain.', answers: ['am', "'m"] },
          },
          {
            type: ORDER_WORDS,
            sortOrder: 3,
            promptEs: 'Ordena la pregunta.',
            content: { sentence: 'Are you a teacher' },
            explanationEs:
              'Para preguntar con to be, el verbo se pone delante del sujeto: "Are you…?". En español basta con la entonación, en inglés hay que mover el verbo.',
          },
          {
            type: TRANSLATE,
            sortOrder: 4,
            promptEs: 'Traduce: "Tenemos hambre."',
            content: { answers: ['We are hungry'] },
            explanationEs:
              'El hambre, la sed, el frío y el miedo en inglés se "son", no se "tienen": I am hungry, I am cold, I am afraid.',
          },
        ]),
      ],
    },

    // =========================================================================
    // Nivel 3 — Conocer a Lucky
    // =========================================================================
    {
      slug: 'conocer-a-lucky',
      title: 'Conocer a Lucky',
      descriptionEs: 'Hablar de ti y preguntar por el otro.',
      colorHex: '#6FB7E8',
      sortOrder: 3,
      lessons: [
        leccion('vocab', 'Hablar de ti', SkillType.VOCABULARY, 1, [
          {
            type: MATCH_PAIRS,
            sortOrder: 1,
            promptEs: 'Une cada palabra con su traducción.',
            content: {
              pairs: [
                ['Job', 'Trabajo'],
                ['Family', 'Familia'],
                ['Hobby', 'Pasatiempo'],
                ['City', 'Ciudad'],
              ],
            },
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 2,
            promptEs: '¿Cómo dices "Soy ingeniero"?',
            content: {
              options: [
                { id: 'a', text: 'I am engineer.' },
                { id: 'b', text: 'I am an engineer.' },
                { id: 'c', text: 'I am a engineer.' },
              ],
              correct: 'b',
            },
            explanationEs:
              'Las profesiones llevan artículo en inglés aunque en español no: "I am AN engineer". Y va "an" porque engineer empieza por sonido de vocal.',
          },
          {
            type: FILL_BLANK,
            sortOrder: 3,
            promptEs: 'Completa: tengo dos hermanos.',
            content: { sentence: 'I ___ two brothers.', answers: ['have'] },
          },
          {
            type: TRANSLATE,
            sortOrder: 4,
            promptEs: 'Traduce: "Me gusta la música."',
            content: { answers: ['I like music', 'I like the music'] },
            explanationEs:
              'Cuidado: en inglés "I like music" no lleva artículo cuando se habla de la música en general.',
          },
        ]),

        leccion('gramatica', 'Preguntar con to be', SkillType.GRAMMAR, 2, [
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 1,
            promptEs: '¿Cómo preguntas si él es profesor?',
            content: {
              options: [
                { id: 'a', text: 'He is teacher?' },
                { id: 'b', text: 'Is he a teacher?' },
                { id: 'c', text: 'Does he is a teacher?' },
              ],
              correct: 'b',
            },
            explanationEs:
              'Con to be la pregunta se hace moviendo el verbo delante: Is he…? No hace falta "do" ni "does" — eso es solo para los demás verbos.',
          },
          {
            type: ORDER_WORDS,
            sortOrder: 2,
            promptEs: 'Ordena la pregunta.',
            content: { sentence: 'Where is your family from' },
          },
          {
            type: FILL_BLANK,
            sortOrder: 3,
            promptEs: 'Completa la respuesta corta a "Are you Colombian?".',
            content: { sentence: 'Yes, I ___.', answers: ['am'] },
            explanationEs:
              'Las respuestas cortas repiten el verbo: Yes, I am. No vale un "yes" a secas, suena cortante.',
          },
          {
            type: TRANSLATE,
            sortOrder: 4,
            promptEs: 'Traduce: "¿Cuántos años tienes?"',
            content: { answers: ['How old are you'] },
            explanationEs:
              'Literalmente "qué tan viejo eres". "How many years do you have?" es calco del español y no se dice.',
          },
        ]),

        leccion('listening', 'Escucha a alguien presentarse', SkillType.LISTENING, 3, [
          {
            type: LISTEN_TYPE,
            sortOrder: 1,
            promptEs: 'Escucha y escribe.',
            content: { answer: 'I work in a hospital' },
          },
          {
            type: LISTEN_TYPE,
            sortOrder: 2,
            promptEs: 'Escucha y escribe.',
            content: { answer: 'I have one sister' },
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 3,
            promptEs: 'Oyes "What do you do?". ¿Qué te preguntan?',
            content: {
              options: [
                { id: 'a', text: 'Qué estás haciendo ahora' },
                { id: 'b', text: 'En qué trabajas' },
                { id: 'c', text: 'Qué vas a hacer' },
              ],
              correct: 'b',
            },
            explanationEs:
              '"What do you do?" es en qué trabajas. "What are you doing?" es qué estás haciendo ahora mismo. Un "-ing" cambia la pregunta entera.',
          },
          {
            type: LISTEN_TYPE,
            sortOrder: 4,
            promptEs: 'Escucha y escribe.',
            content: { answer: 'Nice to meet you too' },
          },
        ]),

        leccion('repaso', 'Repaso de la presentación', SkillType.VOCABULARY, 5, [
          {
            type: ORDER_WORDS,
            sortOrder: 1,
            promptEs: 'Ordena tu presentación.',
            content: { sentence: 'I am a nurse from Calgary' },
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 2,
            promptEs: '¿Cuál suena natural?',
            content: {
              options: [
                { id: 'a', text: 'I have 30 years.' },
                { id: 'b', text: "I'm 30 years old." },
                { id: 'c', text: 'I have 30 years old.' },
              ],
              correct: 'b',
            },
            explanationEs: 'La edad se "es", no se "tiene". I AM 30 years old.',
          },
          {
            type: FILL_BLANK,
            sortOrder: 3,
            promptEs: 'Completa la pregunta.',
            content: { sentence: '___ do you live?', answers: ['Where'] },
          },
          {
            type: TRANSLATE,
            sortOrder: 4,
            promptEs: 'Traduce: "Encantado de conocerte."',
            content: { answers: ['Nice to meet you', 'Pleased to meet you'] },
          },
        ]),
      ],
    },

    // =========================================================================
    // Nivel 4 — Presente simple
    // =========================================================================
    {
      slug: 'presente-simple',
      title: 'Presente simple',
      descriptionEs: 'Rutinas, y la -s de la tercera persona.',
      colorHex: '#6FB7E8',
      sortOrder: 4,
      lessons: [
        leccion('vocab', 'Verbos del día a día', SkillType.VOCABULARY, 1, [
          {
            type: MATCH_PAIRS,
            sortOrder: 1,
            promptEs: 'Une el verbo con su significado.',
            content: {
              pairs: [
                ['Wake up', 'Despertarse'],
                ['Have breakfast', 'Desayunar'],
                ['Go to work', 'Ir al trabajo'],
                ['Come home', 'Volver a casa'],
                ['Go to bed', 'Acostarse'],
              ],
            },
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 2,
            promptEs: '¿Cómo se dice "Desayuno a las siete"?',
            content: {
              options: [
                { id: 'a', text: 'I take breakfast at seven.' },
                { id: 'b', text: 'I have breakfast at seven.' },
                { id: 'c', text: 'I breakfast at seven.' },
              ],
              correct: 'b',
            },
            explanationEs:
              'Las comidas se "tienen": have breakfast, have lunch, have dinner. "Take" es calco del español "tomar".',
          },
          {
            type: FILL_BLANK,
            sortOrder: 3,
            promptEs: 'Completa con la hora.',
            content: { sentence: 'I go to work ___ 8 a.m.', answers: ['at'] },
            explanationEs:
              'AT para la hora, ON para el día, IN para el mes o el año. Es el trío que más cuesta.',
          },
          {
            type: TRANSLATE,
            sortOrder: 4,
            promptEs: 'Traduce: "Cocino todos los días."',
            content: { answers: ['I cook every day'] },
          },
        ]),

        leccion('gramatica', 'La -s de la tercera persona', SkillType.GRAMMAR, 2, [
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 1,
            promptEs: '¿Cuál es correcta?',
            content: {
              options: [
                { id: 'a', text: 'She work in a bank.' },
                { id: 'b', text: 'She works in a bank.' },
                { id: 'c', text: 'She working in a bank.' },
              ],
              correct: 'b',
            },
            explanationEs:
              'Con he, she o it el verbo lleva -s en presente. Es una letra que en español no existe y por eso se olvida constantemente.',
          },
          {
            type: FILL_BLANK,
            sortOrder: 2,
            promptEs: 'Completa: él estudia inglés.',
            content: { sentence: 'He ___ English.', answers: ['studies'] },
            explanationEs:
              'Los verbos que acaban en consonante + y cambian a -ies: study → studies, try → tries.',
          },
          {
            type: FILL_BLANK,
            sortOrder: 3,
            promptEs: 'Completa: ella va al gimnasio.',
            content: { sentence: 'She ___ to the gym.', answers: ['goes'] },
            explanationEs: 'Go, do y watch añaden -es: goes, does, watches.',
          },
          {
            type: ORDER_WORDS,
            sortOrder: 4,
            promptEs: 'Ordena la frase.',
            content: { sentence: 'My brother lives in Montreal' },
          },
          {
            type: TRANSLATE,
            sortOrder: 5,
            promptEs: 'Traduce: "Mi madre trabaja los sábados."',
            content: { answers: ['My mother works on Saturdays', 'My mom works on Saturdays'] },
          },
        ]),

        leccion('listening', 'Escucha una rutina', SkillType.LISTENING, 3, [
          {
            type: LISTEN_TYPE,
            sortOrder: 1,
            promptEs: 'Escucha y escribe.',
            content: { answer: 'She wakes up at six' },
          },
          {
            type: LISTEN_TYPE,
            sortOrder: 2,
            promptEs: 'Escucha y escribe.',
            content: { answer: 'He works from home' },
          },
          {
            type: LISTEN_TYPE,
            sortOrder: 3,
            promptEs: 'Escucha la hora y escríbela con letra.',
            content: { answer: 'a quarter past nine' },
            explanationEs:
              'En inglés la hora se dice con past y to: a quarter past nine son las nueve y cuarto; a quarter to nine, las nueve menos cuarto.',
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 4,
            promptEs: 'Oyes "half past seven". ¿Qué hora es?',
            content: {
              options: [
                { id: 'a', text: 'Las siete y media' },
                { id: 'b', text: 'Las seis y media' },
                { id: 'c', text: 'Las ocho y media' },
              ],
              correct: 'a',
            },
            explanationEs:
              'Half past + la hora que ya pasó. "Half past seven" son las 7:30, no las 6:30.',
          },
        ]),

        leccion('speaking', 'Cuenta tu rutina', SkillType.SPEAKING, 4, [
          {
            type: SPEAK,
            sortOrder: 1,
            promptEs: 'Di en voz alta:',
            content: { targetText: 'I wake up at six and I have breakfast.', minAccuracy: 0.6 },
          },
          {
            type: SPEAK,
            sortOrder: 2,
            promptEs: 'Di en voz alta:',
            content: { targetText: 'My wife works in a school near our house.', minAccuracy: 0.55 },
            hintEs: 'No olvides la -s de "works": es lo que más se cae al hablar rápido.',
          },
          {
            type: SPEAK,
            sortOrder: 3,
            promptEs: 'Di en voz alta:',
            content: { targetText: 'On weekends I usually cook for my family.', minAccuracy: 0.55 },
          },
        ]),

        leccion('repaso', 'Repaso del presente simple', SkillType.GRAMMAR, 5, [
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 1,
            promptEs: '¿Cuál está mal?',
            content: {
              options: [
                { id: 'a', text: 'They live in Ottawa.' },
                { id: 'b', text: 'He live in Ottawa.' },
                { id: 'c', text: 'We live in Ottawa.' },
              ],
              correct: 'b',
            },
            explanationEs: 'Con "he" hace falta la -s: he lives.',
          },
          {
            type: FILL_BLANK,
            sortOrder: 2,
            promptEs: 'Completa: mi hijo ve la tele por la noche.',
            content: { sentence: 'My son ___ TV at night.', answers: ['watches'] },
          },
          {
            type: ORDER_WORDS,
            sortOrder: 3,
            promptEs: 'Ordena la frase.',
            content: { sentence: 'She goes to the office every morning' },
          },
          {
            type: TRANSLATE,
            sortOrder: 4,
            promptEs: 'Traduce: "Él llega tarde siempre."',
            content: { answers: ['He is always late', 'He always arrives late'] },
            explanationEs:
              'Los adverbios de frecuencia van antes del verbo, pero después de to be: he ALWAYS arrives / he is ALWAYS late.',
          },
        ]),
      ],
    },

    // =========================================================================
    // Nivel 5 — Preguntas con do y does
    // =========================================================================
    {
      slug: 'do-does',
      title: 'Preguntas con do y does',
      descriptionEs: 'Do you…? Does she…? y las respuestas cortas.',
      colorHex: '#6FB7E8',
      sortOrder: 5,
      lessons: [
        leccion('vocab', 'Con qué frecuencia', SkillType.VOCABULARY, 1, [
          {
            type: MATCH_PAIRS,
            sortOrder: 1,
            promptEs: 'Une cada adverbio con su frecuencia.',
            content: {
              pairs: [
                ['Always', 'Siempre'],
                ['Usually', 'Normalmente'],
                ['Sometimes', 'A veces'],
                ['Never', 'Nunca'],
              ],
            },
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 2,
            promptEs: '¿Dónde va "never"?',
            content: {
              options: [
                { id: 'a', text: 'I drink never coffee.' },
                { id: 'b', text: 'I never drink coffee.' },
                { id: 'c', text: 'Never I drink coffee.' },
              ],
              correct: 'b',
            },
            explanationEs:
              'El adverbio de frecuencia va entre el sujeto y el verbo. Y ojo: "never" ya es negativo, así que no se le añade "don\'t".',
          },
          {
            type: FILL_BLANK,
            sortOrder: 3,
            promptEs: 'Completa: dos veces por semana.',
            content: { sentence: 'I go to the gym twice a ___.', answers: ['week'] },
          },
          {
            type: TRANSLATE,
            sortOrder: 4,
            promptEs: 'Traduce: "A veces trabajo los sábados."',
            content: {
              answers: [
                'Sometimes I work on Saturdays',
                'I sometimes work on Saturdays',
              ],
            },
          },
        ]),

        leccion('gramatica', 'Do, does y las negaciones', SkillType.GRAMMAR, 2, [
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 1,
            promptEs: '¿Cómo preguntas si a ella le gusta el café?',
            content: {
              options: [
                { id: 'a', text: 'Do she like coffee?' },
                { id: 'b', text: 'Does she like coffee?' },
                { id: 'c', text: 'Does she likes coffee?' },
              ],
              correct: 'b',
            },
            explanationEs:
              'Con he, she o it se usa DOES, y entonces el verbo principal pierde la -s: "Does she LIKE…?", no "likes". La -s ya está en el does.',
          },
          {
            type: FILL_BLANK,
            sortOrder: 2,
            promptEs: 'Completa la negación: él no trabaja aquí.',
            content: { sentence: "He ___ work here.", answers: ["doesn't", 'does not'] },
          },
          {
            type: FILL_BLANK,
            sortOrder: 3,
            promptEs: 'Completa la pregunta: ¿dónde vives?',
            content: { sentence: 'Where ___ you live?', answers: ['do'] },
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 4,
            promptEs: 'Te preguntan "Do you speak English?". ¿Qué respondes?',
            content: {
              options: [
                { id: 'a', text: 'Yes, I speak.' },
                { id: 'b', text: 'Yes, I do.' },
                { id: 'c', text: 'Yes, I am.' },
              ],
              correct: 'b',
            },
            explanationEs:
              'La respuesta corta repite el auxiliar de la pregunta: si preguntan con "do", se responde "I do". Si preguntan con "are", "I am".',
          },
          {
            type: ORDER_WORDS,
            sortOrder: 5,
            promptEs: 'Ordena la pregunta.',
            content: { sentence: 'Does your brother work in Canada' },
          },
        ]),

        leccion('listening', 'Escucha las preguntas', SkillType.LISTENING, 3, [
          {
            type: LISTEN_TYPE,
            sortOrder: 1,
            promptEs: 'Escucha y escribe.',
            content: { answer: 'Do you have any children' },
          },
          {
            type: LISTEN_TYPE,
            sortOrder: 2,
            promptEs: 'Escucha y escribe.',
            content: { answer: 'What time does the store open' },
          },
          {
            type: LISTEN_TYPE,
            sortOrder: 3,
            promptEs: 'Escucha y escribe.',
            content: { answer: "I don't understand" },
            explanationEs:
              'Es la frase más útil del principio. Mejor decirla que asentir sin haber entendido.',
          },
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 4,
            promptEs: 'No entendiste algo. ¿Qué dices?',
            content: {
              options: [
                { id: 'a', text: 'Repeat, please.' },
                { id: 'b', text: 'Sorry, could you say that again?' },
                { id: 'c', text: 'What?' },
              ],
              correct: 'b',
            },
            explanationEs:
              'Las tres se entienden, pero la primera suena a orden y la tercera a brusquedad. En inglés la cortesía va en la estructura, no en añadir "please".',
          },
        ]),

        leccion('speaking', 'Pregunta en voz alta', SkillType.SPEAKING, 4, [
          {
            type: SPEAK,
            sortOrder: 1,
            promptEs: 'Pregunta en voz alta:',
            content: { targetText: 'Do you live near here?', minAccuracy: 0.65 },
          },
          {
            type: SPEAK,
            sortOrder: 2,
            promptEs: 'Pregunta en voz alta:',
            content: { targetText: 'What time does the bus leave?', minAccuracy: 0.6 },
          },
          {
            type: SPEAK,
            sortOrder: 3,
            promptEs: 'Di en voz alta:',
            content: { targetText: "Sorry, I don't understand. Could you repeat that?", minAccuracy: 0.55 },
          },
        ]),

        leccion('repaso', 'Repaso de do y does', SkillType.GRAMMAR, 5, [
          {
            type: MULTIPLE_CHOICE,
            sortOrder: 1,
            promptEs: '¿Cuál está bien?',
            content: {
              options: [
                { id: 'a', text: "She doesn't likes fish." },
                { id: 'b', text: "She doesn't like fish." },
                { id: 'c', text: "She don't like fish." },
              ],
              correct: 'b',
            },
            explanationEs:
              'Dos reglas juntas: con "she" va doesn\'t, y después de doesn\'t el verbo va sin -s.',
          },
          {
            type: FILL_BLANK,
            sortOrder: 2,
            promptEs: 'Completa la pregunta.',
            content: { sentence: '___ they speak Spanish?', answers: ['Do'] },
          },
          {
            type: TRANSLATE,
            sortOrder: 3,
            promptEs: 'Traduce: "No me gusta el frío."',
            content: { answers: ["I don't like the cold", 'I do not like the cold'] },
          },
          {
            type: ORDER_WORDS,
            sortOrder: 4,
            promptEs: 'Ordena la frase.',
            content: { sentence: 'My sister does not drive a car' },
          },
        ]),
      ],
    },

    // =========================================================================
    // Jefe — Salir de la cabaña
    //
    // Es el examen del mundo: mezcla todo y pide ≥80% para abrir El Valle
    // Nevado. Va más largo que un subnivel normal a propósito.
    // =========================================================================
    {
      slug: 'jefe-cabana',
      title: 'Salir de la cabaña',
      descriptionEs: 'El examen del mundo 1.',
      colorHex: '#D9483B',
      sortOrder: 6,
      lessons: [
        {
          slug: 'examen',
          title: 'Salir de la cabaña',
          descriptionEs: 'Todo lo de La Cabaña. Necesitas 80% para pasar.',
          skill: SkillType.GRAMMAR,
          type: LessonType.CHECKPOINT,
          estimatedMinutes: 6,
          xpReward: 40,
          sortOrder: 1,
          exercises: [
            {
              type: MULTIPLE_CHOICE,
              sortOrder: 1,
              promptEs: '¿Cuál es correcta?',
              content: {
                options: [
                  { id: 'a', text: 'Is very cold today.' },
                  { id: 'b', text: 'It is very cold today.' },
                  { id: 'c', text: 'Very cold today is.' },
                ],
                correct: 'b',
              },
              explanationEs: 'El inglés siempre necesita sujeto, aunque no haya nadie: "it".',
            },
            {
              type: FILL_BLANK,
              sortOrder: 2,
              promptEs: 'Completa.',
              content: { sentence: 'My father ___ in a factory.', answers: ['works'] },
            },
            {
              type: MULTIPLE_CHOICE,
              sortOrder: 3,
              promptEs: '¿Cómo preguntas la edad?',
              content: {
                options: [
                  { id: 'a', text: 'How many years do you have?' },
                  { id: 'b', text: 'How old are you?' },
                  { id: 'c', text: 'What age do you have?' },
                ],
                correct: 'b',
              },
            },
            {
              type: TRANSLATE,
              sortOrder: 4,
              promptEs: 'Traduce: "Soy de Colombia y vivo en Canadá."',
              content: {
                answers: [
                  'I am from Colombia and I live in Canada',
                  "I'm from Colombia and I live in Canada",
                ],
              },
            },
            {
              type: ORDER_WORDS,
              sortOrder: 5,
              promptEs: 'Ordena la pregunta.',
              content: { sentence: 'Does she speak English at work' },
            },
            {
              type: LISTEN_TYPE,
              sortOrder: 6,
              promptEs: 'Escucha y escribe.',
              content: { answer: 'I have breakfast at seven thirty' },
            },
            {
              type: MULTIPLE_CHOICE,
              sortOrder: 7,
              promptEs: '¿Cuál está mal?',
              content: {
                options: [
                  { id: 'a', text: "He doesn't work on Sundays." },
                  { id: 'b', text: "They don't work on Sundays." },
                  { id: 'c', text: "She don't work on Sundays." },
                ],
                correct: 'c',
              },
              explanationEs: 'Con she va doesn\'t, no don\'t.',
            },
            {
              type: FILL_BLANK,
              sortOrder: 8,
              promptEs: 'Completa la respuesta corta a "Are you a student?".',
              content: { sentence: 'No, I ___ not.', answers: ['am'] },
            },
            {
              type: TRANSLATE,
              sortOrder: 9,
              promptEs: 'Traduce: "Tengo frío."',
              content: { answers: ['I am cold', "I'm cold"] },
              explanationEs: 'El frío se "es", no se "tiene". "I have cold" significa otra cosa.',
            },
            {
              type: SPEAK,
              sortOrder: 10,
              promptEs: 'Preséntate en voz alta para salir de la cabaña:',
              content: {
                targetText: 'Hello! My name is Ana. I am from Colombia and I live in Toronto.',
                minAccuracy: 0.55,
              },
            },
          ],
        },
      ],
    },
  ],
};
