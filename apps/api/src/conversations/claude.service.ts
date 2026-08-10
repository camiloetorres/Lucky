import Anthropic from '@anthropic-ai/sdk';
import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CefrLevel, ExamTarget } from '@prisma/client';
import { examLabel } from '../exam/ielts';

/** Precio de claude-opus-5, USD por millón de tokens. */
const PRICE_INPUT_PER_MTOK = 5;
const PRICE_OUTPUT_PER_MTOK = 25;

/**
 * El tutor responde máximo 3 frases y luego una pregunta, así que no necesita
 * un presupuesto grande. Mantenerlo bajo también acota el costo por turno.
 *
 * Ojo: en claude-opus-5 el pensamiento está activo por defecto y max_tokens
 * cubre pensamiento + respuesta. Por eso hay margen y no 1024 pelados: con el
 * presupuesto justo la respuesta se corta a media frase.
 */
const MAX_TOKENS = 2048;

/**
 * Las salidas estructuradas necesitan mucho más espacio: un plan de 6 meses
 * son ~100 clases con descripción y puntos de foco, y el presupuesto cubre
 * también el pensamiento del modelo. Cortarse aquí deja un JSON inválido, así
 * que se va sobrado a propósito.
 */
const MAX_TOKENS_STRUCTURED = 32_000;

export interface TutorTurn {
  text: string;
  corrections: ParsedCorrection[];
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
}

export interface ParsedCorrection {
  original: string;
  corrected: string;
  ruleEs: string;
}

export interface TutorContext {
  systemPrompt: string;
  level: CefrLevel;
  userName?: string | null;
  interests: string[];
  topic?: string | null;
  /** Resumen de lo hablado antes, para no reenviar todo el historial. */
  summary?: string | null;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  userMessage: string;

  // --- Contexto que sale de la entrevista y del examen objetivo ---
  examTarget?: ExamTarget | null;
  targetBand?: number | null;
  examDate?: Date | null;
  /** Por qué necesita el inglés, en sus propias palabras. */
  motivationEs?: string | null;
  /** Notas libres de la entrevista: contexto laboral, miedos, intentos previos. */
  interviewNotesEs?: string | null;
}

@Injectable()
export class ClaudeService {
  private readonly logger = new Logger(ClaudeService.name);
  private readonly client: Anthropic | null;
  private readonly model: string;

  constructor(config: ConfigService) {
    const apiKey = config.get<string>('ANTHROPIC_API_KEY');
    this.model = config.get<string>('ANTHROPIC_MODEL') ?? 'claude-opus-5';

    // Sin API key la app arranca igual: todo menos el tutor sigue funcionando.
    this.client = apiKey ? new Anthropic({ apiKey }) : null;
    if (!this.client) {
      this.logger.warn('ANTHROPIC_API_KEY no configurada — el tutor IA está desactivado');
    }
  }

  get isEnabled(): boolean {
    return this.client !== null;
  }

  /** Qué modelo generó una salida. Se guarda para poder auditar planes viejos. */
  get modelId(): string {
    return this.model;
  }

  /** Un turno de conversación con el tutor. */
  async reply(context: TutorContext): Promise<TutorTurn> {
    if (!this.client) {
      throw new ServiceUnavailableException(
        'El tutor no está disponible: falta configurar ANTHROPIC_API_KEY',
      );
    }

    const response = await this.call(() =>
      this.client!.messages.create({
        model: this.model,
        max_tokens: MAX_TOKENS,
        // El prompt del tutor es largo y se repite en cada turno: cachearlo baja
        // mucho el costo. Lo volátil (contexto del usuario) va después.
        system: [
          { type: 'text', text: context.systemPrompt, cache_control: { type: 'ephemeral' } },
          { type: 'text', text: this.buildContextBlock(context) },
        ],
        // Effort bajo en vez de desactivar el pensamiento: un tutor conversacional
        // necesita responder rápido, y desactivarlo del todo tiene efectos raros.
        output_config: { effort: 'low' },
        messages: [
          ...context.history.map((m) => ({ role: m.role, content: m.content })),
          { role: 'user' as const, content: context.userMessage },
        ],
      }),
    );

    const raw = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('\n');

    const { text, corrections } = extractCorrections(raw);

    const tokensIn = response.usage.input_tokens;
    const tokensOut = response.usage.output_tokens;

    return {
      text,
      corrections,
      tokensIn,
      tokensOut,
      costUsd:
        (tokensIn / 1_000_000) * PRICE_INPUT_PER_MTOK +
        (tokensOut / 1_000_000) * PRICE_OUTPUT_PER_MTOK,
    };
  }

