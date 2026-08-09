'use client';

import { useEffect, useRef, useState } from 'react';
import { useVoice } from '../hooks/useVoice';
import {
  api,
  type PlacementQuestion,
  type PlacementResult,
} from '../lib/api';

interface Props {
  sessionId: string;
  onFinished: (result: PlacementResult) => void;
}

/**
 * Test adaptativo. El motor decide la siguiente pregunta según lo que va
 * acertando, así que aquí no hay lista de preguntas: solo la actual.
 *
 * Sin cronómetro visible a propósito: el tiempo se mide en silencio porque
 * enseñarlo dispara la ansiedad y hunde el resultado.
 */
export function PlacementQuiz({ sessionId, onFinished }: Props) {
  const voice = useVoice();
  const [testId, setTestId] = useState<string | null>(null);
  const [plays, setPlays] = useState(0);
  const [question, setQuestion] = useState<PlacementQuestion | null>(null);
  const [number, setNumber] = useState(1);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const startedAt = useRef(Date.now());

  useEffect(() => {
    let cancelled = false;

    api.placement
      .start(sessionId)
      .then((res) => {
        if (cancelled) return;
        setTestId(res.testId);
        setQuestion(res.question);
        setNumber(res.questionNumber);
        startedAt.current = Date.now();
      })
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : 'No pude abrir el test'),
      );

    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  async function answer(optionId: string) {
    if (!testId || !question || busy) return;
    setBusy(true);
    setError(null);

    try {
      const res = await api.placement.answer(
        testId,
        question.id,
        optionId,
        Date.now() - startedAt.current,
      );

      if (res.finished) {
        onFinished(await api.placement.result(testId));
        return;
      }

      setQuestion(res.question);
      setNumber(res.questionNumber);
      setProgress(res.progress);
      setPlays(0);
      startedAt.current = Date.now();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Algo falló al enviar la respuesta');
    } finally {
      setBusy(false);
    }
  }

  /**
   * Locuta lo que hay que escuchar. Se cuenta cuántas veces se reprodujo: en
   * el IELTS real el audio suena UNA vez, así que se avisa a partir de la
   * segunda en vez de bloquearlo — es una nivelación, no el examen.
   */
  function speak() {
    if (!question?.audioText) return;
    setPlays((n) => n + 1);
    void voice.speak(question.audioText, 'en');
  }

  if (error) {
    return <p className="rounded-xl bg-red-500/10 p-4 text-sm text-red-600">{error}</p>;
  }

  if (!question) {
    return <p className="text-center opacity-60">Preparando tu test…</p>;
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <div className="mb-2 flex items-baseline justify-between text-sm opacity-60">
          <span>Pregunta {number}</span>
          <span>{SKILL_LABEL[question.skill]}</span>
        </div>
        {/* Barra sin total: el test es adaptativo y no se sabe cuántas faltan. */}
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
          <div
            className="h-full rounded-full bg-robin-500 transition-all duration-500"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      </div>

      <p className="text-2xl font-medium text-balance">{question.prompt}</p>

      {(question.audioUrl || question.audioText) && (
        <ListenButton
          audioUrl={question.audioUrl}
          audioText={question.audioText}
          onPlay={speak}
          speaking={voice.status === 'speaking'}
        />
      )}

      <div className="flex flex-col gap-3">
        {question.options.map((option) => (
          <button
            key={option.id}
            type="button"
            disabled={busy}
            onClick={() => void answer(option.id)}
            className="rounded-xl border border-black/10 px-5 py-4 text-left text-lg transition hover:border-robin-500 hover:bg-robin-50 disabled:opacity-50 dark:border-white/15 dark:hover:bg-white/5"
          >
            {option.text}
          </button>
        ))}
      </div>
    </div>
  );
}

const SKILL_LABEL: Record<PlacementQuestion['skill'], string> = {
  GRAMMAR: 'Gramática',
  VOCABULARY: 'Vocabulario',
  LISTENING: 'Comprensión oral',
};

/**
 * El botón de escuchar. Si hay grabación se reproduce; si no, se locuta el
 * texto con la voz del navegador.
 */
function ListenButton({
  audioUrl,
  audioText,
  onPlay,
  speaking,
}: {
  audioUrl: string | null;
  audioText: string | null;
  onPlay: () => void;
  speaking: boolean;
}) {
  // Las grabaciones reales llevan su reproductor nativo, que ya trae controles
  // de volumen y posición.
  if (audioUrl?.startsWith('http')) {
    // eslint-disable-next-line jsx-a11y/media-has-caption -- es el audio a evaluar
    return <audio controls src={audioUrl} className="w-full" />;
  }

  if (!audioText) return null;

  return (
    <button
      type="button"
      onClick={onPlay}
      disabled={speaking}
      className="flex items-center justify-center gap-3 rounded-xl border-2 border-robin-500 px-6 py-4 font-semibold text-robin-600 transition hover:bg-robin-50 disabled:opacity-60 dark:hover:bg-white/5"
    >
      <span className="text-2xl" aria-hidden>
        {speaking ? '🔊' : '▶️'}
      </span>
      {speaking ? 'Escuchando…' : 'Escuchar'}
    </button>
  );
}
