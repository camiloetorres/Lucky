'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, use, useCallback, useEffect, useRef, useState } from 'react';
import { ExerciseView } from '../../../components/exercises/Exercise';
import type { ExerciseAnswer } from '../../../components/exercises/types';
import {
  api,
  ApiError,
  isLoggedIn,
  type ExerciseResult,
  type Lesson,
  type LessonResult,
} from '../../../lib/api';

/**
 * El reproductor de una lección: ejercicios uno a uno, con corrección
 * inmediata y cierre con estrellas y XP.
 *
 * La corrección se hace en el cliente porque el contenido ya trae la solución
 * (ver el comentario de LessonsService). El servidor recibe el resultado y es
 * quien decide estrellas, XP, racha y cuándo toca repasar.
 */
export default function LeccionPage({ params }: { params: Promise<{ lessonId: string }> }) {
  // useSearchParams obliga a un límite de Suspense en el App Router.
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center">
          <p className="opacity-60">Cargando la lección…</p>
        </main>
      }
    >
      <Leccion params={params} />
    </Suspense>
  );
}

function Leccion({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = use(params);
  const router = useRouter();
  // Cuando la lección se abre desde el mapa, el resultado también va al
  // subnivel: es lo que mueve las estrellas y abre el siguiente.
  const sublevelId = useSearchParams().get('sub');
  // Se vuelve a donde se vino: al mapa si la lección se abrió desde ahí.
  const volver = () => router.push(sublevelId ? '/mapa' : '/inicio');

  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<ExerciseResult[]>([]);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [result, setResult] = useState<LessonResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const startedAt = useRef(Date.now());

  useEffect(() => {
    if (!isLoggedIn()) {
      router.replace('/entrar');
      return;
    }

    api.lessons
      .get(lessonId)
      .then(setLesson)
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 401) {
          router.replace('/entrar');
          return;
        }
        setError(err instanceof Error ? err.message : 'No pude abrir la lección');
      });
  }, [lessonId, router]);

  const exercise = lesson?.exercises[index];
  const total = lesson?.exercises.length ?? 0;

  /** Guarda la respuesta y muestra el resultado antes de pasar al siguiente. */
  const answer = useCallback(
    (given: ExerciseAnswer) => {
      if (!exercise || feedback) return;

      setResults((prev) => [
        ...prev,
        {
          exerciseId: exercise.id,
          isCorrect: given.isCorrect,
          response: given.response,
          responseMs: Date.now() - startedAt.current,
        },
      ]);
      setFeedback(given.isCorrect ? 'correct' : 'wrong');
    },
    [exercise, feedback],
  );

  /** Avanza al siguiente ejercicio, o cierra la lección si era el último. */
  async function next() {
    setFeedback(null);

    if (index + 1 < total) {
      setIndex((i) => i + 1);
      startedAt.current = Date.now();
      return;
    }

    setBusy(true);
    try {
      const guardado = await api.lessons.complete(lessonId, results);
      setResult(guardado);

      // El subnivel se marca después: si fallara, la lección ya quedó
      // guardada y el usuario no pierde lo que acaba de hacer.
      if (sublevelId) {
        const aciertos = results.filter((r) => r.isCorrect).length;
        const precision = results.length === 0 ? 0 : aciertos / results.length;
        await api.game.complete(sublevelId, precision).catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pude guardar tu resultado');
    } finally {
      setBusy(false);
    }
  }

  if (error) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-5 text-center">
        <p className="text-red-600">{error}</p>
        <button
          type="button"
          onClick={volver}
          className="rounded-full bg-sled px-6 py-3 font-semibold text-white"
        >
          Volver
        </button>
      </main>
    );
  }

  if (result) return <Finished result={result} lesson={lesson} onDone={volver} fromMap={sublevelId !== null} />;

  // Una lección sin ejercicios sembrados abre igual que cualquier otra: sin
  // este caso aparte se quedaría en "Cargando…" para siempre.
  if (lesson && total === 0) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-5 text-center">
        <p className="text-lg font-semibold">{lesson.title}</p>
        <p className="opacity-70">
          Todavía estamos preparando los ejercicios de esta lección. Vuelve
          pronto — mientras tanto, habla con tu tutor.
        </p>
        <button
          type="button"
          onClick={volver}
          className="rounded-full bg-sled px-6 py-3 font-semibold text-white"
        >
          Volver
        </button>
      </main>
    );
  }

  if (!lesson || !exercise) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="opacity-60">Cargando la lección…</p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-6 px-5 py-6">
      <header className="flex items-center gap-4">
        <button
          type="button"
          onClick={volver}
          aria-label="Salir de la lección"
          className="text-2xl opacity-40 hover:opacity-70"
        >
          ✕
        </button>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
          <div
            className="h-full rounded-full bg-ice transition-all duration-300"
            style={{ width: `${((index + (feedback ? 1 : 0)) / total) * 100}%` }}
          />
        </div>
        <span className="text-sm tabular-nums opacity-50">
          {index + 1}/{total}
        </span>
      </header>

      <div>
        <p className="text-xl font-semibold text-balance">{exercise.promptEs}</p>
        {exercise.hintEs && !feedback && (
          <p className="mt-1 text-sm opacity-50">{exercise.hintEs}</p>
        )}
      </div>

      <ExerciseView exercise={exercise} onAnswer={answer} disabled={feedback !== null} />

      {/* La corrección aparece encima del contenido, como una barra: el
          usuario no tiene que buscar si acertó. */}
      {feedback && (
        <div
          role="status"
          className={`sticky bottom-0 -mx-5 flex items-center justify-between gap-4 px-5 py-5 ${
            feedback === 'correct'
              ? 'bg-ice/15 text-sled-dark dark:text-ice'
              : 'bg-red-500/10 text-red-700 dark:text-red-400'
          }`}
        >
          <div>
            <p className="text-lg font-bold">
              {feedback === 'correct' ? '¡Correcto!' : 'No era esa'}
            </p>
            {feedback === 'wrong' && <Solution content={exercise.content} type={exercise.type} />}
          </div>

          <button
            type="button"
            onClick={() => void next()}
            disabled={busy}
            className="rounded-full bg-sled px-8 py-3 font-semibold text-white disabled:opacity-50"
          >
            {busy ? 'Guardando…' : index + 1 < total ? 'Seguir' : 'Terminar'}
          </button>
        </div>
      )}
    </main>
  );
}