  /**
   * Resume la conversación para no reenviar todo el historial en cada turno.
   * Es el control de costo de tokens del que habla LUCKY-CONTEXT.
   */
  async summarize(
    previousSummary: string | null,
    messages: Array<{ role: string; content: string }>,
  ): Promise<string | null> {
    if (!this.client || messages.length === 0) return previousSummary;

    const transcript = messages.map((m) => `${m.role}: ${m.content}`).join('\n');

    const response = await this.call(() =>
      this.client!.messages.create({
        model: this.model,
        max_tokens: 512,
        output_config: { effort: 'low' },
        system:
          'Resumes conversaciones entre un estudiante hispanohablante y su tutor de inglés. ' +
          'Devuelve solo el resumen, en español, máximo 120 palabras. Incluye: temas tratados, ' +
          'errores recurrentes del estudiante y vocabulario nuevo que se practicó.',
        messages: [
          {
            role: 'user',
            content: previousSummary
              ? `Resumen previo:\n${previousSummary}\n\nNuevos mensajes:\n${transcript}\n\nActualiza el resumen.`
              : `Conversación:\n${transcript}`,
          },
        ],
      }),
    );

    const text = response.content.find(
      (block): block is Anthropic.TextBlock => block.type === 'text',
    )?.text;

    return text?.trim() ?? previousSummary;
  }

  /**
   * Pide una salida estructurada contra un JSON Schema. Es lo que usan la
   * entrevista (extraer meta y examen), la prueba oral (bandas) y el plan.
   *
   * A diferencia de `reply`, aquí no hay conversación: es una llamada de una
   * sola pasada sobre material ya recogido.
   */
  async extract<T>(params: {
    systemPrompt: string;
    userContent: string;
    schema: Record<string, unknown>;
    /** Sube el esfuerzo cuando la salida requiere juicio (evaluar, planificar). */
    effort?: 'low' | 'medium' | 'high';
  }): Promise<T> {
    if (!this.client) {
      throw new ServiceUnavailableException(
        'El tutor no está disponible: falta configurar ANTHROPIC_API_KEY',
      );
    }

    // Streaming obligatorio con este max_tokens: una petición normal se pasa
    // del timeout HTTP del SDK antes de terminar de escribir el plan.
    const response = await this.call(() =>
      this.client!.messages.stream({
        model: this.model,
        max_tokens: MAX_TOKENS_STRUCTURED,
        system: [
          { type: 'text', text: params.systemPrompt, cache_control: { type: 'ephemeral' } },
        ],
        output_config: {
          effort: params.effort ?? 'medium',
          format: { type: 'json_schema', schema: params.schema },
        },
        messages: [{ role: 'user', content: params.userContent }],
      }).finalMessage(),
    );

    if (response.stop_reason === 'max_tokens') {
      // Con salida estructurada, cortarse por tokens deja un JSON inválido.
      this.logger.error(
        `Salida estructurada truncada a ${response.usage.output_tokens} tokens`,
      );
      throw new ServiceUnavailableException(
        'La respuesta del tutor se cortó. Inténtalo de nuevo.',
      );
    }

    const raw = response.content.find(
      (block): block is Anthropic.TextBlock => block.type === 'text',
    )?.text;

    if (!raw) {
      throw new ServiceUnavailableException('El tutor no devolvió ningún resultado');
    }

    try {
      return JSON.parse(raw) as T;
    } catch {
      this.logger.error(`Salida estructurada no parseable: ${raw.slice(0, 500)}`);
      throw new ServiceUnavailableException('El tutor devolvió un resultado ilegible');
    }
  }

