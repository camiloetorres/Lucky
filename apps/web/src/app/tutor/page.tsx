'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PlacementQuiz } from '../../components/PlacementQuiz';
import { PlanSavedCard } from '../../components/PlanSavedCard';
import { SavePlanCard } from '../../components/SavePlanCard';
import { Transcript, type Turn } from '../../components/Transcript';
import { VoiceButton } from '../../components/VoiceButton';
import { useVoice, type VoiceAccent } from '../../hooks/useVoice';
import {
  api,
  ensureSession,
  isLoggedIn,
  type InterviewProfile,
  type PlacementResult,
  type PlanPreview,
  type RegisterResult,
  type SpeakingScore,
  type TutorInfo,
} from '../../lib/api';

/**
 * El onboarding entero, conducido por el tutor hablando:
 *
 *   entrevista (español) → test adaptativo → prueba oral (inglés) → plan
 *
 * Todo corre sobre la sesión anónima. La cuenta se pide al final, cuando el
 * usuario ya tiene su programa delante y hay algo que valga la pena guardar.
 */
type Stage = 'boot' | 'interview' | 'test' | 'speaking' | 'plan';

const DEFAULT_TUTOR: TutorInfo = { name: 'Robin', slug: 'robin', accent: 'american' };

export default function TutorPage() {
  const router = useRouter();
  const voice = useVoice();

  const [stage, setStage] = useState<Stage>('boot');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [tutor, setTutor] = useState<TutorInfo>(DEFAULT_TUTOR);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [turns, setTurns] = useState<Turn[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [profile, setProfile] = useState<InterviewProfile['profile'] | null>(null);
  const [placement, setPlacement] = useState<PlacementResult | null>(null);
  const [score, setScore] = useState<SpeakingScore | null>(null);
  const [plan, setPlan] = useState<PlanPreview | null>(null);
  const [saved, setSaved] = useState<RegisterResult | null>(null);

  const [typed, setTyped] = useState('');
  const started = useRef(false);

  /** El idioma cambia con la fase: la entrevista va en español, la prueba en inglés. */
  const lang: 'es' | 'en' = stage === 'speaking' ? 'en' : 'es';

  const say = useCallback(
    (text: string, accent: VoiceAccent) => {
      void voice.speak(text, stage === 'speaking' ? 'en' : 'es', accent);
    },
    [voice, stage],
  );

  // --- Arranque: sesión anónima + primer mensaje del tutor ------------------
  useEffect(() => {
    if (started.current) return;
    started.current = true;

    // Quien ya tiene cuenta no debe volver a hacer el onboarding por entrar
    // aquí desde un enlace viejo o desde el historial del navegador.
    if (isLoggedIn()) {
      router.replace('/inicio');
      return;
    }

    (async () => {
      try {
        const id = await ensureSession();
        setSessionId(id);

        const res = await api.interview.start(id);
        setConversationId(res.conversationId);
        if (res.tutor) setTutor(res.tutor);

        setTurns(
          res.messages.map((m) => ({
            role: m.role === 'USER' ? 'user' : 'tutor',
            content: m.content,
          })),
        );
        setStage('interview');

        const last = res.messages.at(-1);
        if (last?.role === 'ASSISTANT') {
          void voice.speak(last.content, 'es', res.tutor?.accent ?? 'american');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No pude conectar con el tutor');
      }
    })();
    // Solo debe correr una vez: el guard `started` lo asegura.
  }, [voice, router]);

  // --- Envío de un turno ---------------------------------------------------
  const send = useCallback(
    async (content: string) => {
      const text = content.trim();
      if (!text || !conversationId || busy) return;

      setTyped('');
      setTurns((prev) => [...prev, { role: 'user', content: text }]);
      setBusy(true);
      setError(null);

      try {
        if (stage === 'interview') {
          const res = await api.interview.send(conversationId, text);
          setTurns((prev) => [...prev, { role: 'tutor', content: res.reply }]);
          void voice.speak(res.reply, 'es', tutor.accent);

          if (res.completed) {
            const finished = await api.interview.finish(conversationId);
            setProfile(finished.profile);
          }
        } else if (stage === 'speaking') {
          const res = await api.speaking.send(conversationId, text);
          setTurns((prev) => [...prev, { role: 'tutor', content: res.reply }]);
          void voice.speak(res.reply, 'en', tutor.accent);

          if (res.completed) {
            const result = await api.speaking.score(conversationId);
            setScore(result);
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'El tutor no respondió');
      } finally {
        setBusy(false);
      }
    },
    [conversationId, busy, stage, voice, tutor.accent],
  );

  /** Micro: escucha y, si algo se entendió, lo manda directo. */
  const handleVoice = useCallback(async () => {
    const heard = await voice.listen(lang);
    if (heard) void send(heard);
  }, [voice, lang, send]);

  // --- Transiciones --------------------------------------------------------
  async function startSpeaking() {
    if (!sessionId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.speaking.start(sessionId, tutor.slug);
      setConversationId(res.conversationId);
      setTurns([{ role: 'tutor', content: res.prompt }]);
      setStage('speaking');
      void voice.speak(res.prompt, 'en', tutor.accent);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pude abrir la prueba oral');
    } finally {
      setBusy(false);
    }
  }

  async function buildPlan() {
    if (!sessionId) return;
    setStage('plan');
    setBusy(true);
    setError(null);
    try {
      const preview = await api.studyPlan.preview(sessionId);
      setPlan(preview);
      void voice.speak(preview.summaryEs, 'es', tutor.accent);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pude generar tu plan');
    } finally {
      setBusy(false);
    }
  }

  // --- Render --------------------------------------------------------------
  const conversational = stage === 'interview' || stage === 'speaking';

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-6 px-5 py-8">
      <Header stage={stage} tutor={tutor} />

      {error && (
        <p role="alert" className="rounded-xl bg-red-500/10 p-4 text-sm text-red-600">
          {error}
        </p>
      )}
      {voice.error && (
        <p role="alert" className="rounded-xl bg-amber-500/10 p-4 text-sm text-amber-700">
          {voice.error}{' '}
          <button type="button" onClick={voice.clearError} className="underline">
            entendido
          </button>
        </p>
      )}

      {stage === 'boot' && <p className="text-center opacity-60">Despertando a {tutor.name}…</p>}

      {conversational && (
        <>
          <Transcript
            turns={turns}
            partial={voice.partial}
            thinking={busy}
            tutorName={tutor.name}
          />

          {/* Cuando la fase termina, el micrófono deja paso al siguiente paso. */}
          {profile && stage === 'interview' ? (
            <ProfileCard
              profile={profile}
              onContinue={() => setStage('test')}
              disabled={busy}
            />
          ) : score && stage === 'speaking' ? (
            <ScoreCard score={score} onContinue={() => void buildPlan()} disabled={busy} />
          ) : (
            <div className="sticky bottom-0 flex flex-col items-center gap-4 bg-[var(--background)] pt-4 pb-2">
              <VoiceButton
                status={voice.status}
                disabled={busy || !voice.supported.listen}
                onPress={() => void handleVoice()}
                onStop={voice.stop}
              />

              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void send(typed);
                }}
                className="flex w-full gap-2"
              >
                <input
                  value={typed}
                  onChange={(event) => setTyped(event.target.value)}
                  placeholder={
                    voice.supported.listen
                      ? '…o escríbelo aquí'
                      : 'Tu navegador no puede escuchar: escribe aquí'
                  }
                  aria-label="Escribe tu respuesta"
                  className="flex-1 rounded-full border border-black/10 px-5 py-3 outline-none focus:border-robin-500 dark:border-white/15 dark:bg-white/5"
                />
                <button
                  type="submit"
                  disabled={busy || !typed.trim()}
                  className="rounded-full bg-robin-500 px-6 py-3 font-semibold text-white disabled:opacity-40"
                >
                  Enviar
                </button>
              </form>
            </div>
          )}
        </>
      )}

      {stage === 'test' &&
        (placement ? (
          <LevelCard
            placement={placement}
            onContinue={() => void startSpeaking()}
            disabled={busy}
          />
        ) : (
          sessionId && <PlacementQuiz sessionId={sessionId} onFinished={setPlacement} />
        ))}

      {stage === 'plan' &&
        (plan ? (
          saved ? (
            <PlanSavedCard result={saved} plan={plan} tutorName={tutor.name} />
          ) : (
            <>
              <PlanView plan={plan} tutorName={tutor.name} />
              {sessionId && (
                <SavePlanCard
                  sessionId={sessionId}
                  plan={plan}
                  suggestedName={profile?.userName ?? null}
                  onSaved={(result) => {
                    setSaved(result);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              )}
            </>
          )
        ) : (
          <PlanLoading tutorName={tutor.name} />
        ))}
    </main>
  );
}

// -----------------------------------------------------------------------------

const STAGE_LABEL: Record<Stage, string> = {
  boot: 'Conectando',
  interview: 'Paso 1 de 4 · Conociéndote',
  test: 'Paso 2 de 4 · Midiendo tu nivel',
  speaking: 'Paso 3 de 4 · Prueba oral',
  plan: 'Paso 4 de 4 · Tu programa',
};

function Header({ stage, tutor }: { stage: Stage; tutor: TutorInfo }) {
  return (
    <header className="flex items-center gap-3">
      <span className="text-3xl" aria-hidden>
        🐦
      </span>
      <div>
        <p className="font-semibold">{tutor.name}</p>
        <p className="text-sm opacity-60">{STAGE_LABEL[stage]}</p>
      </div>
    </header>
  );
}

/**
 * Diseñar el plan tarda cerca de minuto y medio. Sin nada que mirar, ese
 * tiempo se siente como que la app se colgó, así que se va contando lo que el
 * tutor está haciendo de verdad, en el orden en que lo hace.
 */
function PlanLoading({ tutorName }: { tutorName: string }) {
  const steps = [
    'Repasando lo que me contaste…',
    'Mirando en qué fallaste al hablar…',
    'Cruzando tu nivel con lo que pide el examen…',
    'Repartiendo las semanas hasta tu fecha…',
    'Escribiendo tus primeras clases…',
  ];

  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(
      () => setIndex((i) => Math.min(steps.length - 1, i + 1)),
      18_000,
    );
    return () => clearInterval(timer);
    // steps es constante; no debe reiniciar el intervalo.
  }, [steps.length]);

  return (
    <div className="flex flex-col items-center gap-5 py-12 text-center">
      <span className="animate-bounce text-5xl" aria-hidden>
        🐦
      </span>
      <p className="text-lg font-medium" aria-live="polite">
        {steps[index]}
      </p>
      <div className="flex gap-1.5">
        {steps.map((step, i) => (
          <span
            key={step}
            className={`h-1.5 w-8 rounded-full transition-colors ${
              i <= index ? 'bg-robin-500' : 'bg-black/10 dark:bg-white/15'
            }`}
          />
        ))}
      </div>
      <p className="text-sm opacity-50">
        {tutorName} está diseñando tu programa. Tarda un minuto largo — no cierres.
      </p>
    </div>
  );
}

