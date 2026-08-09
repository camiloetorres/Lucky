/**
 * Capa de voz del tutor.
 *
 * Hoy corre 100% en el navegador (Web Speech API): coste cero, sin API keys y
 * sin latencia de red. La voz es peor que la de ElevenLabs, pero el flujo
 * completo se puede probar hoy.
 *
 * La interfaz `VoiceProvider` es el punto de cambio: cuando haya cuenta de
 * ElevenLabs y Whisper, se escribe otro provider y la UI no se toca.
 */

export type Accent = 'american' | 'british' | 'australian' | 'south_african';

export interface SpeakOptions {
  /** "en" para el tutor hablando inglés, "es" para la entrevista inicial. */
  lang: 'en' | 'es';
  /** Acento del tutor elegido. Se usa para escoger la voz del sistema. */
  accent?: Accent;
  onEnd?: () => void;
}

export interface ListenOptions {
  lang: 'en' | 'es';
  /** Se llama con la transcripción parcial mientras el usuario habla. */
  onPartial?: (text: string) => void;
}

export interface VoiceProvider {
  readonly name: string;
  readonly canSpeak: boolean;
  readonly canListen: boolean;
  speak(text: string, options: SpeakOptions): Promise<void>;
  stopSpeaking(): void;
  /** Escucha hasta que el usuario deja de hablar. Resuelve con lo transcrito. */
  listen(options: ListenOptions): Promise<string>;
  stopListening(): void;
}

// -----------------------------------------------------------------------------
// Tipos de la Web Speech API
//
// TypeScript no las trae en lib.dom, así que se declaran aquí lo justo para
// usarlas con tipos. Es API de navegador estable en Chrome, Edge y Safari.
// -----------------------------------------------------------------------------

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResult {
  readonly length: number;
  readonly isFinal: boolean;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultList {
  readonly length: number;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent extends Event {
  readonly error: string;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

// -----------------------------------------------------------------------------
// Provider del navegador
// -----------------------------------------------------------------------------

/** Tope de escucha. Da de sobra para una respuesta larga de IELTS Parte 2. */
const MAX_LISTEN_MS = 120_000;

/**
 * Locales por acento. El navegador elige la mejor voz disponible para cada uno.
 *
 * en-ZA casi nunca está instalado en Windows, así que `pickVoice` cae a otra
 * voz en inglés: se pierde el acento, no la clase. Con ElevenLabs se arregla.
 */
const ACCENT_LOCALE = {
  american: 'en-US',
  british: 'en-GB',
  australian: 'en-AU',
  south_african: 'en-ZA',
} as const;

export class BrowserVoiceProvider implements VoiceProvider {
  readonly name = 'browser';
  private recognition: SpeechRecognitionLike | null = null;

  get canSpeak(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  get canListen(): boolean {
    return getRecognitionConstructor() !== null;
  }

  async speak(text: string, options: SpeakOptions): Promise<void> {
    if (!this.canSpeak || !text.trim()) {
      options.onEnd?.();
      return;
    }

    // Si ya estaba hablando, se corta: encolar mensajes hace que el tutor
    // responda a destiempo y suene a robot averiado.
    window.speechSynthesis.cancel();

    const locale =
      options.lang === 'es' ? 'es-ES' : ACCENT_LOCALE[options.accent ?? 'american'];

    const utterance = new SpeechSynthesisUtterance(stripMarkup(text));
    utterance.lang = locale;
    // Un pelín más lento que el habla nativa: es un tutor, no un locutor.
    utterance.rate = options.lang === 'en' ? 0.92 : 1;

    const voice = pickVoice(locale);
    if (voice) utterance.voice = voice;

    return new Promise((resolve) => {
      const finish = () => {
        options.onEnd?.();
        resolve();
      };
      utterance.onend = finish;
      // Un error de síntesis no puede bloquear la conversación.
      utterance.onerror = finish;
      window.speechSynthesis.speak(utterance);
    });
  }

  stopSpeaking(): void {
    if (this.canSpeak) window.speechSynthesis.cancel();
  }

  async listen(options: ListenOptions): Promise<string> {
    const Recognition = getRecognitionConstructor();
    if (!Recognition) throw new Error('Este navegador no puede escuchar');

    // El micrófono no arranca si el sintetizador sigue hablando: se solapan.
    this.stopSpeaking();

    const recognition = new Recognition();
    this.recognition = recognition;

    recognition.lang = options.lang === 'es' ? 'es-ES' : 'en-US';
    // continuous deja al usuario pensar sin que se corte a la primera pausa.
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    return new Promise<string>((resolve, reject) => {
      let final = '';

      recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i]!;
          const text = result[0]?.transcript ?? '';
          if (result.isFinal) final += text;
          else interim += text;
        }
        options.onPartial?.((final + interim).trim());
      };

      recognition.onerror = (event) => {
        // "no-speech" y "aborted" son finales normales, no fallos: el usuario
        // se calló o pulsó parar.
        if (event.error === 'no-speech' || event.error === 'aborted') {
          resolve(final.trim());
          return;
        }
        reject(new Error(recognitionErrorEs(event.error)));
      };

      recognition.onend = () => {
        this.recognition = null;
        clearTimeout(cap);
        resolve(final.trim());
      };

      // Con continuous, Chrome puede quedarse escuchando indefinidamente si
      // no oye nada. Sin este tope el usuario ve "Te escucho…" para siempre.
      const cap = setTimeout(() => recognition.stop(), MAX_LISTEN_MS);

      recognition.start();
    });
  }

  stopListening(): void {
    this.recognition?.stop();
  }
}

/** Elige la voz del sistema que mejor encaje con el locale. */
function pickVoice(locale: string): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return null;

  const exact = voices.filter((v) => v.lang.replace('_', '-') === locale);
  if (exact.length > 0) {
    // Las voces "natural"/"neural" del sistema suenan bastante mejor.
    return exact.find((v) => /natural|neural|premium|enhanced/i.test(v.name)) ?? exact[0]!;
  }

  const language = locale.split('-')[0]!;
  return voices.find((v) => v.lang.startsWith(language)) ?? null;
}

/** El tutor puede colar markdown; leerlo en voz alta suena fatal. */
function stripMarkup(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/`(.+?)`/g, '$1')
    .replace(/\[(.+?)\]\(.+?\)/g, '$1')
    .trim();
}

function recognitionErrorEs(error: string): string {
  switch (error) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'No diste permiso al micrófono. Actívalo en el candado de la barra de direcciones.';
    case 'audio-capture':
      return 'No encuentro ningún micrófono conectado.';
    case 'network':
      return 'El reconocimiento de voz necesita conexión y no la hay.';
    default:
      return `No pude escucharte (${error}).`;
  }
}

/**
 * El provider activo. Cuando se añada ElevenLabs + Whisper, este es el único
 * sitio que cambia: un flag de entorno decide cuál se devuelve.
 */
export function getVoiceProvider(): VoiceProvider {
  return new BrowserVoiceProvider();
}