/** La respuesta buena, para que el fallo enseñe algo. */
function Solution({ content, type }: { content: unknown; type: string }) {
  const c = content && typeof content === 'object' ? (content as Record<string, unknown>) : null;
  if (!c) return null;

  let answer: string | null = null;

  if (type === 'MULTIPLE_CHOICE' && Array.isArray(c.options)) {
    const option = (c.options as Array<Record<string, unknown>>).find((o) => o.id === c.correct);
    answer = typeof option?.text === 'string' ? option.text : null;
  } else if (Array.isArray(c.answers)) {
    answer = String(c.answers[0]);
  } else if (typeof c.answer === 'string') {
    answer = c.answer;
  } else if (typeof c.sentence === 'string' && type === 'ORDER_WORDS') {
    answer = c.sentence;
  } else if (typeof c.targetText === 'string') {
    answer = c.targetText;
  }

  return answer ? <p className="text-sm opacity-80">La respuesta era: {answer}</p> : null;
}

function Finished({
  result,
  lesson,
  onDone,
  fromMap,
}: {
  result: LessonResult;
  lesson: Lesson | null;
  onDone: () => void;
  fromMap: boolean;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-6 px-5 text-center">
      <div className="flex gap-2 text-5xl" aria-label={`${result.stars} de 3 estrellas`}>
        {[1, 2, 3].map((star) => (
          <span key={star} className={star <= result.stars ? '' : 'opacity-20'} aria-hidden>
            ⭐
          </span>
        ))}
      </div>

      <div>
        <h1 className="text-3xl font-bold">
          {result.stars === 3 ? '¡Perfecto!' : result.stars >= 2 ? '¡Bien hecho!' : 'Terminaste'}
        </h1>
        {lesson && <p className="mt-1 opacity-60">{lesson.title}</p>}
      </div>

      <dl className="grid w-full grid-cols-3 gap-3">
        <Stat label="Aciertos" value={`${result.score}%`} />
        <Stat label="XP" value={`+${result.xpEarned}`} />
        <Stat label="Racha" value={`${result.streak}`} />
      </dl>

      {result.streakExtended && result.streak > 1 && (
        <p className="text-sm font-medium text-sled">
          🔥 {result.streak} días seguidos. No la rompas mañana.
        </p>
      )}

      {result.nextReviewAt && (
        <p className="text-sm opacity-50">
          Te lo volveré a poner el {new Date(result.nextReviewAt).toLocaleDateString('es')} para
          que no se te olvide.
        </p>
      )}

      <button
        type="button"
        onClick={onDone}
        className="w-full rounded-full bg-sled px-6 py-4 text-lg font-semibold text-white transition hover:bg-sled-dark"
      >
        {fromMap ? 'Volver al mapa' : 'Volver a mi plan'}
      </button>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-black/10 p-3 dark:border-white/15">
      <dt className="text-xs opacity-50">{label}</dt>
      <dd className="text-2xl font-bold text-ice-deep">{value}</dd>
    </div>
  );
}
