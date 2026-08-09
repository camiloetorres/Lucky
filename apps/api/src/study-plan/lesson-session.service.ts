import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  ConversationKind,
  MessageRole,
  StudyItemStatus,
  type StudyPlanItem,
  type User,
} from '@prisma/client';
import { ClaudeService } from '../conversations/claude.service';
import {
  COMPLETION_MARKERS,
  LESSON_MAX_TURNS,
  composeSystemPrompt,
  extractMarker,
  lessonPrompt,
  lessonSegments,
} from '../conversations/prompts';
import { classifyError } from '../conversations/error-classifier';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProgressService, lessonXp } from '../progress/progress.service';

/** Cuántos mensajes recientes se reenvían. Una clase entera cabe de sobra. */
const HISTORY_WINDOW = 24;

/**
 * Da una clase del plan.
 *
 * No hay contenido sembrado para la mayoría de niveles, así que la clase la
 * conduce el tutor a partir de los `focusPoints` que el plan ya fijó. Cuando
 * exista contenido real, la clase con `lessonId` irá al reproductor de
 * lecciones y esto se quedará para las que no lo tengan.
 */
@Injectable()
export class LessonSessionService {
  private readonly logger = new Logger(LessonSessionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly claude: ClaudeService,
    private readonly progress: ProgressService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Abre la clase y devuelve el primer turno del tutor, ya enseñando. */
  async start(user: User, itemId: string) {
    const item = await this.loadItem(user.id, itemId);

    if (!user.selectedTutorId) {
      throw new BadRequestException('Primero elige un tutor');
    }

    // Si la clase ya estaba abierta, se retoma: cerrar la pestaña a mitad no
    // debe obligar a empezar de cero ni cobrar la clase dos veces.
    const existing = await this.prisma.conversation.findFirst({
      where: {
        userId: user.id,
        kind: ConversationKind.LESSON,
        endedAt: null,
        topic: item.id,
      },
      orderBy: { startedAt: 'desc' },
    });

    if (existing) {
      const messages = await this.prisma.message.findMany({
        where: { conversationId: existing.id, role: { not: MessageRole.SYSTEM } },
        orderBy: { seq: 'asc' },
        select: { role: true, content: true, seq: true },
      });
      return { conversationId: existing.id, resumed: true, item: toPublicItem(item), messages };
    }

    const tutor = await this.prisma.tutor.findUniqueOrThrow({
      where: { id: user.selectedTutorId },
    });

    const conversation = await this.prisma.conversation.create({
      data: {
        userId: user.id,
        tutorId: tutor.id,
        kind: ConversationKind.LESSON,
        level: user.currentLevel,
        // El topic apunta al ítem del plan: así se puede retomar la clase y
        // saber a qué clase pertenece cada conversación.
        topic: item.id,
      },
    });

    const turn = await this.claude.reply({
      systemPrompt: composeSystemPrompt(tutor.systemPrompt, lessonPrompt(toLessonContext(item))),
      level: user.currentLevel,
      userName: user.name,
      interests: [],
      history: [],
      userMessage: 'Empieza la clase.',
    });

    await this.prisma.message.create({
      data: {
        conversationId: conversation.id,
        seq: 1,
        role: MessageRole.ASSISTANT,
        content: turn.text,
        tokensIn: turn.tokensIn,
        tokensOut: turn.tokensOut,
        costUsd: turn.costUsd,
      },
    });

    await Promise.all([
      this.prisma.conversation.update({
        where: { id: conversation.id },
        data: {
          messageCount: 1,
          lastMessageAt: new Date(),
          totalTokensIn: turn.tokensIn,
          totalTokensOut: turn.tokensOut,
          totalCostUsd: turn.costUsd,
        },
      }),
      this.prisma.studyPlanItem.update({
        where: { id: item.id },
        data: { status: StudyItemStatus.IN_PROGRESS },
      }),
    ]);

    return {
      conversationId: conversation.id,
      resumed: false,
      item: toPublicItem(item),
      messages: [{ role: MessageRole.ASSISTANT, content: turn.text, seq: 1 }],
    };
  }

  /** Un turno de la clase. Devuelve las correcciones y si la clase terminó. */
  async sendMessage(user: User, conversationId: string, content: string, audioUrl?: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
    });
    if (!conversation || conversation.userId !== user.id) {
      throw new NotFoundException('Clase no encontrada');
    }
    if (conversation.kind !== ConversationKind.LESSON || !conversation.topic) {
      throw new BadRequestException('Esa conversación no es una clase del plan');
    }

    const item = await this.loadItem(user.id, conversation.topic);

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

    // Una clase de 15 minutos que no termina deja al usuario sin poder marcarla
    // y le sigue costando dinero. Al llegar al tope se cierra.
    const turnCount = Math.ceil(userSeq / 2);
    const nudge =
      turnCount >= LESSON_MAX_TURNS
        ? '\n\nSe acabó el tiempo de la clase. Ciérrala en este turno.'
        : '';

    const turn = await this.claude.reply({
      systemPrompt: composeSystemPrompt(
        tutor.systemPrompt,
        lessonPrompt(toLessonContext(item)) + nudge,
      ),
      level: conversation.level,
      userName: user.name,
      interests: [],
      history,
      userMessage: content,
    });

