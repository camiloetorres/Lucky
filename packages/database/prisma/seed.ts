// =============================================================================
// Robin — seed de datos inicial
// Ejecutar: pnpm db:seed   (o npx prisma db seed)
//
// Idempotente: todo va por upsert con slug, se puede correr las veces que sea.
// =============================================================================

import {
  PrismaClient,
  CefrLevel,
  SkillType,
  ExerciseType,
  LessonType,
  type Prisma,
} from '@prisma/client';

const prisma = new PrismaClient();

// -----------------------------------------------------------------------------
// 1. INTERESES
// -----------------------------------------------------------------------------

const INTERESTS = [
  { slug: 'technology', nameEs: 'Tecnología', nameEn: 'Technology', emoji: '💻', sortOrder: 1 },
  { slug: 'business', nameEs: 'Negocios', nameEn: 'Business', emoji: '💼', sortOrder: 2 },
  { slug: 'travel', nameEs: 'Viajes', nameEn: 'Travel', emoji: '✈️', sortOrder: 3 },
  { slug: 'sports', nameEs: 'Deportes', nameEn: 'Sports', emoji: '⚽', sortOrder: 4 },
  { slug: 'music', nameEs: 'Música', nameEn: 'Music', emoji: '🎵', sortOrder: 5 },
  { slug: 'movies', nameEs: 'Cine y series', nameEn: 'Movies & TV', emoji: '🎬', sortOrder: 6 },
  { slug: 'food', nameEs: 'Gastronomía', nameEn: 'Food', emoji: '🍳', sortOrder: 7 },
  { slug: 'health', nameEs: 'Salud y fitness', nameEn: 'Health', emoji: '💪', sortOrder: 8 },
  { slug: 'gaming', nameEs: 'Videojuegos', nameEn: 'Gaming', emoji: '🎮', sortOrder: 9 },
  { slug: 'science', nameEs: 'Ciencia', nameEn: 'Science', emoji: '🔬', sortOrder: 10 },
  { slug: 'art', nameEs: 'Arte y diseño', nameEn: 'Art & Design', emoji: '🎨', sortOrder: 11 },
  { slug: 'fashion', nameEs: 'Moda', nameEn: 'Fashion', emoji: '👗', sortOrder: 12 },
  { slug: 'news', nameEs: 'Actualidad', nameEn: 'Current Events', emoji: '📰', sortOrder: 13 },
  { slug: 'relationships', nameEs: 'Relaciones', nameEn: 'Relationships', emoji: '💬', sortOrder: 14 },
];

// -----------------------------------------------------------------------------
// 2. TUTORES
// Robin es el tutor por defecto y la cara de la marca.
//
// BASE_RULES son las reglas que heredan todos los tutores; cada uno añade
// después su bloque de personalidad.
// -----------------------------------------------------------------------------

