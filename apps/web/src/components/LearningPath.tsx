'use client';

import Link from 'next/link';
import type { PathUnit } from '../lib/api';

/**
 * La ruta de aprendizaje: unidades del curso con sus lecciones.
 *
 * Va debajo del plan de la semana, no encima: el plan es lo que el tutor
 * diseñó para este usuario, y la ruta es el temario del curso. Si hubiera
 * dos listas compitiendo arriba, el usuario no sabría cuál seguir.
 */
export function LearningPath({ units }: { units: PathUnit[] }) {
  const withLessons = units.filter((unit) => unit.lessons.length > 0);
  if (withLessons.length === 0) return null;

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold">Tu curso</h2>
        <p className="text-sm opacity-60">
          Ejercicios para practicar por tu cuenta, con repaso automático.
        </p>
      </div>

      {withLessons.map((unit) => (
        <div key={unit.unitId} className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: unit.colorHex }}
              aria-hidden
            />
            <h3 className="font-semibold">{unit.title}</h3>
            {unit.status === 'LOCKED' && (
              <span className="text-xs opacity-50" aria-label="bloqueada">
                🔒
              </span>
            )}
          </div>

          {unit.lessons.map((lesson) => {
            const locked = lesson.status === 'LOCKED';
            const done = lesson.status === 'COMPLETED';

            const inner = (
              <>
                <span className="flex-1">
                  <span className={`block font-medium ${done ? 'opacity-60' : ''}`}>
                    {lesson.title}
                  </span>
                  <span className="mt-0.5 block text-sm opacity-50">
                    {SKILL_LABEL[lesson.skill] ?? lesson.skill} · {lesson.estimatedMinutes} min ·{' '}
                    {lesson.xpReward} XP
                  </span>
                </span>

                {done ? (
                  <span aria-label={`${lesson.stars} de 3 estrellas`} className="shrink-0">
                    {'⭐'.repeat(lesson.stars) || '✓'}
                  </span>
                ) : locked ? (
                  <span aria-hidden className="shrink-0 opacity-40">
                    🔒
                  </span>
                ) : (
                  <span className="shrink-0 text-sm font-semibold text-robin-600">Empezar →</span>
                )}
              </>
            );

            const className = `flex items-center gap-3 rounded-xl border p-4 transition ${
              locked
                ? 'border-black/10 opacity-50 dark:border-white/15'
                : 'border-black/10 hover:border-robin-500 dark:border-white/15'
            }`;

            // Una lección bloqueada no es un enlace: si lo fuera, pulsarla
            // llevaría a un 403 en vez de no hacer nada.
            if (locked) {
              return (
                <div key={lesson.lessonId} className={className}>
                  {inner}
                </div>
              );
            }

            // Las de conversación no tienen ejercicios: las da el tutor.
            const href =
              lesson.type === 'CONVERSATION'
                ? `/hablar?leccion=${lesson.lessonId}`
                : `/leccion/${lesson.lessonId}`;

            return (
              <Link key={lesson.lessonId} href={href} className={className}>
                {inner}
              </Link>
            );
          })}
        </div>
      ))}
    </section>
  );
}

const SKILL_LABEL: Record<string, string> = {
  GRAMMAR: 'Gramática',
  VOCABULARY: 'Vocabulario',
  LISTENING: 'Listening',
  SPEAKING: 'Speaking',
  READING: 'Reading',
  WRITING: 'Writing',
};
