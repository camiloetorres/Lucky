'use client';

import { useRouter } from 'next/navigation';
import { use, useCallback, useEffect, useRef, useState } from 'react';
import { Transcript, type Turn } from '../../../components/Transcript';
import { VoiceButton } from '../../../components/VoiceButton';
import { useVoice } from '../../../hooks/useVoice';
import {
  api,
  ApiError,
  isLoggedIn,
  type Correction,
  type LessonItem,
  type Me,
} from '../../../lib/api';
import { mergeCorrections } from '../../../lib/corrections';

/**
 * Una clase del plan, dada por el tutor.
 *
 * No hay contenido sembrado para la mayoría de niveles, así que la clase la
 * conduce el tutor sobre los puntos concretos que el plan ya fijó. Al terminar
 * se marca hecha sola: el usuario no tiene que acordarse de nada.
 */
export default function ClasePage({ params }: { params: Promise<{ itemId: string }> }) {
  const { itemId } = use(params);
  const router = useRouter();
  const voice = useVoice();

  const [me, setMe] = useState<Me | null>(null);
  const [item, setItem] = useState<LessonItem | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [corrections, setCorrections] = useState<Correction[]>([]);
  const [done, setDone] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!isLoggedIn()) {
      router.replace('/entrar');
      return;
    }
    if (started.current) return;
    started.current = true;

    (async () => {
      try {
        const [profile, lesson] = await Promise.all([
          api.users.me(),
          api.lesson.start(itemId),
        ]);
        setMe(profile);
        setItem(lesson.item);
        setConversationId(lesson.conversationId);
        setTurns(
          lesson.messages.map((m) => ({
            role: m.role === 'USER' ? 'user' : 'tutor',
            content: m.content,
          })),
        );

        const last = lesson.messages.at(-1);
        if (last?.role === 'ASSISTANT') {
          void voice.speak(last.content, 'en', profile.tutor?.accent);
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          router.replace('/entrar');
          return;
        }
        setError(err instanceof Error ? err.message : 'No pude abrir la clase');
      }
    })();
  }, [itemId, router, voice]);

  const send = useCallback(
    async (content: string) => {
      const text = content.trim();
      if (!text || !conversationId || busy || done) return;

      setTyped('');
      setTurns((prev) => [...prev, { role: 'user', content: text }]);
      setBusy(true);
      setError(null);

      try {
        const turn = await api.lesson.send(conversationId, text);
        setTurns((prev) => [...prev, { role: 'tutor', content: turn.reply }]);
        void voice.speak(turn.reply, 'en', me?.tutor?.accent);

        setCorrections((prev) => mergeCorrections(prev, turn.corrections));

        // El servidor ya la marcó hecha al detectar el cierre; aquí solo se
        // cambia la pantalla.
        if (turn.completed) setDone(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'El tutor no respondió');
      } finally {
        setBusy(false);
      }
    },
    [conversationId, busy, done, voice, me?.tutor?.accent],
  );

  const handleVoice = useCallback(async () => {
    const heard = await voice.listen('en');
    if (heard) void send(heard);
  }, [voice, send]);

  /** Salir a medias deja la clase IN_PROGRESS para retomarla luego. */
  async function leave() {
    voice.stop();
    if (conversationId && !done) {
      await api.lesson.finish(conversationId, false).catch(() => undefined);
    }
    router.push('/inicio');
  }

  const tutorName = me?.tutor?.name ?? 'Tu tutor';

  if (error && !item) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-5 text-center">
        <p className="text-red-600">{error}</p>
        <button
          type="button"
          onClick={() => router.push('/inicio')}
          className="rounded-full bg-robin-500 px-6 py-3 font-semibold text-white"
        >
          Volver a mi plan
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-5 px-5 py-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-robin-600">
            {item ? `SEMANA ${item.weekNumber} · ${KIND_LABEL[item.kind] ?? item.kind}` : 'CLASE'}
          </p>
          <p className="text-lg font-semibold">{item?.titleEs ?? 'Cargando…'}</p>
          {item && (
            <p className="text-sm opacity-60">
              {item.estimatedMinutes} min · con {tutorName}
            </p>
          )}
        </div>
        <button type="button" onClick={() => void leave()} className="text-sm opacity-50 underline">
          {done ? 'Volver' : 'Salir'}
        </button>
      </header>

      {/* Los tres bloques y el guion, a la vista: el usuario sabe qué va a
          hacer y cuándo termina, en vez de una charla sin final. */}
      {item && !done && (
        <>
          {item.segments.length > 0 && (
            <ol className="flex gap-2">
              {item.segments.map((segment) => (
                <li
                  key={segment.block}
                  className="flex-1 rounded-xl border border-black/10 px-3 py-2 text-center dark:border-white/15"
                >
                  <span className="block text-lg" aria-hidden>
                    {BLOCK_ICON[segment.block]}
                  </span>
                  <span className="block text-xs font-semibold">
                    {BLOCK_LABEL[segment.block]}
                  </span>
                  <span className="block text-xs opacity-50">{segment.minutes} min</span>
                </li>
              ))}
            </ol>
          )}

          {item.focusPoints.length > 0 && (
            <ul className="flex flex-wrap gap-1.5">
              {item.focusPoints.map((point) => (
                <li
                  key={point}
                  className="rounded-full bg-black/5 px-3 py-1 text-xs opacity-70 dark:bg-white/10"
                >
                  {point}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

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

      {!conversationId && !error && (
        <p className="text-center opacity-60">{tutorName} está preparando la clase…</p>
      )}

      <Transcript turns={turns} partial={voice.partial} thinking={busy} tutorName={tutorName} />

      {corrections.length > 0 && (
        <details className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4" open={done}>
          <summary className="cursor-pointer font-semibold">
            {corrections.length} {corrections.length === 1 ? 'corrección' : 'correcciones'}
          </summary>
          <ul className="mt-4 flex flex-col gap-4">
            {corrections.map((correction, index) => (
              <li key={index} className="text-sm">
                <p>
                  <span className="text-red-600 line-through">{correction.original}</span>{' '}
                  <span aria-hidden>→</span>{' '}
                  <span className="font-semibold text-robin-600">{correction.corrected}</span>
                </p>
                <p className="mt-1 opacity-70">{correction.ruleEs}</p>
              </li>
            ))}
          </ul>
        </details>
      )}

      {done ? (
        <section className="rounded-2xl border-2 border-robin-500 bg-robin-50/50 p-6 text-center dark:bg-white/5">
          <span className="text-4xl" aria-hidden>
            ✅
          </span>
          <p className="mt-2 text-xl font-bold">Clase terminada</p>
          <p className="mt-1 text-sm opacity-70">
            Ya está marcada como hecha en tu plan.
          </p>
          <button
            type="button"
            onClick={() => router.push('/inicio')}
            className="mt-5 w-full rounded-full bg-robin-500 px-6 py-4 font-semibold text-white transition hover:bg-robin-600"
          >
            Volver a mi plan
          </button>
        </section>
      ) : (
        conversationId && (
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
                aria-label="Tu respuesta"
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
        )
      )}
    </main>
  );
}

const BLOCK_LABEL: Record<string, string> = {
  GRAMMAR: 'Gramática',
  READING: 'Lectura',
  SPEAKING: 'Conversación',
};

const BLOCK_ICON: Record<string, string> = {
  GRAMMAR: '📐',
  READING: '📖',
  SPEAKING: '🎤',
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
