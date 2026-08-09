'use client';

import { useEffect, useMemo, useState } from 'react';
import { useVoice } from '../../hooks/useVoice';
import {
  matchesAnswer,
  readFillBlank,
  readListenType,
  readMatchPairs,
  readMultipleChoice,
  readOrderWords,
  readSpeak,
  readTranslate,
  type ExerciseProps,
} from './types';

/**
 * Pinta el ejercicio que toque según su tipo.
 *
 * Si el contenido está mal sembrado, se salta contándolo como acertado: el
 * fallo es nuestro y no puede costarle estrellas al usuario ni dejarlo
 * atascado sin poder avanzar.
 */
export function ExerciseView(props: ExerciseProps) {
  const { exercise } = props;

  switch (exercise.type) {
    case 'MULTIPLE_CHOICE':
      return <MultipleChoice {...props} />;
    case 'FILL_BLANK':
      return <FillBlank {...props} />;
    case 'MATCH_PAIRS':
      return <MatchPairs {...props} />;
    case 'LISTEN_TYPE':
      return <ListenType {...props} />;
    case 'SPEAK':
      return <Speak {...props} />;
    case 'ORDER_WORDS':
      return <OrderWords {...props} />;
    case 'TRANSLATE':
      return <Translate {...props} />;
    default:
      return <Broken {...props} reason={`Tipo desconocido: ${exercise.type}`} />;
  }
}

// -----------------------------------------------------------------------------

function MultipleChoice({ exercise, onAnswer, disabled }: ExerciseProps) {
  const data = readMultipleChoice(exercise.content);
  const [picked, setPicked] = useState<string | null>(null);
  if (!data) return <Broken exercise={exercise} onAnswer={onAnswer} disabled={disabled} reason="Opciones mal formadas" />;

  return (
    <div className="flex flex-col gap-3">
      {data.options.map((option) => {
        // Una vez respondido se marca la elegida y, si falló, también la
        // buena: leer "No era esa" sin ver cuál era no enseña nada.
        const answered = picked !== null;
        const isRight = option.id === data.correct;
        const mine = option.id === picked;

        let state = 'border-black/10 dark:border-white/15';
        if (answered && isRight) state = 'border-robin-500 bg-robin-50 dark:bg-robin-500/15';
        else if (mine) state = 'border-red-500 bg-red-50 dark:bg-red-500/15';
        else if (answered) state = 'border-black/10 opacity-40 dark:border-white/15';

        return (
          <button
            key={option.id}
            type="button"
            disabled={disabled}
            onClick={() => {
              setPicked(option.id);
              onAnswer({ isCorrect: isRight, response: option.id });
            }}
            className={`rounded-xl border px-5 py-4 text-left text-lg transition ${state} ${
              answered ? '' : 'hover:border-robin-500 hover:bg-robin-50 dark:hover:bg-white/5'
            }`}
          >
            {option.text}
          </button>
        );
      })}
    </div>
  );
}

function FillBlank({ exercise, onAnswer, disabled }: ExerciseProps) {
  const data = readFillBlank(exercise.content);
  const [value, setValue] = useState('');
  if (!data) return <Broken exercise={exercise} onAnswer={onAnswer} disabled={disabled} reason="Frase mal formada" />;

  const [before, after] = data.sentence.split('___');

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!value.trim()) return;
        onAnswer({ isCorrect: matchesAnswer(value, data.answers), response: value });
      }}
      className="flex flex-col gap-4"
    >
      <p className="text-2xl leading-relaxed">
        {before}
        <input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          disabled={disabled}
          autoFocus
          aria-label="Palabra que falta"
          className="mx-1 w-40 border-b-2 border-robin-500 bg-transparent px-2 text-center outline-none"
        />
        {after}
      </p>

      <Submit disabled={disabled || !value.trim()} />
    </form>
  );
}

