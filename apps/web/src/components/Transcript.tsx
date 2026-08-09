'use client';

import { useEffect, useRef } from 'react';

export interface Turn {
  role: 'user' | 'tutor';
  content: string;
}

interface Props {
  turns: Turn[];
  /** Lo que se está transcribiendo ahora mismo, todavía sin enviar. */
  partial?: string;
  thinking?: boolean;
  tutorName: string;
}

/**
 * La transcripción de la conversación. Aunque el flujo es por voz, se muestra
 * siempre: un A1 necesita leer para entender, y sin texto no hay forma de
 * repasar lo que el tutor acaba de decir.
 */
export function Transcript({ turns, partial, thinking, tutorName }: Props) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [turns.length, partial, thinking]);

  return (
    <div className="flex w-full flex-col gap-4">
      {turns.map((turn, index) => (
        <div
          key={index}
          className={turn.role === 'user' ? 'flex justify-end' : 'flex justify-start'}
        >
          <div
            className={[
              'max-w-[85%] rounded-2xl px-4 py-3 text-left',
              turn.role === 'user'
                ? 'bg-robin-500 text-white'
                : 'bg-black/5 dark:bg-white/10',
            ].join(' ')}
          >
            {turn.role === 'tutor' && (
              <p className="mb-1 text-xs font-semibold opacity-50">{tutorName}</p>
            )}
            <p className="whitespace-pre-wrap leading-relaxed">{turn.content}</p>
          </div>
        </div>
      ))}

      {partial && (
        <div className="flex justify-end">
          <div className="max-w-[85%] rounded-2xl bg-robin-500/40 px-4 py-3 text-left text-white">
            <p className="whitespace-pre-wrap leading-relaxed">{partial}</p>
          </div>
        </div>
      )}

      {thinking && (
        <div className="flex justify-start">
          <div className="rounded-2xl bg-black/5 px-4 py-3 dark:bg-white/10">
            <span className="inline-flex gap-1" aria-label={`${tutorName} está pensando`}>
              <Dot delay="0ms" />
              <Dot delay="150ms" />
              <Dot delay="300ms" />
            </span>
          </div>
        </div>
      )}

      <div ref={endRef} />
    </div>
  );
}

function Dot({ delay }: { delay: string }) {
  return (
    <span
      className="h-2 w-2 animate-bounce rounded-full bg-current opacity-40"
      style={{ animationDelay: delay }}
    />
  );
}
