import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  ConversationKind,
  MessageRole,
  OnboardingStep,
  type Conversation,
  type OnboardingSession,
} from '@prisma/client';
import { ClaudeService } from '../conversations/claude.service';
import {
  COMPLETION_MARKERS,
  INTERVIEW_MAX_TURNS,
  INTERVIEW_PROMPT,
  composeSystemPrompt,
  extractMarker,
} from '../conversations/prompts';
import { PrismaService } from '../prisma/prisma.service';
import { INTERVIEW_SCHEMA, type InterviewExtraction } from './interview.schema';

/** Tutor por defecto: Robin es la cara de la marca. */
const DEFAULT_TUTOR_SLUG = 'robin';

/** Cuántos mensajes recientes se reenvían. La entrevista es corta: caben todos. */
const HISTORY_WINDOW = 24;

/**
 * Nivel con el que se abre la entrevista. Todavía no se ha medido nada, así
 * que se asume lo más bajo: mejor hablarle fácil de más que de menos.
 */
const ASSUMED_LEVEL = 'A1' as const;

@Injectable()
export class InterviewService {
  private readonly logger = new Logger(InterviewService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly claude: ClaudeService,
  ) {}

  /**
   * Abre la entrevista y devuelve el primer mensaje del tutor, ya hablando.
   * No hay cuenta todavía: todo cuelga de la sesión anónima.
   */
  async start(sessionId: string, tutorSlug = DEFAULT_TUTOR_SLUG) {
    const session = await this.loadSession(sessionId);

    // Si ya había una entrevista abierta, se retoma en vez de duplicarla: el
    // usuario que refresca la página no debe empezar de cero.
    const existing = await this.prisma.conversation.findFirst({
      where: { sessionId, kind: ConversationKind.ONBOARDING_INTERVIEW, endedAt: null },
      orderBy: { startedAt: 'desc' },
    });
    if (existing) {
      const messages = await this.prisma.message.findMany({
        where: { conversationId: existing.id, role: { not: MessageRole.SYSTEM } },
        orderBy: { seq: 'asc' },
        select: { role: true, content: true, seq: true },
      });
      return { conversationId: existing.id, resumed: true, messages };
    }

    const tutor = await this.prisma.tutor.findUnique({ where: { slug: tutorSlug } });
    if (!tutor) throw new NotFoundException(`No existe el tutor "${tutorSlug}"`);

    const conversation = await this.prisma.conversation.create({
      data: {
        sessionId,
        tutorId: tutor.id,
        kind: ConversationKind.ONBOARDING_INTERVIEW,
        level: ASSUMED_LEVEL,
      },
    });

    // Turno semilla. Va como SYSTEM para que no aparezca en la transcripción
    // ni se le reenvíe al modelo como si lo hubiera dicho el usuario.
    await this.prisma.message.create({
      data: {
        conversationId: conversation.id,
        seq: 1,
        role: MessageRole.SYSTEM,
        content: 'El usuario acaba de abrir la app por primera vez.',
      },
    });

    const turn = await this.claude.reply({
      systemPrompt: composeSystemPrompt(tutor.systemPrompt, INTERVIEW_PROMPT),
      level: ASSUMED_LEVEL,
      interests: [],
      history: [],
      userMessage:
        'El usuario acaba de abrir la app. Preséntate en una o dos frases y hazle la primera pregunta.',
    });

    await this.prisma.message.create({
      data: {
        conversationId: conversation.id,
        seq: 2,
        role: MessageRole.ASSISTANT,
        content: turn.text,
        tokensIn: turn.tokensIn,
        tokensOut: turn.tokensOut,
        costUsd: turn.costUsd,
      },
    });

    await this.prisma.conversation.update({
      where: { id: conversation.id },
      data: {
        messageCount: 2,
        lastMessageAt: new Date(),
        totalTokensIn: turn.tokensIn,
        totalTokensOut: turn.tokensOut,
        totalCostUsd: turn.costUsd,
      },
    });

    await this.prisma.onboardingSession.update({
      where: { id: sessionId },
      data: { step: OnboardingStep.INTERVIEW_IN_PROGRESS },
    });

    return {
      conversationId: conversation.id,
      resumed: false,
      tutor: { name: tutor.name, slug: tutor.slug, accent: tutor.accent },
      messages: [{ role: MessageRole.ASSISTANT, content: turn.text, seq: 2 }],
    };
  }

