'use client';

import type { VoiceStatus } from '../hooks/useVoice';

interface Props {
  status: VoiceStatus;
  disabled?: boolean;
  onPress: () => void;
  onStop: () => void;
}

/**
 * El botón de hablar. Es el elemento central de la pantalla, así que se
 * comporta como un único control con tres estados en vez de tres botones.
 */
export function VoiceButton({ status, disabled, onPress, onStop }: Props) {
  const listening = status === 'listening';
  const speaking = status === 'speaking';

  const label = listening
    ? 'Te escucho — pulsa cuando termines'
    : speaking
      ? 'El tutor está hablando'
      : 'Pulsa para hablar';

  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={listening || speaking ? onStop : onPress}
        disabled={disabled}
        aria-label={label}
        aria-pressed={listening}
        className={[
          'relative flex h-24 w-24 items-center justify-center rounded-full text-white',
          'transition-transform focus-visible:outline focus-visible:outline-2',
          'focus-visible:outline-offset-4 focus-visible:outline-robin-500',
          'disabled:cursor-not-allowed disabled:opacity-40',
          listening
            ? 'bg-red-500 scale-110'
            : speaking
              ? 'bg-robin-400'
              : 'bg-robin-500 hover:bg-robin-600 active:scale-95',
        ].join(' ')}
      >
        {/* El pulso da la señal de "te está escuchando" sin depender del color. */}
        {listening && (
          <span className="absolute inset-0 animate-ping rounded-full bg-red-500 opacity-60" />
        )}
        <span className="relative text-3xl" aria-hidden>
          {listening ? '■' : speaking ? '🔊' : '🎤'}
        </span>
      </button>

      <p className="text-sm opacity-60">{label}</p>
    </div>
  );
}