function Translate({ exercise, onAnswer, disabled }: ExerciseProps) {
  const data = readTranslate(exercise.content);
  const [value, setValue] = useState('');
  if (!data) return <Broken exercise={exercise} onAnswer={onAnswer} disabled={disabled} reason="Traducción mal formada" />;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!value.trim()) return;
        onAnswer({ isCorrect: matchesAnswer(value, data.answers), response: value });
      }}
      className="flex flex-col gap-4"
    >
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        disabled={disabled}
        autoFocus
        placeholder="Escribe tu traducción"
        aria-label="Tu traducción"
        className="rounded-xl border border-black/10 px-4 py-4 text-lg outline-none focus:border-robin-500 dark:border-white/15 dark:bg-white/5"
      />
      <Submit disabled={disabled || !value.trim()} />
    </form>
  );
}

function ListenType({ exercise, onAnswer, disabled }: ExerciseProps) {
  const data = readListenType(exercise.content);
  const voice = useVoice();
  const [value, setValue] = useState('');
  if (!data) return <Broken exercise={exercise} onAnswer={onAnswer} disabled={disabled} reason="Audio mal formado" />;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!value.trim()) return;
        onAnswer({ isCorrect: matchesAnswer(value, [data.answer]), response: value });
      }}
      className="flex flex-col gap-4"
    >
      <button
        type="button"
        onClick={() => void voice.speak(data.answer, 'en')}
        disabled={voice.status === 'speaking'}
        className="flex items-center justify-center gap-3 rounded-xl border-2 border-robin-500 px-6 py-5 font-semibold text-robin-600 transition hover:bg-robin-50 disabled:opacity-60 dark:hover:bg-white/5"
      >
        <span className="text-2xl" aria-hidden>
          {voice.status === 'speaking' ? '🔊' : '▶️'}
        </span>
        {voice.status === 'speaking' ? 'Escuchando…' : 'Escuchar'}
      </button>

      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        disabled={disabled}
        placeholder="Escribe lo que oíste"
        aria-label="Lo que escuchaste"
        className="rounded-xl border border-black/10 px-4 py-4 text-lg outline-none focus:border-robin-500 dark:border-white/15 dark:bg-white/5"
      />
      <Submit disabled={disabled || !value.trim()} />
    </form>
  );
}

function Speak({ exercise, onAnswer, disabled }: ExerciseProps) {
  const data = readSpeak(exercise.content);
  const voice = useVoice();
  const [heard, setHeard] = useState<string | null>(null);
  if (!data) return <Broken exercise={exercise} onAnswer={onAnswer} disabled={disabled} reason="Frase mal formada" />;

  async function listen() {
    const said = await voice.listen('en');
    setHeard(said);
    if (!said) return;

    // La precisión se mide por palabras acertadas: el reconocedor del
    // navegador no da confianza fonética, así que se compara el texto.
    const accuracy = wordOverlap(said, data!.targetText);
    onAnswer({ isCorrect: accuracy >= data!.minAccuracy, response: { said, accuracy } });
  }

  return (
    <div className="flex flex-col items-center gap-5">
      <p className="rounded-xl bg-black/5 px-6 py-5 text-center text-2xl dark:bg-white/10">
        {data.targetText}
      </p>

      <button
        type="button"
        onClick={() => void voice.speak(data.targetText, 'en')}
        className="text-sm text-robin-600 underline"
      >
        Escúchalo primero
      </button>

      {/* Mientras escucha, el botón para; si no, arranca. Antes volvía a
          llamar a listen() y no había forma de cortar. */}
      <button
        type="button"
        onClick={() => (voice.status === 'listening' ? voice.stop() : void listen())}
        disabled={disabled || !voice.supported.listen}
        className={`flex h-24 w-24 items-center justify-center rounded-full text-3xl text-white transition ${
          voice.status === 'listening' ? 'animate-pulse bg-red-500' : 'bg-robin-500'
        } disabled:opacity-40`}
      >
        {voice.status === 'listening' ? '■' : '🎤'}
      </button>

      <p className="text-sm opacity-60">
        {voice.status === 'listening' ? 'Te escucho…' : 'Pulsa y dilo en voz alta'}
      </p>

      {voice.partial && <p className="text-center opacity-70">{voice.partial}</p>}
      {voice.error && <p className="text-center text-sm text-red-600">{voice.error}</p>}
      {heard === '' && (
        <button type="button" onClick={() => onAnswer({ isCorrect: false, response: null })} className="text-sm underline opacity-60">
          No pude decirlo, saltar
        </button>
      )}
      {!voice.supported.listen && (
        <button
          type="button"
          onClick={() => onAnswer({ isCorrect: true, response: 'sin micrófono' })}
          className="text-sm underline opacity-60"
        >
          Tu navegador no puede escuchar — continuar
        </button>
      )}
    </div>
  );
}