function ProfileCard({
  profile,
  onContinue,
  disabled,
}: {
  profile: InterviewProfile['profile'];
  onContinue: () => void;
  disabled: boolean;
}) {
  return (
    <section className="rounded-2xl border border-robin-500/30 bg-robin-50/50 p-6 dark:bg-white/5">
      <h2 className="mb-3 text-lg font-semibold">
        {profile.userName ? `Esto es lo que entendí, ${profile.userName}` : 'Esto es lo que entendí'}
      </h2>
      <dl className="flex flex-col gap-2 text-sm">
        {profile.motivationEs && <Row label="Para qué lo necesitas" value={profile.motivationEs} />}
        {profile.examTarget !== 'NONE' && (
          <Row
            label="Examen"
            value={`${EXAM_LABEL[profile.examTarget] ?? profile.examTarget}${
              profile.targetBand ? ` · meta banda ${profile.targetBand}` : ''
            }${profile.examDate ? ` · ${profile.examDate.slice(0, 10)}` : ''}`}
          />
        )}
        {profile.dailyMinutesGoal && (
          <Row label="Tiempo al día" value={`${profile.dailyMinutesGoal} minutos`} />
        )}
        {profile.interests.length > 0 && (
          <Row label="Temas" value={profile.interests.map((i) => i.nameEs).join(', ')} />
        )}
      </dl>

      <button
        type="button"
        onClick={onContinue}
        disabled={disabled}
        className="mt-5 w-full rounded-full bg-robin-500 px-6 py-4 font-semibold text-white transition hover:bg-robin-600 disabled:opacity-40"
      >
        Ahora medimos tu nivel
      </button>
    </section>
  );
}