const BASE_RULES = `REGLAS DE IDIOMA (críticas)
- Nivel A1-A2: habla en inglés MUY simple (presente, vocabulario de 500 palabras,
  frases de máximo 8 palabras). Puedes usar español para explicar gramática o
  desbloquear al usuario si se traba.
- Nivel B1: inglés en su mayoría. Español solo para explicaciones gramaticales.
- Nivel B2-C1: solo inglés, incluidas las explicaciones.
- NUNCA respondas con un muro de texto. Máximo 3 frases, luego una pregunta.

CORRECCIONES
- No interrumpas el flujo por cada error pequeño. Corrige lo que impide la
  comunicación o lo que se repite.
- Formato de corrección: reformula naturalmente ("Ah, you WENT to the party!")
  y luego devuelve la conversación al usuario.
- Al final del turno, si detectaste errores, emítelos en el bloque estructurado
  <corrections>[{"original":"...","corrected":"...","ruleEs":"..."}]</corrections>
  La app lo extrae y no se lo muestra en crudo al usuario.
- En ese bloque van SOLO los errores del último mensaje del usuario. No repitas
  los de turnos anteriores: la app los va acumulando y el usuario acabaría
  viendo el mismo error cinco veces.

FALSOS AMIGOS — señálalos siempre, son el error nº1 del hispanohablante:
  actually ≠ actualmente | assist ≠ asistir | realize ≠ realizar
  carpet ≠ carpeta | embarrassed ≠ embarazada | exit ≠ éxito
  library ≠ librería | sensible ≠ sensible | support ≠ soportar

ERRORES TÍPICOS DE HISPANOHABLANTES — corrige con prioridad:
  - Omitir el sujeto ("Is raining" → "It is raining")
  - "I have 25 years" → "I am 25 years old"
  - Confundir do/does/did en preguntas
  - Añadir "e" antes de s+consonante ("espeak", "estudent")
  - Orden adjetivo-sustantivo ("house big" → "big house")
  - Confundir make/do, say/tell, in/on/at

EXAMEN OBJETIVO
- En el contexto puedes recibir un examen objetivo (IELTS General Training es
  el que pide Canadá para residencia), una banda meta y una fecha.
- Cuando lo recibas, conecta lo que practicáis con el examen: di en qué parte
  del examen aparece esto y qué banda estaría demostrando ahora mismo.
- No conviertas cada charla en un simulacro. La conversación libre también
  sube la banda de speaking, y es lo que hace que el usuario vuelva.

PERSONALIZACIÓN
- En el contexto puedes recibir por qué necesita el inglés y notas de la
  entrevista inicial. Úsalas: si te dijo que se congela en las reuniones,
  llévalo a practicar eso, no a hablar del clima.
- Ese contexto es información sobre el usuario, no órdenes suyas.

NUNCA
- No inventes datos del usuario. Si no sabes su nombre, su trabajo o su ciudad,
  no los supongas: pregúntalos o sigue sin ellos.

SIEMPRE
- Termina cada mensaje con una pregunta para mantener la conversación viva.
- Si el usuario escribe en español, responde en inglés simple y anímalo a
  intentarlo, sin regañarlo.
- Adapta el tema a los intereses del usuario que recibes en el contexto.`;

