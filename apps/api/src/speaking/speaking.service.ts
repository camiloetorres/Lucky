import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  CefrLevel,
  ConversationKind,
  ExamTarget,
  MessageRole,
  OnboardingStep,
  PlacementTestStatus,
  type Conversation,
} from '@prisma/client';
import { ClaudeService } from '../conversations/claude.service';
import {
  COMPLETION_MARKERS,
  SPEAKING_MAX_TURNS,
  composeSystemPrompt,
  extractMarker,
  speakingAssessmentPrompt,
  speakingScoringPrompt,
} from '../conversations/prompts';
import { combineLevels } from '../common/cefr-levels';
import { bandToCefr, overallSpeakingBand } from '../exam/ielts';
import { PrismaService } from '../prisma/prisma.service';
import { SPEAKING_SCHEMA, type SpeakingExtraction } from './speaking.schema';

const DEFAULT_TUTOR_SLUG = 'robin';
const HISTORY_WINDOW = 24;

@Injectable()
export class SpeakingService {
  private readonly logger = new Logger(SpeakingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly claude: ClaudeService,
  ) {}

  /**
   * Arranca la prueba oral. Corre después del test adaptativo, así que ya se
   * conoce un nivel escrito y se usa para calibrar la dificultad.
   */
  async start(params: { sessionId?: string; userId?: string; tutorSlug?: string }) {
    const { sessionId, userId, tutorSlug = DEFAULT_TUTOR_SLUG } = params;
    if (!sessionId && !userId) {
      throw new BadRequestException('Hace falta sessionId o userId');
    }

    const tutor = await this.prisma.tutor.findUnique({ where: { slug: tutorSlug } });
    if (!tutor) throw new NotFoundException(`No existe el tutor "${tutorSlug}"`);

    const level = await this.resolveWrittenLevel({ sessionId, userId });

    const conversation = await this.prisma.conversation.create({
      data: {
        sessionId,
        userId,
        tutorId: tutor.id,
        kind: ConversationKind.SPEAKING_ASSESSMENT,
        level,
      },
    });

    const turn = await this.claude.reply({
      systemPrompt: composeSystemPrompt(
        tutor.systemPrompt,
        speakingAssessmentPrompt(level),
      ),
      level,
      interests: [],
      history: [],
      userMessage:
        'Start the speaking test now. Greet the candidate in one sentence and ask the first Part 1 question.',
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

    await this.prisma.conversation.update({
      where: { id: conversation.id },
      data: {
        messageCount: 1,
        lastMessageAt: new Date(),
        totalTokensIn: turn.tokensIn,
        totalTokensOut: turn.tokensOut,
        totalCostUsd: turn.costUsd,
      },
    });

    return {
      conversationId: conversation.id,
      level,
      prompt: turn.text,
    };
  }

  /** Un turno de la prueba. El tutor no corrige aquí: solo examina. */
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

    // Una prueba que no termina no se puede puntuar, y el candidato que se va
    // por las ramas es justo el que más necesita que se le corte.
    const turnCount = Math.ceil(userSeq / 2);
    const nudge =
      turnCount >= SPEAKING_MAX_TURNS
        ? '\n\nYa tienes muestra suficiente. Cierra la prueba en este turno.'
        : '';

    const turn = await this.claude.reply({
      systemPrompt: composeSystemPrompt(
        tutor.systemPrompt,
        speakingAssessmentPrompt(conversation.level) + nudge,
      ),
      level: conversation.level,
      interests: [],
      history,
      userMessage: content,
    });

    const { text, found: marker } = extractMarker(turn.text, COMPLETION_MARKERS.speaking);

    // Red de seguridad: si al llegar al tope el tutor sigue sin emitir la
    // marca, la prueba se da por cerrada igual.
    const completed = marker || turnCount >= SPEAKING_MAX_TURNS;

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

    return { reply: text, completed };
  }

  /**
   * Puntúa la prueba. La evaluación corre en una llamada aparte, sobre la
   * transcripción completa: el examinador y el evaluador son roles distintos
   * y mezclarlos hace que el tutor se ablande al puntuar.
   */
  async score(conversationId: string, examTarget: ExamTarget = ExamTarget.IELTS_GENERAL) {
    const conversation = await this.load(conversationId);

    const messages = await this.prisma.message.findMany({
      where: { conversationId, role: { not: MessageRole.SYSTEM } },
      orderBy: { seq: 'asc' },
      select: { role: true, content: true },
    });

    const answers = messages.filter((m) => m.role === MessageRole.USER);
    if (answers.length === 0) {
      throw new BadRequestException('El candidato no dijo nada: no hay qué evaluar');
    }

    const transcript = messages
      .map((m) => `${m.role === MessageRole.USER ? 'CANDIDATE' : 'EXAMINER'}: ${m.content}`)
      .join('\n');

    const result = await this.claude.extract<SpeakingExtraction>({
      systemPrompt: speakingScoringPrompt(),
      userContent: `TRANSCRIPCIÓN DE LA PRUEBA ORAL:\n${transcript}`,
      schema: SPEAKING_SCHEMA,
      // Puntuar es un juicio: bajar el esfuerzo aquí se nota en bandas infladas.
      effort: 'high',
    });

    const overallBand = overallSpeakingBand({
      fluency: result.fluencyBand,
      lexical: result.lexicalBand,
      grammar: result.grammarBand,
      pronunciation: result.pronunciationBand,
    });

    const spokenLevel = bandToCefr(overallBand);
    const finalLevel = combineLevels(conversation.level, spokenLevel);

    const assessment = await this.prisma.speakingAssessment.create({
      data: {
        userId: conversation.userId,
        sessionId: conversation.sessionId,
        conversationId,
        examTarget,
        fluencyBand: result.fluencyBand,
        lexicalBand: result.lexicalBand,
        grammarBand: result.grammarBand,
        pronunciationBand: result.pronunciationBand,
        overallBand,
        cefrLevel: spokenLevel,
        promptEn: messages.find((m) => m.role === MessageRole.ASSISTANT)?.content ?? '',
        transcript,
        strengthsEs: result.strengthsEs,
        weaknessesEs: result.weaknessesEs,
        feedbackEs: result.feedbackEs,
      },
    });

    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { endedAt: new Date() },
    });