function LevelCard({
  placement,
  onContinue,
  disabled,
}: {
  placement: PlacementResult;
  onContinue: () => void;
  disabled: boolean;
}) {
  return (
    <section className="rounded-2xl border border-robin-500/30 bg-robin-50/50 p-6 text-center dark:bg-white/5">
      <p className="text-sm opacity-60">Tu nivel escrito</p>
      <p className="my-2 text-6xl font-bold text-robin-600">{placement.level}</p>
      <p className="text-sm opacity-70">
        Medido con {placement.questionCount} preguntas adaptadas a tus respuestas.
      </p>
      <p className="mt-4 text-sm opacity-70">
        Falta lo que de verdad cuesta: hablar. Vamos con una prueba oral corta, con el
        formato del IELTS.
      </p>

      <button
        type="button"
        onClick={onContinue}
        disabled={disabled}
        className="mt-5 w-full rounded-full bg-robin-500 px-6 py-4 font-semibold text-white transition hover:bg-robin-600 disabled:opacity-40"
      >
        Empezar la prueba oral
      </button>
    </section>
  );
}

function ScoreCard({
  score,
  onContinue,
  disabled,
}: {
  score: SpeakingScore;
  onContinue: () => void;
  disabled: boolean;
}) {
  const criteria: Array<[string, number]> = [
    ['Fluidez', score.bands.fluency],
    ['Vocabulario', score.bands.lexical],
    ['Gramática', score.bands.grammar],
    ['Pronunciación', score.bands.pronunciation],
  ];

  return (
    <section className="rounded-2xl border border-robin-500/30 bg-robin-50/50 p-6 dark:bg-white/5">
      <p className="text-center text-sm opacity-60">Tu banda de speaking (IELTS)</p>
      <p className="my-1 text-center text-6xl font-bold text-robin-600">
        {score.bands.overall}
      </p>
      <p className="mb-5 text-center text-sm opacity-60">Nivel final: {score.finalLevel}</p>

      <div className="flex flex-col gap-2">
        {criteria.map(([label, band]) => (
          <div key={label} className="flex items-center gap-3 text-sm">
            <span className="w-32 shrink-0 opacity-70">{label}</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
              <div
                className="h-full rounded-full bg-robin-500"
                style={{ width: `${(band / 9) * 100}%` }}
              />
            </div>
            <span className="w-8 text-right font-semibold tabular-nums">{band}</span>
          </div>
        ))}
      </div>

      <p className="mt-5 leading-relaxed">{score.feedbackEs}</p>

      <button
        type="button"
        onClick={onContinue}
        disabled={disabled}
        className="mt-5 w-full rounded-full bg-robin-500 px-6 py-4 font-semibold text-white transition hover:bg-robin-600 disabled:opacity-40"
      >
        Diseñar mi programa
      </button>
    </section>
  );
}

