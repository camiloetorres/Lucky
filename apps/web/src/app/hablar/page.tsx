'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Guacamaya } from '../../components/Guacamaya';
import { Transcript, type Turn } from '../../components/Transcript';
import { TutorAvatar } from '../../components/TutorAvatar';
import { VoiceButton } from '../../components/VoiceButton';
import { useVoice } from '../../hooks/useVoice';
import {
  api,
  ApiError,
  isLoggedIn,
  type Correction,
  type Me,
} from '../../lib/api';
import { mergeCorrections } from '../../lib/corrections';

/**
 * Conversación libre con el tutor. Es el diferenciador del producto: el tutor
 * habla de lo que al usuario le interesa y corrige por el camino.
 *
 * Las correcciones se muestran aparte, no dentro del mensaje: interrumpir el
 * hilo con cada error es exactamente lo que hace que la gente deje de hablar.
 */
export default function HablarPage() {
  // useSearchParams obliga a un límite de Suspense en el App Router.
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center">
          <p className="opacity-60">Abriendo la conversación…</p>
        </main>
      }
    >
      <Hablar />
    </Suspense>
  );
}

function Hablar() {
  const router = useRouter();
  const voice = useVoice();
  // Las lecciones de tipo conversación abren aquí en vez de en el reproductor:
  // no tienen ejercicios, las da el tutor.
  const lessonId = useSearchParams().get('leccion') ?? undefined;

  const [me, setMe] = useState<Me | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [topic, setTopic] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [corrections, setCorrections] = useState<Correction[]>([]);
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
        const [profile, conversation] = await Promise.all([
          api.users.me(),
          api.conversations.start(lessonId),
        ]);
        setMe(profile);
        setConversationId(conversation.conversationId);
        setTopic(conversation.topic);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          router.replace('/entrar');
          return;
        }
        setError(err instanceof Error ? err.message : 'No pude abrir la conversación');
      }
    })();
  }, [router, lessonId]);

  const send = useCallback(
    async (content: string) => {
      const text = content.trim();
      if (!text || !conversationId || busy) return;

      setTyped('');
      setTurns((prev) => [...prev, { role: 'user', content: text }]);
      setBusy(true);
      setError(null);

      try {
        const turn = await api.conversations.send(conversationId, text);
        setTurns((prev) => [...prev, { role: 'tutor', content: turn.reply }]);
        void voice.speak(turn.reply, 'en', me?.tutor?.accent);

        setCorrections((prev) => mergeCorrections(prev, turn.corrections));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'El tutor no respondió');
      } finally {
        setBusy(false);
      }
    },
    [conversationId, busy, voice, me?.tutor?.accent],
  );

  const handleVoice = useCallback(async () => {
    const heard = await voice.listen('en');
    if (heard) void send(heard);
  }, [voice, send]);

  const tutorName = me?.tutor?.name ?? 'Tu tutor';

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-5 px-5 py-6">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {me?.tutor ? (
            <TutorAvatar
              avatarKey={me.tutor.avatarKey ?? 'default'}
              name={me.tutor.name}
              size={44}
            />
          ) : (
            <Guacamaya size={44} />
          )}
          <div>
            <p className="font-semibold">{tutorName}</p>
            <p className="text-sm opacity-60">
              {topic ? `Hablando de ${topic}` : 'Conversación libre'}
            </p>
          </div>
        </div>
        <Link href="/inicio" className="text-sm opacity-50 underline">
          Terminar
        </Link>
      </header>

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
        <p className="text-center opacity-60">Abriendo la conversación…</p>
      )}

      {conversationId && turns.length === 0 && (
        <div className="rounded-2xl border border-black/10 p-6 text-center dark:border-white/15">
          <p className="text-lg font-medium">Pulsa el micro y di algo en inglés.</p>
          <p className="mt-2 text-sm opacity-60">
            No importa si te equivocas. {tutorName} te sigue la conversación y al final
            te enseña qué corregir.
          </p>
        </div>
      )}

      <Transcript
        turns={turns}
        partial={voice.partial}
        thinking={busy}
        tutorName={tutorName}
      />

      {corrections.length > 0 && <CorrectionsPanel corrections={corrections} />}

      {conversationId && (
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
              aria-label="Escribe tu mensaje"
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
    </main>
  );
}

/**
 * Las correcciones acumuladas de la charla. Van fuera del hilo y plegadas por
 * defecto: el usuario decide cuándo mirarlas, en vez de recibirlas en la cara
 * en mitad de una frase.
 */
function CorrectionsPanel({ corrections }: { corrections: Correction[] }) {
  return (
    <details className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4">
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
  );
}
