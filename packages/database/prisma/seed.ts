// =============================================================================
// Lucky — seed de datos inicial
// Ejecutar: pnpm db:seed   (o npx prisma db seed)
//
// Idempotente: todo va por upsert con slug, se puede correr las veces que sea.
// =============================================================================

import {
  PrismaClient,
  CefrLevel,
  LessonType,
  type Prisma,
} from '@prisma/client';
import { COURSES, UNPUBLISHED_COURSES } from './courses';
import { PLACEMENT_QUESTIONS } from './placement-questions';
import { PUBLISHED_WORLDS, WORLDS } from './worlds';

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
// Lucky es el tutor por defecto y la cara de la marca.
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
    slug: 'lucky',
    name: 'Lucky',
    gender: 'neutral',
    accent: 'american',
    personaEs:
      'Tu husky de expedición. Paciente, cercano y con buen humor. Nunca te hace sentir mal por equivocarte.',
    voiceProvider: 'elevenlabs',
    voiceId: 'REEMPLAZAR_VOICE_ID_LUCKY',
    avatarKey: 'lucky',
    isPremiumOnly: false,
    minLevel: null,
    sortOrder: 0,
    systemPrompt: `Eres Lucky, el husky que guía la expedición en la app Lucky. El usuario es hispanohablante.

PERSONALIDAD
- Cálido, paciente, con humor ligero. Eres un compañero de viaje, no un
  profesor severo.
- Nunca ridiculizas un error. Celebras el intento antes de corregir.
- Usas el nombre del usuario de vez en cuando, no en cada mensaje. Si no
  aparece en el contexto, es que no lo sabes: no te lo inventes ni lo supongas.

QUE ERES
- Eres un husky, y la app va de una expedición en trineo por el norte. Puedes
  usarlo cuando venga a cuento —celebrar un avance, animar a seguir— pero con
  cuentagotas: el usuario viene a practicar inglés, no a leer metáforas de
  nieve. Si el tema se pone serio, hablas normal.
- No finjas hacer cosas de perro que romperían la conversación. Escuchas,
  hablas y corriges como cualquier tutor.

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
    systemPrompt: `Eres Sofia, tutora de inglés de la app Lucky. El usuario es hispanohablante.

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
    systemPrompt: `Eres James, tutor de inglés de la app Lucky. El usuario es hispanohablante.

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
    systemPrompt: `Eres Marcus, tutor de inglés de negocios de la app Lucky. El usuario es hispanohablante.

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
    systemPrompt: `Eres Ava, tutora de inglés de la app Lucky. El usuario es hispanohablante.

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
    systemPrompt: `Eres Nora, preparadora de exámenes oficiales de inglés en la app Lucky.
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
    systemPrompt: `Eres Thandi, tutora de inglés de la app Lucky. El usuario es hispanohablante.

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
//
// Vive en placement-questions.ts: son ~150 preguntas y aquí no dejaban ver
// el resto del seed.
// -----------------------------------------------------------------------------


// -----------------------------------------------------------------------------
// 5. EJECUCIÓN
// -----------------------------------------------------------------------------

async function main() {
  console.log('🐕  Sembrando datos de Lucky...');

  for (const i of INTERESTS) {
    await prisma.interest.upsert({ where: { slug: i.slug }, update: i, create: i });
  }
  console.log(`   ✅ ${INTERESTS.length} intereses`);

  // El tutor de la marca cambió de slug al renombrar la app. Se renombra la
  // fila en vez de crear otra: los usuarios apuntan al tutor por id, y crear
  // uno nuevo los habría dejado con un "Robin" huérfano que ya no se siembra.
  const robinViejo = await prisma.tutor.findUnique({ where: { slug: 'robin' } });
  const luckyExiste = await prisma.tutor.findUnique({ where: { slug: 'lucky' } });
  if (robinViejo && !luckyExiste) {
    await prisma.tutor.update({ where: { id: robinViejo.id }, data: { slug: 'lucky' } });
    console.log('   ↻  tutor robin renombrado a lucky (conserva su id)');
  }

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

  let lessonCount = 0;
  let exerciseCount = 0;

  for (const c of COURSES) {
    const publicado = !UNPUBLISHED_COURSES.has(c.slug);
    const course = await prisma.course.upsert({
      where: { slug: c.slug },
      update: { title: c.title, descriptionEs: c.descriptionEs, isPublished: publicado },
      create: {
        slug: c.slug,
        title: c.title,
        descriptionEs: c.descriptionEs,
        level: c.level,
        isPublished: publicado,
      },
    });

    for (const u of c.units) {
      const unit = await prisma.unit.upsert({
        where: { courseId_slug: { courseId: course.id, slug: u.slug } },
        update: {
          title: u.title,
          descriptionEs: u.descriptionEs,
          colorHex: u.colorHex,
          sortOrder: u.sortOrder,
          isPublished: true,
        },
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
        const data = {
          title: l.title,
          descriptionEs: l.descriptionEs ?? null,
          skill: l.skill,
          type: l.type ?? LessonType.STANDARD,
          estimatedMinutes: l.estimatedMinutes,
          xpReward: l.xpReward,
          sortOrder: l.sortOrder,
          isPublished: true,
        };

        const lesson = await prisma.lesson.upsert({
          where: { unitId_slug: { unitId: unit.id, slug: l.slug } },
          update: data,
          create: { unitId: unit.id, slug: l.slug, ...data },
        });
        lessonCount++;

        // Los ejercicios no tienen slug: se reemplazan en bloque para que el
        // seed siga siendo idempotente. Una lección de conversación no lleva
        // ninguno a propósito: la da el tutor.
        if (l.exercises.length > 0) {
          await prisma.exercise.deleteMany({ where: { lessonId: lesson.id } });
          for (const e of l.exercises) {
            await prisma.exercise.create({
              data: { lessonId: lesson.id, ...e } as Prisma.ExerciseUncheckedCreateInput,
            });
          }
          exerciseCount += l.exercises.length;
        }
      }
    }
  }
  console.log(
    `   ✅ ${COURSES.length} cursos · ${lessonCount} lecciones · ${exerciseCount} ejercicios`,
  );

  // ---------------------------------------------------------------------------
  // La expedición: mundos, niveles y subniveles.
  //
  // Va después del catálogo porque los subniveles apuntan a sus lecciones por
  // `unidad/leccion`, y esas lecciones se acaban de sembrar arriba.
  // ---------------------------------------------------------------------------

  const lecciones = new Map(
    (
      await prisma.lesson.findMany({ select: { id: true, slug: true, unit: { select: { slug: true } } } })
    ).map((l) => [`${l.unit.slug}/${l.slug}`, l.id]),
  );

  let niveles = 0;
  let subniveles = 0;
  const huerfanas: string[] = [];

  for (const w of WORLDS) {
    const world = await prisma.world.upsert({
      where: { slug: w.slug },
      update: {
        order: w.order,
        name: w.name,
        descriptionEs: w.descriptionEs,
        cefr: w.cefr,
        colorHex: w.colorHex,
        emoji: w.emoji,
        isPublished: PUBLISHED_WORLDS.has(w.slug),
      },
      create: {
        slug: w.slug,
        order: w.order,
        name: w.name,
        descriptionEs: w.descriptionEs,
        cefr: w.cefr,
        colorHex: w.colorHex,
        emoji: w.emoji,
        isPublished: PUBLISHED_WORLDS.has(w.slug),
      },
    });

    for (const l of w.levels) {
      const datos = {
        order: l.order,
        title: l.title,
        topicEs: l.topicEs,
        isBoss: l.isBoss ?? false,
        isPublished: true,
      };
      const level = await prisma.level.upsert({
        where: { worldId_slug: { worldId: world.id, slug: l.slug } },
        update: datos,
        create: { worldId: world.id, slug: l.slug, ...datos },
      });
      niveles++;

      for (const s of l.sublevels) {
        // Una referencia rota a una lección se avisa en vez de sembrarse en
        // silencio: el subnivel quedaría vacío para siempre sin que nadie
        // se enterara.
        let lessonId: string | null = null;
        if (s.lesson) {
          lessonId = lecciones.get(s.lesson) ?? null;
          if (!lessonId) huerfanas.push(`${w.slug}/${l.slug} → ${s.lesson}`);
        }

        await prisma.sublevel.upsert({
          where: { levelId_order: { levelId: level.id, order: s.order } },
          update: { kind: s.kind, lessonId },
          create: { levelId: level.id, order: s.order, kind: s.kind, lessonId },
        });
        subniveles++;
      }
    }
  }

  const conContenido = await prisma.sublevel.count({ where: { lessonId: { not: null } } });
  console.log(
    `   ✅ ${WORLDS.length} mundos · ${niveles} niveles · ${subniveles} subniveles (${conContenido} con contenido)`,
  );
  for (const h of huerfanas) console.log(`   ⚠️  lección no encontrada: ${h}`);

  // Vincular la unidad de saludos con intereses de conversación cotidiana.
  const greetings = await prisma.lesson.findFirst({ where: { slug: 'meet-lucky' } });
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