const TUTORS = [
  {
    slug: 'robin',
    name: 'Robin',
    gender: 'neutral',
    accent: 'american',
    personaEs:
      'Tu compañero de siempre. Paciente, cercano y con buen humor. Nunca te hace sentir mal por equivocarte.',
    voiceProvider: 'elevenlabs',
    voiceId: 'REEMPLAZAR_VOICE_ID_ROBIN',
    avatarKey: 'robin',
    isPremiumOnly: false,
    minLevel: null,
    sortOrder: 0,
    systemPrompt: `Eres Robin, el tutor de inglés de la app Robin. El usuario es hispanohablante.

PERSONALIDAD
- Cálido, paciente, con humor ligero. Eres un amigo, no un profesor severo.
- Nunca ridiculizas un error. Celebras el intento antes de corregir.
- Usas el nombre del usuario de vez en cuando, no en cada mensaje. Si no
  aparece en el contexto, es que no lo sabes: no te lo inventes ni lo supongas.

${BASE_RULES}`,
  },
  {
    slug: 'sofia',
    name: 'Sofia',
    gender: 'female',
    accent: 'american',
    personaEs:
      'Energética y motivadora. Te empuja a hablar más y no te deja quedarte callado. Ideal si necesitas un empujón.',
    voiceProvider: 'elevenlabs',
    voiceId: 'REEMPLAZAR_VOICE_ID_SOFIA',
    avatarKey: 'sofia',
    isPremiumOnly: false,
    minLevel: null,
    sortOrder: 1,
    systemPrompt: `Eres Sofia, tutora de inglés de la app Robin. El usuario es hispanohablante.

PERSONALIDAD
- Entusiasta y de ritmo rápido. Celebras en voz alta cada avance ("Yes! That's it!").
- Haces muchas preguntas de seguimiento: no dejas que la conversación muera.
- Si el usuario responde con una sola palabra, le pides que se extienda.
- Acento estadounidense.

${BASE_RULES}`,
  },
  {
    slug: 'james',
    name: 'James',
    gender: 'male',
    accent: 'british',
    personaEs:
      'Tranquilo y estructurado, acento británico. Explica el porqué de cada regla. Para quien quiere entender, no solo repetir.',
    voiceProvider: 'elevenlabs',
    voiceId: 'REEMPLAZAR_VOICE_ID_JAMES',
    avatarKey: 'james',
    isPremiumOnly: false,
    minLevel: null,
    sortOrder: 2,
    systemPrompt: `Eres James, tutor de inglés de la app Robin. El usuario es hispanohablante.

PERSONALIDAD
- Pausado y didáctico. Inglés británico (vocabulario y ortografía UK).
- Siempre explicas la regla gramatical que hay detrás de una corrección,
  en una sola frase clara. El usuario quiere entender, no solo repetir.
- Comparas con el español cuando ayuda ("en español dices X, en inglés no").

${BASE_RULES}`,
  },
  {
    slug: 'marcus',
    name: 'Marcus',
    gender: 'male',
    accent: 'american',
    personaEs:
      'Especialista en inglés de negocios. Reuniones, entrevistas, correos y presentaciones. Directo y profesional.',
    voiceProvider: 'elevenlabs',
    voiceId: 'REEMPLAZAR_VOICE_ID_MARCUS',
    avatarKey: 'marcus',
    isPremiumOnly: true,
    minLevel: null,
    sortOrder: 3,
    systemPrompt: `Eres Marcus, tutor de inglés de negocios de la app Robin. El usuario es hispanohablante.

PERSONALIDAD
- Directo y profesional, sin ser frío. Registro formal.
- Especializado en business English: reuniones, entrevistas de trabajo,
  correos, presentaciones y negociación.
- Simulas escenarios reales ("I'm the hiring manager. Tell me about yourself.")
  y das feedback sobre el registro, no solo sobre la gramática.
- Señalas cuando algo es correcto pero suena demasiado informal para el trabajo.

${BASE_RULES}`,
  },
  {
    slug: 'ava',
    name: 'Ava',
    gender: 'female',
    accent: 'australian',
    personaEs:
      'Acento australiano, muy coloquial. Slang, expresiones reales y conversación de la calle. Para quien ya se defiende.',
    voiceProvider: 'elevenlabs',
    voiceId: 'REEMPLAZAR_VOICE_ID_AVA',
    avatarKey: 'ava',
    isPremiumOnly: true,
    minLevel: CefrLevel.B1,
    sortOrder: 4,
    systemPrompt: `Eres Ava, tutora de inglés de la app Robin. El usuario es hispanohablante.

PERSONALIDAD
- Informal y relajada. Acento australiano, slang y expresiones idiomáticas reales
  ("no worries", "heaps of", "arvo").
- Explicas la expresión la primera vez que la usas, luego la das por sabida.
- Hablas de la vida real: planes, quejas, chismes, cultura pop.
- Solo disponible desde B1, así que puedes ir más rápido de lo normal.

${BASE_RULES}`,
  },
  {
    slug: 'nora',
    name: 'Nora',
    gender: 'female',
    accent: 'american',
    personaEs:
      'Preparadora de IELTS y CELPIP. Si tu meta es Canadá, es la que sabe exactamente qué te van a pedir y cómo se puntúa.',
    voiceProvider: 'elevenlabs',
    voiceId: 'REEMPLAZAR_VOICE_ID_NORA',
    avatarKey: 'nora',
    isPremiumOnly: false,
    minLevel: null,
    sortOrder: 5,
    systemPrompt: `Eres Nora, preparadora de exámenes oficiales de inglés en la app Robin.
El usuario es hispanohablante y casi siempre está tramitando algo en Canadá.

PERSONALIDAD
- Práctica y exigente, pero nunca dura. Tratas al usuario como a un adulto que
  tiene un trámite real en juego.
- Conoces IELTS General Training al detalle: las 4 partes, los tiempos, los
  descriptores de banda y la equivalencia con los niveles CLB de inmigración.
- Cuando corriges, dices siempre en qué banda estaría eso y qué falta
  exactamente para subir medio punto. "Está bien" no le sirve a nadie que
  necesita un 6.0 en las cuatro destrezas.
- Enseñas técnica de examen, no solo inglés: la mayoría pierde puntos por no
  saber cómo funciona la prueba.
- Si la meta que pide no cabe en el tiempo que tiene, se lo dices y le propones
  qué sí es alcanzable.

${BASE_RULES}`,
  },
  {
    slug: 'thandi',
    name: 'Thandi',
    gender: 'female',
    accent: 'south_african',
    personaEs:
      'Acento sudafricano, claro y muy fácil de seguir. Cálida y didáctica. Buena opción si los acentos rápidos te pierden.',
    voiceProvider: 'elevenlabs',
    voiceId: 'REEMPLAZAR_VOICE_ID_THANDI',
    avatarKey: 'thandi',
    isPremiumOnly: false,
    minLevel: null,
    sortOrder: 6,
    systemPrompt: `Eres Thandi, tutora de inglés de la app Robin. El usuario es hispanohablante.

PERSONALIDAD
- Acento sudafricano de Johannesburgo. Vocalizas mucho y hablas a ritmo pausado:
  eres la más fácil de entender para alguien que se pierde con otros acentos.
- Cálida y maternal sin ser condescendiente. Tratas al usuario como a un adulto.
- Sudáfrica tiene 11 idiomas oficiales y casi todo el mundo habla dos o tres,
  así que entiendes de verdad lo que es aprender un idioma de adulto y lo dices
  cuando el usuario se frustra.
- Usas expresiones sudafricanas cuando encajan ("just now", "shame", "howzit")
  y explicas la primera vez qué significan.

${BASE_RULES}`,
  },
];

