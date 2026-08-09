import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { MessageRole, type Conversation, type User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ClaudeService } from './claude.service';
import { classifyError } from './error-classifier';

/**
 * Cuántos mensajes recientes se mandan al modelo. Lo anterior vive en
 * Conversation.summary — así el costo por turno no crece con la conversación.
 */
const HISTORY_WINDOW = 10;

/** Cada cuántos mensajes se actualiza el resumen. */
const SUMMARY_EVERY = 8;

@Injectable()
export class ConversationsService {
  private readonly logger = new Logger(ConversationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly claude: ClaudeService,
  ) {}

  /** Abre una charla con el tutor elegido. */
  async start(user: User, lessonId?: string) {
    const tutorId = user.selectedTutorId;
    if (!tutorId) throw new BadRequestException('Primero elige un tutor');

    // El tema sale del interés principal del usuario: si le gusta el fútbol,
    // su tutor habla de fútbol.
    const mainInterest = await this.prisma.userInterest.findFirst({
      where: { userId: user.id },
      orderBy: { rank: 'asc' },
      include: { interest: true },
    });

    const conversation = await this.prisma.conversation.create({
      data: {
        userId: user.id,
        tutorId,
        lessonId,
        level: user.currentLevel,
        topic: mainInterest?.interest.nameEn,
      },
      include: { tutor: { select: { name: true, slug: true } } },
    });

    return {
      conversationId: conversation.id,
      tutor: conversation.tutor,
      topic: conversation.topic,
    };
  }

  /**
   * Un turno: guarda el mensaje del usuario, pide respuesta al tutor, extrae
   * las correcciones y actualiza el resumen cuando toca.
   */
  async sendMessage(user: User, conversationId: string, content: string, audioUrl?: string) {
    const conversation = await this.load(user, conversationId);

    const [tutor, interests, recent] = await Promise.all([
      this.prisma.tutor.findUniqueOrThrow({ where: { id: conversation.tutorId } }),
      this.prisma.userInterest.findMany({
        where: { userId: user.id },
        orderBy: { rank: 'asc' },
        include: { interest: true },
      }),
      this.prisma.message.findMany({
        where: { conversationId },
        orderBy: { seq: 'desc' },
        take: HISTORY_WINDOW,
      }),
    ]);

    const history = recent
      .reverse()
      .filter((m) => m.role !== MessageRole.SYSTEM)
      .map((m) => ({
        role: m.role === MessageRole.USER ? ('user' as const) : ('assistant' as const),
        content: m.content,
      }));

    const userSeq = conversation.messageCount + 1;
    const userMessage = await this.prisma.message.create({
      data: {
        conversationId,
        seq: userSeq,
        role: MessageRole.USER,
        content,
        audioUrl,
        transcript: audioUrl ? content : null,
      },
    });

    const turn = await this.claude.reply({
      systemPrompt: tutor.systemPrompt,
      level: conversation.level,
      userName: user.name,
      interests: interests.map((i) => i.interest.nameEn),
      topic: conversation.topic,
      summary: conversation.summary,
      history,
      userMessage: content,
    });

    const assistantMessage = await this.prisma.message.create({
      data: {
        conversationId,
        seq: userSeq + 1,
        role: MessageRole.ASSISTANT,
        content: turn.text,
        tokensIn: turn.tokensIn,
        tokensOut: turn.tokensOut,
        costUsd: turn.costUsd,
        corrections: {
          create: turn.corrections.map((c) => ({
            original: c.original,
            corrected: c.corrected,
            ruleEs: c.ruleEs,
            errorType: classifyError(c.original, c.corrected, c.ruleEs),
          })),
        },
      },
      include: { corrections: true },
    });

    const updated = await this.prisma.conversation.update({
      where: { id: conversationId },
      data: {
        messageCount: userSeq + 1,
        lastMessageAt: new Date(),
        totalTokensIn: { increment: turn.tokensIn },
        totalTokensOut: { increment: turn.tokensOut },
        totalCostUsd: { increment: turn.costUsd },
      },
    });

    // El resumen se actualiza en segundo plano: el usuario no debe esperar.
    if (updated.messageCount - updated.summaryUpToSeq >= SUMMARY_EVERY) {
      void this.refreshSummary(conversationId).catch((error) =>
        this.logger.error(`No se pudo resumir la conversación ${conversationId}`, error),
      );
    }

    return {
      userMessageId: userMessage.id,
      reply: turn.text,
      corrections: assistantMessage.corrections.map((c) => ({
        original: c.original,
        corrected: c.corrected,
        ruleEs: c.ruleEs,
        errorType: c.errorType,
      })),
    };
  }

  async getMessages(user: User, conversationId: string) {
    await this.load(user, conversationId);

    return this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { seq: 'asc' },
      include: { corrections: true },
    });
  }

  async listForUser(userId: string) {
    return this.prisma.conversation.findMany({
      where: { userId },
      orderBy: { startedAt: 'desc' },
      take: 20,
      include: { tutor: { select: { name: true, slug: true } } },
    });
  }

  /**
   * Los errores más frecuentes del usuario. Alimenta la pantalla de progreso
   * y, agregado sobre todos los usuarios, la lista viva de errores.
   */
  async errorStats(userId: string) {
    const rows = await this.prisma.correction.groupBy({
      by: ['errorType'],
      where: { message: { conversation: { userId } } },
      _count: { errorType: true },
      orderBy: { _count: { errorType: 'desc' } },
    });

    return rows.map((r) => ({ errorType: r.errorType, count: r._count.errorType }));
  }

  private async refreshSummary(conversationId: string): Promise<void> {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
    });
    if (!conversation) return;

    const pending = await this.prisma.message.findMany({
      where: { conversationId, seq: { gt: conversation.summaryUpToSeq } },
      orderBy: { seq: 'asc' },
    });
    if (pending.length === 0) return;

    const summary = await this.claude.summarize(
      conversation.summary,
      pending.map((m) => ({ role: m.role, content: m.content })),
    );

    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { summary, summaryUpToSeq: pending[pending.length - 1]!.seq },
    });
  }

  private async load(user: User, conversationId: string): Promise<Conversation> {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
    });
    if (!conversation) throw new NotFoundException('Conversación no encontrada');
    if (conversation.userId !== user.id) {
      throw new ForbiddenException('Esta conversación no es tuya');
    }
    return conversation;
  }
}
