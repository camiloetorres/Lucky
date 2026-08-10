'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { LearningPath } from '../../components/LearningPath';
import { TutorAvatar } from '../../components/TutorAvatar';
import {
  api,
  ApiError,
  isLoggedIn,
  type Me,
  type PathUnit,
  type SavedPlan,
} from '../../lib/api';

/**
 * La pantalla principal de quien ya tiene cuenta.
 *
 * Manda la semana en curso, no el catálogo completo: el usuario abre la app
 * con 15 minutos y necesita saber qué toca hoy, no navegar por un temario.
 */
export default function InicioPage() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [plan, setPlan] = useState<SavedPlan | null>(null);
  const [path, setPath] = useState<PathUnit[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [profile, activePlan, learningPath] = await Promise.all([
        api.users.me(),
        api.studyPlan.active().catch(() => null),
        // La ruta es opcional: sin curso publicado para su nivel, no hay.
        api.lessons.path().catch(() => []),
      ]);
      setMe(profile);
      setPlan(activePlan);
      setPath(learningPath);
    } catch (err) {
      // Un 401 aquí significa que ni el refresh sirvió: toca volver a entrar.
      if (err instanceof ApiError && err.status === 401) {
        router.replace('/entrar');
        return;
      }
      setError(err instanceof Error ? err.message : 'No pude cargar tu plan');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (!isLoggedIn()) {
      router.replace('/entrar');
      return;
    }
    void load();
  }, [router, load]);

  /** Marca una clase como hecha sin recargar toda la pantalla. */
  async function toggleItem(itemId: string, done: boolean) {
    if (!plan) return;

    // Optimista: el usuario ve el cambio al instante y el progreso se recalcula.
    const next = {
      ...plan,
      weeksBreakdown: plan.weeksBreakdown.map((week) => ({
        ...week,
        items: week.items.map((item) =>
          item.id === itemId ? { ...item, status: done ? 'DONE' : 'PENDING' } : item,
        ),
      })),
    };
    const total = next.weeksBreakdown.reduce((a, w) => a + w.items.length, 0);
    const doneCount = next.weeksBreakdown.reduce(
      (a, w) => a + w.items.filter((i) => i.status === 'DONE').length,
      0,
    );
    setPlan({
      ...next,
      progress: {
        total,
        done: doneCount,
        percent: total === 0 ? 0 : Math.round((doneCount / total) * 100),
      },
    });

    try {
      await api.studyPlan.setItemStatus(itemId, done ? 'DONE' : 'PENDING');
    } catch {
      // Si el servidor lo rechaza, se recarga el estado real.
      void load();
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="opacity-60">Cargando tu plan…</p>
      </main>
    );
  }

  if (error || !me) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-5 text-center">
        <p className="text-red-600">{error ?? 'No pude cargar tu cuenta'}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-full bg-sled px-6 py-3 font-semibold text-white"
        >
          Reintentar
        </button>
      </main>
    );
  }

  // La semana en curso: la primera que tenga algo sin hacer.
  const currentWeek =
    plan?.weeksBreakdown.find((week) =>
      week.items.some((item) => item.status !== 'DONE'),
    ) ?? plan?.weeksBreakdown[0];

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-6 px-5 py-8">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-2xl font-bold">
            {me.name ? `Hola, ${me.name}` : 'Hola'}
          </p>
          <p className="text-sm opacity-60">
            Nivel {me.currentLevel} · {me.dailyMinutesGoal} min al día
          </p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await api.auth.signOut();
            router.replace('/');
          }}
          className="text-sm opacity-50 underline"
        >
          Salir
        </button>
      </header>

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Racha" value={`${me.streak.current}`} suffix="días" />
        <Stat label="XP" value={`${me.totalXp}`} />
        {me.exam.target !== 'NONE' && me.exam.weeksLeft !== null ? (
          <Stat label="Para tu examen" value={`${me.exam.weeksLeft}`} suffix="sem" />
        ) : (
          <Stat label="Nivel" value={me.currentLevel} />
        )}
      </div>

      {me.exam.target !== 'NONE' && (
        <p className="rounded-xl bg-sky-top px-4 py-3 text-sm">
          <span className="font-semibold">{EXAM_LABEL[me.exam.target] ?? me.exam.target}</span>
          {me.exam.targetBand && ` · meta banda ${me.exam.targetBand}`}
          {me.exam.date && ` · ${me.exam.date.slice(0, 10)}`}
        </p>
      )}

      {/* Hablar es lo que de verdad sube la banda de speaking, y es lo único
          que funciona sin contenido sembrado. Va lo primero. */}
      <div className="flex flex-col gap-2">
        <Link
          href="/hablar"
          className="flex items-center gap-4 rounded-2xl bg-sled px-5 py-4 text-white transition hover:bg-sled-dark"
        >
          {me.tutor && (
            <TutorAvatar
              avatarKey={me.tutor.avatarKey ?? 'default'}
              name={me.tutor.name}
              size={56}
              className="shrink-0"
            />
          )}
          <span>
            <span className="block text-lg font-semibold">
              Hablar con {me.tutor?.name ?? 'tu tutor'}
            </span>
            <span className="block text-sm opacity-80">
              {me.dailyMinutesGoal} minutos de conversación, con correcciones
            </span>
          </span>
        </Link>

        <Link
          href="/mapa"
          className="flex items-center gap-4 rounded-2xl border border-ice bg-sky-top px-5 py-4 transition hover:border-sled dark:bg-white/5"
        >
          <span className="text-3xl" aria-hidden>
            🗺
          </span>
          <span>
            <span className="block text-lg font-semibold">La Expedición de Lucky</span>
            <span className="block text-sm opacity-70">
              Seis mundos, de La Cabaña a La Aurora Boreal
            </span>
          </span>
        </Link>

        <Link href="/tutores" className="self-end text-sm opacity-50 underline">
          Cambiar de tutor o de acento
        </Link>
      </div>

      {plan && currentWeek ? (
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-semibold">Semana {currentWeek.weekNumber}</h2>
            <span className="text-sm opacity-60">
              {plan.progress.done}/{plan.progress.total} clases
            </span>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
            <div
              className="h-full rounded-full bg-ice transition-all"
              style={{ width: `${plan.progress.percent}%` }}
            />
          </div>

          {themeFor(plan, currentWeek.weekNumber) && (
            <p className="text-sm opacity-70">{themeFor(plan, currentWeek.weekNumber)}</p>
          )}

          {/* La clase se abre pulsándola: la da el tutor. La casilla queda
              aparte para marcarla a mano si la estudiaste por tu cuenta. */}
          {currentWeek.items.map((item) => {
            const done = item.status === 'DONE';
            const started = item.status === 'IN_PROGRESS';

            return (
              <div
                key={item.id}
                className={`flex gap-3 rounded-xl border p-4 transition ${
                  done
                    ? 'border-ice/40 bg-sky-top/50 dark:bg-white/5'
                    : 'border-black/10 hover:border-sled dark:border-white/15'
                }`}
              >
                <input
                  type="checkbox"
                  checked={done}
                  onChange={(event) => void toggleItem(item.id, event.target.checked)}
                  aria-label={`Marcar "${item.titleEs}" como hecha`}
                  className="mt-1 h-5 w-5 shrink-0 accent-ice"
                />

                <Link href={`/clase/${item.id}`} className="flex-1 text-left">
                  <span className={`block font-semibold ${done ? 'line-through opacity-50' : ''}`}>
                    {item.titleEs}
                  </span>
                  <span className="mt-0.5 block text-sm opacity-60">
                    {KIND_LABEL[item.kind] ?? item.kind} · {item.estimatedMinutes} min
                    {started && ' · empezada'}
                  </span>
                  {!done && (
                    <>
                      <span className="mt-1 block text-sm opacity-70">{item.descriptionEs}</span>
                      <span className="mt-2 inline-block text-sm font-semibold text-sled">
                        {started ? 'Retomar clase →' : 'Empezar clase →'}
                      </span>
                    </>
                  )}
                </Link>
              </div>
            );
          })}

          <details className="mt-2">
            <summary className="cursor-pointer text-sm font-medium opacity-60">
              Ver el plan completo ({plan.weeks} semanas)
            </summary>
            <ol className="mt-3 flex flex-col gap-1.5">
              {plan.weekThemes.map((week) => (
                <li key={week.weekNumber} className="flex gap-3 text-sm">
                  <span className="w-16 shrink-0 opacity-50">Sem {week.weekNumber}</span>
                  <span className="opacity-80">{week.themeEs}</span>
                </li>
              ))}
            </ol>
          </details>
        </section>
      ) : (
        <section className="rounded-2xl border border-black/10 p-6 text-center dark:border-white/15">
          <p className="opacity-70">Todavía no tienes un plan guardado.</p>
          <Link
            href="/tutor"
            className="mt-4 inline-block rounded-full bg-sled px-6 py-3 font-semibold text-white"
          >
            Que Lucky me haga uno
          </Link>
        </section>
      )}

      <LearningPath units={path} />
    </main>
  );
}