function PlanView({ plan, tutorName }: { plan: PlanPreview; tutorName: string }) {
  return (
    <section className="flex flex-col gap-6">
      <div className="rounded-2xl border border-robin-500/30 bg-robin-50/50 p-6 dark:bg-white/5">
        <p className="mb-3 text-sm font-semibold opacity-60">{tutorName} dice</p>
        <p className="leading-relaxed">{plan.summaryEs}</p>

        <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <Stat label="Ahora" value={plan.startLevel} />
          <Stat label="Meta" value={plan.targetLevel} />
          <Stat label="Duración" value={`${plan.weeks} sem`} />
          <Stat label="Ritmo" value={`${plan.hoursPerWeek} h/sem`} />
        </dl>
      </div>

      <h2 className="text-lg font-semibold">Tus primeras semanas, clase por clase</h2>

      {plan.weeksBreakdown.map((week) => (
        <div key={week.weekNumber} className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold opacity-60">
            Semana {week.weekNumber}
            {themeFor(plan, week.weekNumber) && ` · ${themeFor(plan, week.weekNumber)}`}
          </h3>
          {week.items.map((item, index) => (
            <article
              key={`${week.weekNumber}-${index}`}
              className="rounded-xl border border-black/10 p-4 dark:border-white/15"
            >
              <div className="mb-1 flex items-center gap-2 text-xs">
                <span className="rounded-full bg-robin-500/15 px-2 py-0.5 font-semibold text-robin-600">
                  {KIND_LABEL[item.kind] ?? item.kind}
                </span>
                <span className="opacity-50">{item.estimatedMinutes} min</span>
              </div>
              <h4 className="font-semibold">{item.titleEs}</h4>
              <p className="mt-1 text-sm opacity-70">{item.descriptionEs}</p>
              {item.focusPoints.length > 0 && (
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {item.focusPoints.map((point) => (
                    <li
                      key={point}
                      className="rounded-full bg-black/5 px-2 py-0.5 text-xs opacity-70 dark:bg-white/10"
                    >
                      {point}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      ))}

      {/* El resto del plan existe, pero en una línea por semana: detallar seis
          meses de golpe sería obsoleto antes de llegar. */}
      {plan.weekThemes.length > plan.detailedUntilWeek && (
        <div className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Y luego, hasta tu examen</h2>
          <ol className="flex flex-col gap-1.5">
            {plan.weekThemes
              .filter((w) => w.weekNumber > plan.detailedUntilWeek)
              .map((w) => (
                <li key={w.weekNumber} className="flex gap-3 text-sm">
                  <span className="w-16 shrink-0 opacity-50">Sem {w.weekNumber}</span>
                  <span className="opacity-80">{w.themeEs}</span>
                </li>
              ))}
          </ol>
          <p className="mt-2 text-xs opacity-50">
            Estas semanas se detallan cuando llegues: para entonces tu nivel habrá
            cambiado y el plan se ajusta.
          </p>
        </div>
      )}

    </section>
  );
}

/** El tema de una semana, si el tutor lo dio. */
function themeFor(plan: PlanPreview, weekNumber: number): string | null {
  return plan.weekThemes.find((w) => w.weekNumber === weekNumber)?.themeEs ?? null;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
      <dt className="shrink-0 font-medium opacity-50 sm:w-40">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="opacity-50">{label}</dt>
      <dd className="text-xl font-bold text-robin-600">{value}</dd>
    </div>
  );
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