function OrderWords({ exercise, onAnswer, disabled }: ExerciseProps) {
  const data = readOrderWords(exercise.content);
  // El orden barajado se fija una vez: si se recalcula en cada render, las
  // fichas bailan al pulsarlas.
  const shuffled = useMemo(
    () => (data ? shuffle(data.words, exercise.id) : []),
    [data, exercise.id],
  );
  const [picked, setPicked] = useState<number[]>([]);

  if (!data) return <Broken exercise={exercise} onAnswer={onAnswer} disabled={disabled} reason="Frase mal formada" />;

  const built = picked.map((i) => shuffled[i]).join(' ');

  return (
    <div className="flex flex-col gap-5">
      <div className="min-h-16 rounded-xl border-2 border-dashed border-black/15 p-4 text-xl dark:border-white/20">
        {built || <span className="opacity-40">Toca las palabras en orden</span>}
      </div>

      <div className="flex flex-wrap gap-2">
        {shuffled.map((word, index) => (
          <button
            key={`${word}-${index}`}
            type="button"
            disabled={disabled || picked.includes(index)}
            onClick={() => setPicked((p) => [...p, index])}
            className="rounded-xl border border-black/10 px-4 py-3 text-lg transition hover:border-robin-500 disabled:opacity-25 dark:border-white/15"
          >
            {word}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setPicked((p) => p.slice(0, -1))}
          disabled={disabled || picked.length === 0}
          className="rounded-full border border-black/10 px-5 py-3 disabled:opacity-40 dark:border-white/15"
        >
          Borrar
        </button>
        <button
          type="button"
          disabled={disabled || picked.length !== shuffled.length}
          onClick={() => onAnswer({ isCorrect: matchesAnswer(built, [data.sentence]), response: built })}
          className="flex-1 rounded-full bg-robin-500 px-6 py-3 font-semibold text-white disabled:opacity-40"
        >
          Comprobar
        </button>
      </div>
    </div>
  );
}

function MatchPairs({ exercise, onAnswer, disabled }: ExerciseProps) {
  const data = readMatchPairs(exercise.content);
  const rights = useMemo(
    () => (data ? shuffle(data.pairs.map(([, r]) => r), exercise.id) : []),
    [data, exercise.id],
  );
  const [matched, setMatched] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  // La última pareja fallada, para pintarla en rojo un momento: sin eso, al
  // fallar no pasa nada visible y el usuario cree que la app se colgó.
  const [missed, setMissed] = useState<string | null>(null);

  useEffect(() => {
    if (missed === null) return;
    const timer = setTimeout(() => setMissed(null), 700);
    return () => clearTimeout(timer);
  }, [missed]);

  useEffect(() => {
    if (!data) return;
    if (Object.keys(matched).length !== data.pairs.length) return;
    // Se acierta si no hubo ningún emparejamiento equivocado por el camino.
    onAnswer({ isCorrect: !wrong, response: matched });
  }, [matched, data, wrong, onAnswer]);

  if (!data) return <Broken exercise={exercise} onAnswer={onAnswer} disabled={disabled} reason="Pares mal formados" />;

  function pick(left: string, right: string) {
    const correcto = data!.pairs.some(([l, r]) => l === left && r === right);
    if (correcto) {
      setMatched((m) => ({ ...m, [left]: right }));
    } else {
      setWrong(true);
      setMissed(right);
    }
    setSelected(null);
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="flex flex-col gap-2">
        {data.pairs.map(([left]) => (
          <button
            key={left}
            type="button"
            disabled={disabled || left in matched}
            onClick={() => setSelected(left)}
            className={`rounded-xl border px-4 py-3 transition ${
              left in matched
                ? 'border-robin-500 bg-robin-50/50 opacity-50 dark:bg-white/5'
                : selected === left
                  ? 'border-robin-500 bg-robin-50 dark:bg-white/10'
                  : 'border-black/10 dark:border-white/15'
            }`}
          >
            {left}
            {/* Una vez emparejado se enseña con qué: las dos columnas quedan
                alineadas por fila y si no, parece que "Hello" va con "Adiós". */}
            {left in matched && (
              <span className="block text-sm opacity-70">→ {matched[left]}</span>
            )}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        {rights.map((right) => {
          const used = Object.values(matched).includes(right);
          return (
            <button
              key={right}
              type="button"
              disabled={disabled || used || selected === null}
              onClick={() => selected && pick(selected, right)}
              className={`rounded-xl border px-4 py-3 transition ${
                used
                  ? 'border-robin-500 bg-robin-50/50 opacity-50 dark:bg-white/5'
                  : missed === right
                    ? 'border-red-500 bg-red-50 dark:bg-red-500/15'
                    : 'border-black/10 dark:border-white/15'
              } disabled:opacity-40`}
            >
              {right}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Ejercicio que no se puede pintar. Se cuenta como acertado y se deja seguir:
 * el contenido mal sembrado es culpa nuestra, no del usuario.
 */
function Broken({
  onAnswer,
  reason,
}: ExerciseProps & { reason: string }) {
  useEffect(() => {
    console.warn(`[Robin] ejercicio saltado: ${reason}`);
  }, [reason]);

  return (
    <div className="flex flex-col items-center gap-4 rounded-xl bg-amber-500/10 p-6 text-center">
      <p className="text-sm text-amber-700">
        Este ejercicio tiene un problema por nuestra parte. Sáltalo sin
        penalización.
      </p>
      <button
        type="button"
        onClick={() => onAnswer({ isCorrect: true, response: null })}
        className="rounded-full bg-robin-500 px-6 py-3 font-semibold text-white"
      >
        Continuar
      </button>
    </div>
  );
}

function Submit({ disabled }: { disabled: boolean }) {
  return (
    <button
      type="submit"
      disabled={disabled}
      className="rounded-full bg-robin-500 px-6 py-4 text-lg font-semibold text-white transition hover:bg-robin-600 disabled:opacity-40"
    >
      Comprobar
    </button>
  );
}

// -----------------------------------------------------------------------------

/** Qué proporción de las palabras esperadas dijo el usuario. */
function wordOverlap(said: string, target: string): number {
  const clean = (t: string) =>
    t.toLowerCase().replace(/[.,;:!?'"]/g, '').split(/\s+/).filter(Boolean);

  const expected = clean(target);
  if (expected.length === 0) return 1;

  const heard = new Set(clean(said));
  return expected.filter((word) => heard.has(word)).length / expected.length;
}

/**
 * Baraja de forma estable a partir del id del ejercicio: el mismo ejercicio
 * sale siempre igual, así el usuario que repite no ve las fichas moverse.
 */
function shuffle<T>(items: readonly T[], seed: string): T[] {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;

  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    hash = (hash * 1103515245 + 12345) >>> 0;
    const j = hash % (i + 1);
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}