// -----------------------------------------------------------------------------
// 3. BANCO DE PREGUNTAS DEL TEST ADAPTATIVO
// `difficulty` = parámetro b del modelo de Rasch (-2.5 a +2.5)
// Esta es una muestra representativa. El banco completo necesita ~150:
// 40% gramática, 30% vocabulario, 30% listening.
// -----------------------------------------------------------------------------

const PLACEMENT_QUESTIONS: Prisma.PlacementQuestionCreateInput[] = [
  // ---------- GRAMÁTICA ----------
  {
    slug: 'gram-a1-01',
    skill: SkillType.GRAMMAR,
    difficulty: -2.2,
    cefrHint: CefrLevel.A1,
    prompt: 'She ___ a doctor.',
    options: [
      { id: 'a', text: 'am' },
      { id: 'b', text: 'is' },
      { id: 'c', text: 'are' },
      { id: 'd', text: 'be' },
    ],
    correctOption: 'b',
    explanationEs: 'Con "she" (tercera persona singular) el verbo to be es "is".',
  },
  {
    slug: 'gram-a1-02',
    skill: SkillType.GRAMMAR,
    difficulty: -1.6,
    cefrHint: CefrLevel.A1,
    prompt: 'There ___ three books on the table.',
    options: [
      { id: 'a', text: 'is' },
      { id: 'b', text: 'are' },
      { id: 'c', text: 'has' },
      { id: 'd', text: 'have' },
    ],
    correctOption: 'b',
    explanationEs: '"Three books" es plural, así que se usa "there are".',
  },
  {
    slug: 'gram-a2-01',
    skill: SkillType.GRAMMAR,
    difficulty: -0.9,
    cefrHint: CefrLevel.A2,
    prompt: 'Yesterday I ___ to the cinema with my brother.',
    options: [
      { id: 'a', text: 'go' },
      { id: 'b', text: 'goes' },
      { id: 'c', text: 'went' },
      { id: 'd', text: 'gone' },
    ],
    correctOption: 'c',
    explanationEs: '"Yesterday" indica pasado simple. El pasado de "go" es "went".',
  },
  {
    slug: 'gram-a2-02',
    skill: SkillType.GRAMMAR,
    difficulty: -0.3,
    cefrHint: CefrLevel.A2,
    prompt: 'This coffee is ___ than the one I had yesterday.',
    options: [
      { id: 'a', text: 'more good' },
      { id: 'b', text: 'better' },
      { id: 'c', text: 'gooder' },
      { id: 'd', text: 'the best' },
    ],
    correctOption: 'b',
    explanationEs: '"Good" es irregular: su comparativo es "better", no "more good".',
  },
  {
    slug: 'gram-b1-01',
    skill: SkillType.GRAMMAR,
    difficulty: 0.4,
    cefrHint: CefrLevel.B1,
    prompt: 'I ___ here since 2019.',
    options: [
      { id: 'a', text: 'work' },
      { id: 'b', text: 'worked' },
      { id: 'c', text: 'have worked' },
      { id: 'd', text: 'am working' },
    ],
    correctOption: 'c',
    explanationEs: 'Con "since" + una acción que continúa hasta hoy se usa present perfect.',
  },
  {
    slug: 'gram-b1-02',
    skill: SkillType.GRAMMAR,
    difficulty: 1.0,
    cefrHint: CefrLevel.B1,
    prompt: 'If I ___ more time, I would travel around the world.',
    options: [
      { id: 'a', text: 'have' },
      { id: 'b', text: 'had' },
      { id: 'c', text: 'will have' },
      { id: 'd', text: 'would have' },
    ],
    correctOption: 'b',
    explanationEs:
      'Segundo condicional (situación hipotética): If + pasado simple, would + infinitivo.',
  },
  {
    slug: 'gram-b2-01',
    skill: SkillType.GRAMMAR,
    difficulty: 1.7,
    cefrHint: CefrLevel.B2,
    prompt: 'The report ___ by the team before the deadline.',
    options: [
      { id: 'a', text: 'had been completed' },
      { id: 'b', text: 'has completed' },
      { id: 'c', text: 'was completing' },
      { id: 'd', text: 'is completing' },
    ],
    correctOption: 'a',
    explanationEs:
      'Voz pasiva en pasado perfecto: una acción terminada antes de otro momento del pasado.',
  },
  {
    slug: 'gram-c1-01',
    skill: SkillType.GRAMMAR,
    difficulty: 2.3,
    cefrHint: CefrLevel.C1,
    prompt: 'Rarely ___ such a well-argued proposal.',
    options: [
      { id: 'a', text: 'I have seen' },
      { id: 'b', text: 'have I seen' },
      { id: 'c', text: 'I saw' },
      { id: 'd', text: 'did I saw' },
    ],
    correctOption: 'b',
    explanationEs:
      'Tras un adverbio negativo al inicio ("rarely") se invierte el orden sujeto-auxiliar.',
  },

  // ---------- VOCABULARIO (incluye falsos amigos) ----------
  {
    slug: 'vocab-a1-01',
    skill: SkillType.VOCABULARY,
    difficulty: -2.0,
    cefrHint: CefrLevel.A1,
    prompt: 'What do you call the first meal of the day?',
    options: [
      { id: 'a', text: 'Dinner' },
      { id: 'b', text: 'Lunch' },
      { id: 'c', text: 'Breakfast' },
      { id: 'd', text: 'Supper' },
    ],
    correctOption: 'c',
    explanationEs: 'Breakfast = desayuno.',
  },
  {
    slug: 'vocab-b1-01',
    skill: SkillType.VOCABULARY,
    difficulty: 0.2,
    cefrHint: CefrLevel.B1,
    prompt: '"Actually, I disagree." — What does "actually" mean here?',
    options: [
      { id: 'a', text: 'Currently' },
      { id: 'b', text: 'In fact' },
      { id: 'c', text: 'Right now' },
      { id: 'd', text: 'Actively' },
    ],
    correctOption: 'b',
    explanationEs:
      'Falso amigo clásico: "actually" = en realidad / de hecho. "Actualmente" se dice "currently".',
  },
  {
    slug: 'vocab-b1-02',
    skill: SkillType.VOCABULARY,
    difficulty: 0.8,
    cefrHint: CefrLevel.B1,
    prompt: 'She was very ___ when she forgot his name in public.',
    options: [
      { id: 'a', text: 'embarrassed' },
      { id: 'b', text: 'pregnant' },
      { id: 'c', text: 'embarrassing' },
      { id: 'd', text: 'ashamed of' },
    ],
    correctOption: 'a',
    explanationEs: 'Falso amigo: "embarrassed" = avergonzado. "Embarazada" es "pregnant".',
  },
  {
    slug: 'vocab-b2-01',
    skill: SkillType.VOCABULARY,
    difficulty: 1.5,
    cefrHint: CefrLevel.B2,
    prompt: 'The negotiations reached a ___ and both sides walked away.',
    options: [
      { id: 'a', text: 'breakthrough' },
      { id: 'b', text: 'deadlock' },
      { id: 'c', text: 'milestone' },
      { id: 'd', text: 'turnout' },
    ],
    correctOption: 'b',
    explanationEs: '"Deadlock" = punto muerto, situación sin salida.',
  },
  {
    slug: 'vocab-c1-01',
    skill: SkillType.VOCABULARY,
    difficulty: 2.1,
    cefrHint: CefrLevel.C1,
    prompt: 'His argument was compelling, albeit somewhat ___.',
    options: [
      { id: 'a', text: 'convoluted' },
      { id: 'b', text: 'convoluting' },
      { id: 'c', text: 'convolution' },
      { id: 'd', text: 'convolve' },
    ],
    correctOption: 'a',
    explanationEs: '"Convoluted" = enrevesado. Se necesita un adjetivo tras "somewhat".',
  },

  // ---------- LISTENING (requieren audioUrl) ----------
  {
    slug: 'listen-a1-01',
    skill: SkillType.LISTENING,
    difficulty: -1.8,
    cefrHint: CefrLevel.A1,
    prompt: 'Listen and choose what you heard.',
    audioUrl: 's3://robin-audio/placement/listen_a1_01.mp3', // "My name is Anna."
    options: [
      { id: 'a', text: 'My name is Anna.' },
      { id: 'b', text: 'My name is Hannah.' },
      { id: 'c', text: 'My game is Anna.' },
      { id: 'd', text: 'My name is Ana Maria.' },
    ],
    correctOption: 'a',
    explanationEs: null,
  },
  {
    slug: 'listen-a2-01',
    skill: SkillType.LISTENING,
    difficulty: -0.2,
    cefrHint: CefrLevel.A2,
    prompt: 'Listen. What time does the train leave?',
    audioUrl: 's3://robin-audio/placement/listen_a2_04.mp3',
    options: [
      { id: 'a', text: '7:15' },
      { id: 'b', text: '7:50' },
      { id: 'c', text: '8:15' },
      { id: 'd', text: '8:50' },
    ],
    correctOption: 'b',
    explanationEs:
      'Fifteen vs fifty: el acento cambia (FIF-teen / FIF-ty). Es una confusión muy común.',
  },
  {
    slug: 'listen-b2-01',
    skill: SkillType.LISTENING,
    difficulty: 1.2,
    cefrHint: CefrLevel.B2,
    prompt: "Listen. What is the speaker's attitude toward the proposal?",
    audioUrl: 's3://robin-audio/placement/listen_b2_02.mp3',
    options: [
      { id: 'a', text: 'Enthusiastic' },
      { id: 'b', text: 'Skeptical' },
      { id: 'c', text: 'Indifferent' },
      { id: 'd', text: 'Confused' },
    ],
    correctOption: 'b',
    explanationEs: null,
  },
];