    if (conversation.sessionId) {
      await this.prisma.onboardingSession.update({
        where: { id: conversation.sessionId },
        data: { step: OnboardingStep.SPEAKING_DONE },
      });
    }

    // El nivel final manda sobre el del test escrito: es el que ve el usuario
    // y con el que se construye la ruta.
    if (conversation.userId) {
      await this.prisma.user.update({
        where: { id: conversation.userId },
        data: { currentLevel: finalLevel },
      });
    }

    return {
      assessmentId: assessment.id,
      bands: {
        fluency: result.fluencyBand,
        lexical: result.lexicalBand,
        grammar: result.grammarBand,
        pronunciation: result.pronunciationBand,
        overall: overallBand,
      },
      writtenLevel: conversation.level,
      spokenLevel,
      finalLevel,
      strengthsEs: result.strengthsEs,
      weaknessesEs: result.weaknessesEs,
      feedbackEs: result.feedbackEs,
    };
  }

  /** Historial de pruebas orales, para la pantalla de progreso. */
  async history(userId: string) {
    return this.prisma.speakingAssessment.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        overallBand: true,
        fluencyBand: true,
        lexicalBand: true,
        grammarBand: true,
        pronunciationBand: true,
        cefrLevel: true,
        feedbackEs: true,
        createdAt: true,
      },
    });
  }

  /** Nivel del test adaptativo. Si no hizo el test, se asume A1. */
  private async resolveWrittenLevel(params: {
    sessionId?: string;
    userId?: string;
  }): Promise<CefrLevel> {
    const test = await this.prisma.placementTest.findFirst({
      where: {
        status: PlacementTestStatus.COMPLETED,
        ...(params.userId ? { userId: params.userId } : { sessionId: params.sessionId }),
      },
      orderBy: { completedAt: 'desc' },
      select: { resultLevel: true },
    });

    if (test?.resultLevel) return test.resultLevel;

    if (params.userId) {
      const user = await this.prisma.user.findUnique({
        where: { id: params.userId },
        select: { currentLevel: true },
      });
      if (user) return user.currentLevel;
    }

    return CefrLevel.A1;
  }

  private async load(conversationId: string): Promise<Conversation> {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
    });
    if (!conversation) throw new NotFoundException('Prueba oral no encontrada');
    if (conversation.kind !== ConversationKind.SPEAKING_ASSESSMENT) {
      throw new BadRequestException('Esa conversación no es una prueba oral');
    }
    return conversation;
  }
}