  /**
   * Envoltorio de toda llamada a Claude. Convierte los fallos de la API en
   * errores HTTP con un mensaje que el usuario puede leer, y los registra con
   * el request-id para poder rastrearlos en la consola de Anthropic.
   */
  private async call<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      if (error instanceof Anthropic.APIError) {
        this.logger.error(
          `Claude ${error.status ?? '?'} (${error.requestID ?? 'sin request-id'}): ${error.message}`,
        );
      } else {
        this.logger.error('Fallo inesperado llamando a Claude', error);
      }
      throw toUserFacingError(error);
    }
  }

  /** Contexto del usuario. Va aparte del prompt cacheado porque cambia. */
  private buildContextBlock(context: TutorContext): string {
    const parts = [
      `CONTEXTO DE ESTA CONVERSACIÓN`,
      `- Nivel del usuario: ${context.level}`,
      context.userName ? `- Nombre: ${context.userName}` : null,
      context.interests.length > 0 ? `- Intereses: ${context.interests.join(', ')}` : null,
      context.topic ? `- Tema sugerido: ${context.topic}` : null,
      context.motivationEs ? `- Para qué necesita el inglés: ${context.motivationEs}` : null,
      context.examTarget && context.examTarget !== 'NONE'
        ? `- Examen objetivo: ${examLabel(context.examTarget)}${
            context.targetBand ? ` (meta: banda ${context.targetBand})` : ''
          }${context.examDate ? ` · fecha: ${formatDate(context.examDate)}` : ''}`
        : null,
      context.interviewNotesEs ? `\nDE LA ENTREVISTA:\n${context.interviewNotesEs}` : null,
      context.summary ? `\nRESUMEN DE LO HABLADO ANTES:\n${context.summary}` : null,
    ];

    return parts.filter(Boolean).join('\n');
  }
}

/** Fecha legible en español, sin arrastrar una librería solo para esto. */
function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Traduce un fallo de la API de Claude a algo que el usuario pueda entender.
 *
 * Sin esto, quedarse sin créditos o pasarse de rate limit sale como un 500 con
 * el stack de la SDK: el usuario ve "algo falló" y nosotros no sabemos qué.
 */
export function toUserFacingError(error: unknown): HttpException {
  if (!(error instanceof Anthropic.APIError)) {
    return new ServiceUnavailableException('El tutor no está disponible ahora mismo.');
  }

  if (error instanceof Anthropic.AuthenticationError) {
    return new ServiceUnavailableException(
      'La clave de la API de Claude no es válida. Revisa ANTHROPIC_API_KEY.',
    );
  }

  if (error instanceof Anthropic.RateLimitError) {
    return new HttpException(
      'El tutor está saturado. Espera unos segundos y vuelve a intentarlo.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  // El saldo agotado llega como 400 invalid_request_error, no como 402: hay
  // que mirar el mensaje para distinguirlo de una petición mal formada.
  if (error instanceof Anthropic.BadRequestError && /credit balance/i.test(error.message)) {
    return new ServiceUnavailableException(
      'La cuenta de Claude se quedó sin créditos. Recarga en Plans & Billing.',
    );
  }

  if (error.status && error.status >= 500) {
    return new ServiceUnavailableException(
      'El servicio de Claude está caído. Inténtalo en un momento.',
    );
  }

  return new ServiceUnavailableException('El tutor no pudo responder.');
}

/**
 * Separa el bloque <corrections> de lo que ve el usuario. El tutor lo emite al
 * final del turno; la app lo extrae y nunca lo muestra en crudo.
 */
export function extractCorrections(raw: string): {
  text: string;
  corrections: ParsedCorrection[];
} {
  const match = /<corrections>([\s\S]*?)<\/corrections>/i.exec(raw);
  const text = raw.replace(/<corrections>[\s\S]*?<\/corrections>/gi, '').trim();

  if (!match?.[1]) return { text, corrections: [] };

  try {
    const parsed: unknown = JSON.parse(match[1].trim());
    if (!Array.isArray(parsed)) return { text, corrections: [] };

    return {
      text,
      corrections: dedupe(parsed.filter(isCorrection)),
    };
  } catch {
    // Un bloque mal formado no puede tumbar el turno: el usuario pierde las
    // correcciones de ese mensaje, no la conversación.
    return { text, corrections: [] };
  }
}

/**
 * Quita correcciones repetidas dentro de un mismo turno.
 *
 * El prompt ya le pide al tutor que emita solo los errores del último mensaje,
 * pero a veces reincide y devuelve también los de antes. Sin esto, el panel de
 * correcciones se llena del mismo error una y otra vez.
 */
function dedupe(corrections: ParsedCorrection[]): ParsedCorrection[] {
  const seen = new Set<string>();

  return corrections.filter((c) => {
    const key = `${normalize(c.original)}→${normalize(c.corrected)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** El tutor cita el error con puntuación y mayúsculas variables. */
function normalize(text: string): string {
  return text.toLowerCase().replace(/[.,;:!?…]+$/g, '').trim();
}

function isCorrection(value: unknown): value is ParsedCorrection {
  if (!value || typeof value !== 'object') return false;
  const c = value as Record<string, unknown>;
  return (
    typeof c.original === 'string' &&
    typeof c.corrected === 'string' &&
    typeof c.ruleEs === 'string'
  );
}