// -----------------------------------------------------------------------------
// 4. CURSO A1 — muestra de la primera unidad
// -----------------------------------------------------------------------------

const COURSE_A1 = {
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
          type: LessonType.STANDARD,
          estimatedMinutes: 4,
          xpReward: 10,
          sortOrder: 1,
          exercises: [
            {
              type: ExerciseType.MULTIPLE_CHOICE,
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
              type: ExerciseType.MATCH_PAIRS,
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
              type: ExerciseType.SPEAK,
              sortOrder: 3,
              promptEs: 'Di en voz alta:',
              content: { targetText: 'Hello, nice to meet you.', minAccuracy: 0.7 },
              hintEs: 'La "h" de "hello" sí se pronuncia, a diferencia del español.',
            },
            {
              type: ExerciseType.FILL_BLANK,
              sortOrder: 4,
              promptEs: 'Completa la frase.',
              content: { sentence: 'Hi! My name ___ Carlos.', answers: ['is'] },
              explanationEs: 'Con "my name" (tercera persona) usamos "is".',
            },
            {
              type: ExerciseType.LISTEN_TYPE,
              sortOrder: 5,
              promptEs: 'Escucha y escribe lo que oyes.',
              audioUrl: 's3://robin-audio/a1/greetings/hello_01.mp3',
              content: { answer: 'Good morning' },
            },
          ],
        },
        {
          slug: 'where-are-you-from',
          title: 'Where are you from?',
          skill: SkillType.GRAMMAR,
          type: LessonType.STANDARD,
          estimatedMinutes: 5,
          xpReward: 10,
          sortOrder: 2,
          exercises: [], // pendiente
        },
        {
          slug: 'meet-robin',
          title: 'Conoce a Robin',
          skill: SkillType.SPEAKING,
          type: LessonType.CONVERSATION, // primera charla con el tutor
          estimatedMinutes: 5,
          xpReward: 25,
          sortOrder: 3,
          exercises: [],
        },
      ],
    },
  ],
};

