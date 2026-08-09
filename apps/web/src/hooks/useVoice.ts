'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getVoiceProvider, type Accent, type VoiceProvider } from '../lib/voice';

/** El acento del tutor, tal como lo entiende la capa de voz. */
export type VoiceAccent = Accent;

export type VoiceStatus = 'idle' | 'speaking' | 'listening';

export interface UseVoice {
  status: VoiceStatus;
  /** Lo que el reconocedor lleva transcrito mientras el usuario habla. */
  partial: string;
  error: string | null;
  supported: { speak: boolean; listen: boolean };
  speak(text: string, lang: 'en' | 'es', accent?: VoiceAccent): Promise<void>;
  listen(lang: 'en' | 'es'): Promise<string>;
  stop(): void;
  clearError(): void;
}

/**
 * Estado de la voz para la UI. El provider hace el trabajo; este hook solo se
 * encarga de que el botón sepa si el tutor está hablando o escuchando.
 */
export function useVoice(): UseVoice {
  const providerRef = useRef<VoiceProvider | null>(null);
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [partial, setPartial] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState({ speak: false, listen: false });

  if (providerRef.current === null && typeof window !== 'undefined') {
    providerRef.current = getVoiceProvider();
  }

  useEffect(() => {
    const provider = providerRef.current;
    if (!provider) return;

    setSupported({ speak: provider.canSpeak, listen: provider.canListen });

    // Chrome carga las voces de forma asíncrona: sin esto, la primera frase
    // sale con la voz por defecto del sistema en vez de la del acento.
    if (provider.canSpeak) window.speechSynthesis.getVoices();

    return () => {
      provider.stopSpeaking();
      provider.stopListening();
    };
  }, []);

  const speak = useCallback(async (text: string, lang: 'en' | 'es', accent?: VoiceAccent) => {
    const provider = providerRef.current;
    if (!provider?.canSpeak) return;

    setStatus('speaking');
    try {
      await provider.speak(text, { lang, accent });
    } finally {
      setStatus('idle');
    }
  }, []);

  const listen = useCallback(async (lang: 'en' | 'es') => {
    const provider = providerRef.current;
    if (!provider?.canListen) {
      setError('Este navegador no puede escuchar. Usa Chrome o escribe tu respuesta.');
      return '';
    }

    setPartial('');
    setError(null);
    setStatus('listening');

    try {
      return await provider.listen({ lang, onPartial: setPartial });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pude escucharte.');
      return '';
    } finally {
      setStatus('idle');
      setPartial('');
    }
  }, []);

  const stop = useCallback(() => {
    providerRef.current?.stopSpeaking();
    providerRef.current?.stopListening();
    setStatus('idle');
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return useMemo(
    () => ({ status, partial, error, supported, speak, listen, stop, clearError }),
    [status, partial, error, supported, speak, listen, stop, clearError],
  );
}