function Stat({
  label,
  value,
  suffix,
}: {
  label: string;
  value: string;
  suffix?: string;
}) {
  return (
    <div className="rounded-xl border border-black/10 p-3 text-center dark:border-white/15">
      <p className="text-xs opacity-50">{label}</p>
      <p className="text-2xl font-bold text-ice-deep">
        {value}
        {suffix && <span className="ml-1 text-sm font-medium opacity-60">{suffix}</span>}
      </p>
    </div>
  );
}

function themeFor(plan: SavedPlan, weekNumber: number): string | null {
  return plan.weekThemes.find((w) => w.weekNumber === weekNumber)?.themeEs ?? null;
}

const EXAM_LABEL: Record<string, string> = {
  IELTS_GENERAL: 'IELTS General Training',
  IELTS_ACADEMIC: 'IELTS Academic',
  CELPIP_GENERAL: 'CELPIP-General',
};

const KIND_LABEL: Record<string, string> = {
  VOCABULARY: 'Vocabulario',
  GRAMMAR: 'Gramática',
  SPEAKING: 'Speaking',
  LISTENING: 'Listening',
  READING: 'Reading',
  WRITING: 'Writing',
  EXAM_DRILL: 'Técnica de examen',
  MOCK_EXAM: 'Simulacro',
};