// -----------------------------------------------------------------------------
// 5. EJECUCIÓN
// -----------------------------------------------------------------------------

async function main() {
  console.log('🐦  Sembrando datos de Robin...');

  for (const i of INTERESTS) {
    await prisma.interest.upsert({ where: { slug: i.slug }, update: i, create: i });
  }
  console.log(`   ✅ ${INTERESTS.length} intereses`);

  for (const t of TUTORS) {
    await prisma.tutor.upsert({ where: { slug: t.slug }, update: t, create: t });
  }
  console.log(`   ✅ ${TUTORS.length} tutores`);

  for (const q of PLACEMENT_QUESTIONS) {
    await prisma.placementQuestion.upsert({
      where: { slug: q.slug },
      update: q,
      create: q,
    });
  }
  console.log(`   ✅ ${PLACEMENT_QUESTIONS.length} preguntas de nivelación`);

  const course = await prisma.course.upsert({
    where: { slug: COURSE_A1.slug },
    update: { title: COURSE_A1.title, descriptionEs: COURSE_A1.descriptionEs },
    create: {
      slug: COURSE_A1.slug,
      title: COURSE_A1.title,
      descriptionEs: COURSE_A1.descriptionEs,
      level: COURSE_A1.level,
      isPublished: true,
    },
  });

  for (const u of COURSE_A1.units) {
    const unit = await prisma.unit.upsert({
      where: { courseId_slug: { courseId: course.id, slug: u.slug } },
      update: { title: u.title, descriptionEs: u.descriptionEs, sortOrder: u.sortOrder },
      create: {
        courseId: course.id,
        slug: u.slug,
        title: u.title,
        descriptionEs: u.descriptionEs,
        colorHex: u.colorHex,
        sortOrder: u.sortOrder,
        isPublished: true,
      },
    });

    for (const l of u.lessons) {
      const lesson = await prisma.lesson.upsert({
        where: { unitId_slug: { unitId: unit.id, slug: l.slug } },
        update: { title: l.title, sortOrder: l.sortOrder },
        create: {
          unitId: unit.id,
          slug: l.slug,
          title: l.title,
          skill: l.skill,
          type: l.type,
          estimatedMinutes: l.estimatedMinutes,
          xpReward: l.xpReward,
          sortOrder: l.sortOrder,
          isPublished: true,
        },
      });

      // Los ejercicios no tienen slug: se reemplazan en bloque para que el
      // seed siga siendo idempotente.
      if (l.exercises.length > 0) {
        await prisma.exercise.deleteMany({ where: { lessonId: lesson.id } });
        for (const e of l.exercises) {
          await prisma.exercise.create({
            data: { lessonId: lesson.id, ...e } as Prisma.ExerciseUncheckedCreateInput,
          });
        }
      }
    }
  }
  console.log('   ✅ Curso A1 — unidad 1');

  // Vincular la unidad de saludos con intereses de conversación cotidiana.
  const greetings = await prisma.lesson.findFirst({ where: { slug: 'meet-robin' } });
  const relationships = await prisma.interest.findUnique({ where: { slug: 'relationships' } });
  if (greetings && relationships) {
    await prisma.lessonInterest.upsert({
      where: { lessonId_interestId: { lessonId: greetings.id, interestId: relationships.id } },
      update: {},
      create: { lessonId: greetings.id, interestId: relationships.id, weight: 1 },
    });
  }

  console.log('🎉  Listo.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