  /** Un turno de la entrevista. Devuelve si el tutor ya dio por cerrada la charla. */
  async sendMessage(conversationId: string, content: string, audioUrl?: string) {
    const conversation = await this.load(conversationId);

    const [tutor, recent] = await Promise.all([
      this.prisma.tutor.findUniqueOrThrow({ where: { id: conversation.tutorId } }),
      this.prisma.message.findMany({
        where: { conversationId, role: { not: MessageRole.SYSTEM } },
        orderBy: { seq: 'desc' },
        take: HISTORY_WINDOW,
      }),
    ]);

    const history = recent.reverse().map((m) => ({
      role: m.role === MessageRole.USER ? ('user' as const) : ('assistant' as const),
      content: m.content,
    }));

    const userSeq = conversation.messageCount + 1;
    await this.prisma.message.create({
      data: {
        conversationId,
        seq: userSeq,
        role: MessageRole.USER,
        content,
        audioUrl,
        transcript: audioUrl ? content : null,
      },
    });

    // Cuando se pasa de largo, se le pide al tutor que cierre. Sin esto la
    // entrevista puede alargarse indefinidamente y el usuario se aburre.
    const turnCount = Math.floor(userSeq / 2);
    const nudge =
      turnCount >= INTERVIEW_MAX_TURNS
        ? '\n\nYa tienes suficiente información. Cierra la entrevista en este turno.'
        : '';

    const turn = await this.claude.reply({
      systemPrompt: composeSystemPrompt(tutor.systemPrompt, INTERVIEW_PROMPT + nudge),
      level: conversation.level,
      interests: [],
      history,
      userMessage: content,
    });

    const { text, found: marker } = extractMarker(turn.text, COMPLETION_MARKERS.interview);

    // Red de seguridad: si al llegar al tope el tutor sigue sin emitir la
    // marca, la entrevista se cierra igual. Dejarla abierta deja al usuario
    // atascado en la primera pantalla, que es lo peor que puede pasar aquí.
    const completed = marker || turnCount >= INTERVIEW_MAX_TURNS;

    await this.prisma.message.create({
      data: {
        conversationId,
        seq: userSeq + 1,
        role: MessageRole.ASSISTANT,
        content: text,
        tokensIn: turn.tokensIn,
        tokensOut: turn.tokensOut,
        costUsd: turn.costUsd,
      },
    });

    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: {
        messageCount: userSeq + 1,
        lastMessageAt: new Date(),
        totalTokensIn: { increment: turn.tokensIn },
        totalTokensOut: { increment: turn.tokensOut },
        totalCostUsd: { increment: turn.costUsd },
      },
    });

    return { reply: text, completed, turn: turnCount };
  }

  /**
   * Cierra la entrevista: lee la transcripción, extrae los datos y los guarda
   * en la sesión anónima. A partir de aquí el resto del onboarding ya sabe
   * quién es este usuario.
   */
  async finish(conversationId: string) {
    const conversation = await this.load(conversationId);
    if (!conversation.sessionId) {
      throw new BadRequestException('Esta entrevista no está ligada a una sesión');
    }

    const [messages, interests] = await Promise.all([
      this.prisma.message.findMany({
        where: { conversationId, role: { not: MessageRole.SYSTEM } },
        orderBy: { seq: 'asc' },
        select: { role: true, content: true },
      }),
      this.prisma.interest.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
        select: { id: true, slug: true, nameEs: true },
      }),
    ]);

    if (messages.length < 2) {
      throw new BadRequestException('La entrevista está vacía');
    }

    const transcript = messages
      .map((m) => `${m.role === MessageRole.USER ? 'USUARIO' : 'TUTOR'}: ${m.content}`)
      .join('\n');

    const catalog = interests.map((i) => `${i.slug} (${i.nameEs})`).join(', ');

    const extraction = await this.claude.extract<InterviewExtraction>({
      systemPrompt:
        'Extraes datos estructurados de la entrevista inicial entre un tutor de inglés y un ' +
        'estudiante hispanohablante. Te basas solo en lo que el usuario dijo de verdad. ' +
        'Cuando algo no se dijo, usa null en vez de inventarlo; los campos sin null posible ' +
        'los rellenas con la opción más conservadora.',
      userContent: `CATÁLOGO DE INTERESES DISPONIBLES (usa solo estos slugs):\n${catalog}\n\nTRANSCRIPCIÓN:\n${transcript}`,
      schema: INTERVIEW_SCHEMA,
      effort: 'medium',
    });

    // El modelo puede devolver un slug que no existe: se descartan en vez de
    // reventar la sesión con intereses fantasma.
    const bySlug = new Map(interests.map((i) => [i.slug, i.id]));
    const interestIds = extraction.interestSlugs
      .map((slug) => bySlug.get(slug))
      .filter((id): id is string => Boolean(id))
      .slice(0, 8);

    if (interestIds.length < extraction.interestSlugs.length) {
      this.logger.warn(
        `Entrevista ${conversationId}: se descartaron slugs desconocidos de la extracción`,
      );
    }

    const session = await this.prisma.onboardingSession.update({
      where: { id: conversation.sessionId },
      data: {
        step: OnboardingStep.INTERVIEW_DONE,
        userName: extraction.userName,
        reason: extraction.reason,
        reasonOther: extraction.reasonOther,
        dailyMinutesGoal: extraction.dailyMinutesGoal,
        interestIds,
        examTarget: extraction.examTarget,
        targetBand: extraction.targetBand,
        examDate: parseDate(extraction.examDate),
        motivationEs: extraction.motivationEs,
        interviewNotesEs: extraction.interviewNotesEs,
      },
    });

    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { endedAt: new Date() },
    });

    return {
      sessionId: session.id,
      step: session.step,
      profile: {
        userName: session.userName,
        reason: session.reason,
        motivationEs: session.motivationEs,
        examTarget: session.examTarget,
        targetBand: session.targetBand,
        examDate: session.examDate,
        dailyMinutesGoal: session.dailyMinutesGoal,
        interests: interestIds.map((id) => interests.find((i) => i.id === id)!),
      },
    };
  }

  private async load(conversationId: string): Promise<Conversation> {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
    });
    if (!conversation) throw new NotFoundException('Entrevista no encontrada');
    if (conversation.kind !== ConversationKind.ONBOARDING_INTERVIEW) {
      throw new BadRequestException('Esa conversación no es una entrevista');
    }
    return conversation;
  }

  private async loadSession(id: string): Promise<OnboardingSession> {
    const session = await this.prisma.onboardingSession.findUnique({ where: { id } });
    if (!session) throw new NotFoundException('Sesión de onboarding no encontrada');
    if (session.mergedAt) {
      throw new BadRequestException('Esta sesión ya se guardó en una cuenta');
    }
    return session;
  }
}

/** El modelo devuelve la fecha como texto; una fecha inválida se ignora. */
function parseDate(value: string | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
