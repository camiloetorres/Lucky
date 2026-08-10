import { ExerciseType, LessonType } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { COURSES, type ExerciseSeed } from './courses';

/**
 * El catálogo de contenido, revisado antes de llegar a la base.
 *
 * El `content` de un ejercicio es un Json sin tipar: si va mal formado, el
 * reproductor lo detecta y lo salta contándolo como acertado. Eso evita que el
 * usuario se atasque, pero también significa que un ejercicio roto se
 * publicaría en silencio y nadie se enteraría. Estos tests son ese aviso.
 */

const ALL = COURSES.flatMap((course) =>
  course.units.flatMap((unit) =>
    unit.lessons.flatMap((lesson) =>
      lesson.exercises.map((exercise) => ({
        // La ruta completa: si algo falla, el mensaje dice exactamente dónde.
        where: `${course.slug} › ${unit.slug} › ${lesson.slug} › #${exercise.sortOrder}`,
        exercise,
      })),
    ),
  ),
);

/** El content siempre es un objeto: los lectores del cliente lo asumen. */
function content(exercise: ExerciseSeed): Record<string, unknown> {
  expect(typeof exercise.content).toBe('object');
  return exercise.content as Record<string, unknown>;
}

describe('estructura del catálogo', () => {
  it('hay contenido en los tres niveles CEFR', () => {
    expect(new Set(COURSES.map((c) => c.level))).toEqual(new Set(['A1', 'B1', 'B2']));
  });

  it('no hay slugs de curso repetidos', () => {
    const slugs = COURSES.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('no hay slugs de unidad repetidos dentro de un curso', () => {
    for (const course of COURSES) {
      const slugs = course.units.map((u) => u.slug);
      expect(new Set(slugs).size, course.slug).toBe(slugs.length);
    }
  });

  it('no hay slugs de lección repetidos dentro de una unidad', () => {
    for (const course of COURSES) {
      for (const unit of course.units) {
        const slugs = unit.lessons.map((l) => l.slug);
        expect(new Set(slugs).size, `${course.slug}/${unit.slug}`).toBe(slugs.length);
      }
    }
  });

  it('cada lección tiene ejercicios, salvo las de conversación', () => {
    // Una lección normal sin ejercicios abre el reproductor vacío. Las de
    // conversación no llevan ninguno a propósito: las da el tutor.
    for (const course of COURSES) {
      for (const unit of course.units) {
        for (const lesson of unit.lessons) {
          const esperado = lesson.type === LessonType.CONVERSATION ? 0 : 1;
          expect(
            lesson.exercises.length >= esperado,
            `${course.slug}/${unit.slug}/${lesson.slug}`,
          ).toBe(true);
        }
      }
    }
  });

  it('los ejercicios de una lección van numerados sin huecos ni repeticiones', () => {
    for (const course of COURSES) {
      for (const unit of course.units) {
        for (const lesson of unit.lessons) {
          const orders = lesson.exercises.map((e) => e.sortOrder);
          expect(orders, `${course.slug}/${unit.slug}/${lesson.slug}`).toEqual(
            orders.map((_, i) => i + 1),
          );
        }
      }
    }
  });
});

describe('contenido de cada ejercicio', () => {
  it('el enunciado nunca está vacío', () => {
    for (const { where, exercise } of ALL) {
      expect(exercise.promptEs.trim().length, where).toBeGreaterThan(0);
    }
  });

  it('MULTIPLE_CHOICE: al menos dos opciones y la correcta existe', () => {
    for (const { where, exercise } of ALL) {
      if (exercise.type !== ExerciseType.MULTIPLE_CHOICE) continue;
      const c = content(exercise);
      const options = c.options as Array<{ id: string; text: string }>;

      expect(Array.isArray(options), where).toBe(true);
      expect(options.length, where).toBeGreaterThanOrEqual(2);
      expect(new Set(options.map((o) => o.id)).size, where).toBe(options.length);
      expect(
        options.some((o) => o.id === c.correct),
        `${where}: correct="${String(c.correct)}" no está entre las opciones`,
      ).toBe(true);
      for (const option of options) {
        expect(option.text.trim().length, where).toBeGreaterThan(0);
      }
    }
  });

  it('FILL_BLANK: la frase tiene el hueco y hay respuestas', () => {
    for (const { where, exercise } of ALL) {
      if (exercise.type !== ExerciseType.FILL_BLANK) continue;
      const c = content(exercise);

      expect(String(c.sentence), `${where}: falta el ___`).toContain('___');
      expect(Array.isArray(c.answers), where).toBe(true);
      expect((c.answers as string[]).length, where).toBeGreaterThan(0);
    }
  });

  it('MATCH_PAIRS: pares de dos, sin lados repetidos', () => {
    for (const { where, exercise } of ALL) {
      if (exercise.type !== ExerciseType.MATCH_PAIRS) continue;
      const pairs = content(exercise).pairs as string[][];

      expect(Array.isArray(pairs), where).toBe(true);
      expect(pairs.length, where).toBeGreaterThanOrEqual(2);
      for (const pair of pairs) expect(pair.length, where).toBe(2);

      // Un lado repetido hace el ejercicio irresoluble: dos opciones válidas
      // para el mismo hueco, y el emparejamiento se marca como fallo.
      const izquierdas = pairs.map((p) => p[0]);
      const derechas = pairs.map((p) => p[1]);
      expect(new Set(izquierdas).size, `${where}: izquierda repetida`).toBe(pairs.length);
      expect(new Set(derechas).size, `${where}: derecha repetida`).toBe(pairs.length);
    }
  });

  it('LISTEN_TYPE: hay algo que decir en voz alta', () => {
    for (const { where, exercise } of ALL) {
      if (exercise.type !== ExerciseType.LISTEN_TYPE) continue;
      const answer = content(exercise).answer;

      expect(typeof answer, where).toBe('string');
      expect(String(answer).trim().length, where).toBeGreaterThan(0);
    }
  });

  it('SPEAK: frase modelo y umbral alcanzable', () => {
    for (const { where, exercise } of ALL) {
      if (exercise.type !== ExerciseType.SPEAK) continue;
      const c = content(exercise);

      expect(String(c.targetText).trim().length, where).toBeGreaterThan(0);
      const accuracy = c.minAccuracy as number;
      expect(accuracy, where).toBeGreaterThan(0);
      // Por encima de 0.8 el reconocedor del navegador falla por su cuenta y
      // el usuario se lleva la culpa.
      expect(accuracy, `${where}: umbral demasiado exigente`).toBeLessThanOrEqual(0.8);
    }
  });

  it('ORDER_WORDS: la frase tiene al menos tres palabras', () => {
    for (const { where, exercise } of ALL) {
      if (exercise.type !== ExerciseType.ORDER_WORDS) continue;
      const words = String(content(exercise).sentence).trim().split(/\s+/);

      expect(words.length, `${where}: no hay nada que ordenar`).toBeGreaterThanOrEqual(3);
      // Con una palabra repetida hay dos órdenes correctos y solo se acepta uno.
      expect(new Set(words).size, `${where}: palabra repetida`).toBe(words.length);
    }
  });

  it('TRANSLATE: hay al menos una respuesta válida', () => {
    for (const { where, exercise } of ALL) {
      if (exercise.type !== ExerciseType.TRANSLATE) continue;
      const answers = content(exercise).answers as string[];

      expect(Array.isArray(answers), where).toBe(true);
      expect(answers.length, where).toBeGreaterThan(0);
      for (const answer of answers) expect(answer.trim().length, where).toBeGreaterThan(0);
    }
  });
});

describe('las 4 partes del IELTS', () => {
  const unidades = COURSES.flatMap((c) => c.units).filter((u) => u.slug.startsWith('ielts-'));

  it('hay una unidad de IELTS en B1 y otra en B2', () => {
    expect(unidades.map((u) => u.slug).sort()).toEqual(['ielts-b1', 'ielts-b2']);
  });

  it('cada unidad de IELTS cubre las cuatro destrezas del examen', () => {
    for (const unidad of unidades) {
      expect(unidad.lessons.map((l) => l.skill).sort(), unidad.slug).toEqual([
        'LISTENING',
        'READING',
        'SPEAKING',
        'WRITING',
      ]);
    }
  });

  it('el Listening se practica escuchando, no leyendo', () => {
    for (const unidad of unidades) {
      const listening = unidad.lessons.find((l) => l.skill === 'LISTENING')!;
      const audibles = listening.exercises.filter((e) => e.type === ExerciseType.LISTEN_TYPE);
      expect(audibles.length, `${unidad.slug}: Listening sin ejercicios de audio`).toBeGreaterThan(
        1,
      );
    }
  });

  it('el Speaking se practica hablando', () => {
    for (const unidad of unidades) {
      const speaking = unidad.lessons.find((l) => l.skill === 'SPEAKING')!;
      const hablados = speaking.exercises.filter((e) => e.type === ExerciseType.SPEAK);
      expect(hablados.length, `${unidad.slug}: Speaking sin ejercicios de voz`).toBeGreaterThan(0);
    }
  });
});