    const { text, found: marker } = extractMarker(turn.text, COMPLETION_MARKERS.lesson);
    const completed = marker || turnCount >= LESSON_MAX_TURNS;

    const assistantMessage = await this.prisma.message.create({
      data: {
        conversationId,
        seq: userSeq + 1,
        role: MessageRole.ASSISTANT,
        content: text,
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

    // La clase se cierra aquí, no cuando el cliente lo pida: si al usuario se
    // le cae la pestaña en el último turno, ya pagó la clase y tiene que
    // contar igual.
    const closed = completed ? await this.close(conversationId, item.id, true) : null;

    return {
      reply: text,
      completed,
      /** XP ganado, racha y si subió hoy. null si la clase sigue abierta. */
      progress: closed?.progress ?? null,
      corrections: assistantMessage.corrections.map((c) => ({
        original: c.original,
        corrected: c.corrected,
        ruleEs: c.ruleEs,
        errorType: c.errorType,
      })),
    };
  }

  /**
   * Cierra la clase y la marca hecha. Se llama tanto cuando el tutor emite la
   * marca como cuando el usuario se sale antes: en ese caso la clase queda
   * IN_PROGRESS y se puede retomar.
   */
  async finish(user: User, conversationId: string, markDone: boolean) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
    });
    if (!conversation || conversation.userId !== user.id) {
      throw new NotFoundException('Clase no encontrada');
    }
    if (!conversation.topic) {
      throw new BadRequestException('Esa conversación no es una clase del plan');
    }

    return this.close(conversationId, conversation.topic, markDone);
  }

  /**
   * Cierra la conversación y decide en qué estado queda la clase. Salir a
   * medias la deja IN_PROGRESS para retomarla donde estaba.
   */
  private async close(conversationId: string, itemId: string, markDone: boolean) {
    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { endedAt: new Date() },
    });

    const before = await this.prisma.studyPlanItem.findUniqueOrThrow({
      where: { id: itemId },
      include: { plan: { select: { userId: true } } },
    });

    const item = await this.prisma.studyPlanItem.update({
      where: { id: itemId },
      data: markDone
        ? {
            status: StudyItemStatus.DONE,
            ...(before.completedAt === null ? { completedAt: new Date() } : {}),
          }
        : { status: StudyItemStatus.IN_PROGRESS },
    });

    // El XP y la racha solo se dan la primera vez que se termina la clase:
    // repetirla es bueno, pero no puede ser una forma de farmear puntos.
    // `completedAt` no se borra nunca, así que sirve de marca permanente.
    const firstTime = markDone && before.completedAt === null;
    if (!firstTime) return { status: item.status, progress: null };

    const progress = await this.progress.recordActivity({
      userId: before.plan.userId,
      xp: lessonXp(item.estimatedMinutes),
      minutes: item.estimatedMinutes,
    });

    // El aviso va en segundo plano: que WhatsApp esté caído no puede dejar al
    // usuario esperando el fin de su clase.
    void this.notifyDone(before.plan.userId, item.planId, item.titleEs, progress).catch(
      (error) => this.logger.error('No se pudo avisar de la clase terminada', error),
    );

    return { status: item.status, progress };
  }

  /** Manda el avance de la clase, con el progreso de la semana. */
  private async notifyDone(
    userId: string,
    planId: string,
    titleEs: string,
    progress: { xpEarned: number; streak: number },
  ) {
    const [done, total] = await Promise.all([
      this.prisma.studyPlanItem.count({ where: { planId, status: StudyItemStatus.DONE } }),
      this.prisma.studyPlanItem.count({ where: { planId } }),
    ]);

    await this.notifications.notifyLessonDone({
      userId,
      titleEs,
      xpEarned: progress.xpEarned,
      streak: progress.streak,
      weekProgress: `${done} de ${total}`,
    });
  }

  /** Carga la clase comprobando que sea del plan de este usuario. */
  private async loadItem(userId: string, itemId: string): Promise<StudyPlanItem> {
    const item = await this.prisma.studyPlanItem.findUnique({
      where: { id: itemId },
      include: { plan: { select: { userId: true } } },
    });
    // Mismo error si no existe o si no es suya: no se filtra qué ids existen.
    if (!item || item.plan.userId !== userId) {
      throw new NotFoundException('Clase no encontrada');
    }
    return item;
  }
}

function toLessonContext(item: StudyPlanItem) {
  return {
    kind: item.kind,
    titleEs: item.titleEs,
    titleEn: item.titleEn,
    descriptionEs: item.descriptionEs,
    focusPoints: item.focusPoints,
    minutes: item.estimatedMinutes,
    weekNumber: item.weekNumber,
  };
}

function toPublicItem(item: StudyPlanItem) {
  return {
    id: item.id,
    weekNumber: item.weekNumber,
    kind: item.kind,
    skill: item.skill,
    titleEs: item.titleEs,
    descriptionEs: item.descriptionEs,
    focusPoints: item.focusPoints,
    estimatedMinutes: item.estimatedMinutes,
    status: item.status,
    // Los bloques de la clase, para que el usuario sepa qué le espera antes
    // de empezar. Vacío en los formatos que no se parten (simulacros).
    segments: lessonSegments(item.estimatedMinutes, item.kind),
  };
}
