import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  CefrLevel,
  OnboardingStep,
  PlacementTestStatus,
  SkillType,
  type PlacementQuestion,
  type PlacementTest,
} from '@prisma/client';
import {
  CALIBRATED_CONFIG,
  beginnerResult,
  buildResult,
  createState,
  recordAnswer,
  selectNextItem,
  shouldStop,
  type PlacementItem,
  type PlacementSkill,
  type PlacementState,
} from '@robin/placement';
import { PrismaService } from '../prisma/prisma.service';

/** Solo estas tres habilidades entran en el test adaptativo. */
const TESTED_SKILLS: SkillType[] = [SkillType.GRAMMAR, SkillType.VOCABULARY, SkillType.LISTENING];

/** La pregunta tal como se le manda al cliente: sin la respuesta correcta. */
export interface PublicQuestion {
  id: string;
  skill: SkillType;
  prompt: string;
  audioUrl: string | null;
  /** Lo que hay que escuchar. La app lo locuta si no hay grabación. */
  audioText: string | null;
  options: Array<{ id: string; text: string }>;
}

@Injectable()
export class PlacementService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * POST /placement/start — abre el test y devuelve la primera pregunta.
   */
  async start(sessionId?: string, userId?: string) {
    if (!sessionId && !userId) {
      throw new BadRequestException('Hace falta una sesión de onboarding o un usuario');
    }

    const test = await this.prisma.placementTest.create({
      data: {
        sessionId,
        userId,
        theta: CALIBRATED_CONFIG.initialTheta,
        status: PlacementTestStatus.IN_PROGRESS,
      },
    });

    if (sessionId) {
      await this.prisma.onboardingSession.update({
        where: { id: sessionId },
        data: { step: OnboardingStep.TEST_IN_PROGRESS },
      });
    }

    const question = await this.pickNext(test, createState(CALIBRATED_CONFIG));
    if (!question) throw new BadRequestException('No hay preguntas disponibles en el banco');

    return { testId: test.id, question: this.toPublic(question), questionNumber: 1 };
  }

  /**
   * POST /placement/:testId/answer — registra la respuesta, reestima θ y
   * devuelve la siguiente pregunta o el cierre del test.
   */
  async answer(testId: string, questionId: string, selectedOption: string, responseMs?: number) {
    const test = await this.loadTest(testId);
    if (test.status !== PlacementTestStatus.IN_PROGRESS) {
      throw new BadRequestException('Este test ya terminó');
    }

    const question = await this.prisma.placementQuestion.findUnique({ where: { id: questionId } });
    if (!question) throw new NotFoundException('Pregunta no encontrada');

    const already = await this.prisma.placementAnswer.findUnique({
      where: { testId_questionId: { testId, questionId } },
    });
    if (already) throw new BadRequestException('Esa pregunta ya fue respondida');

    const state = await this.loadState(testId, test.theta);
    const isCorrect = question.correctOption === selectedOption;

    const outcome = recordAnswer(state, this.toItem(question), isCorrect, CALIBRATED_CONFIG);

    await this.prisma.$transaction([
      this.prisma.placementAnswer.create({
        data: {
          testId,
          questionId,
          position: state.answers.length + 1,
          selectedOption,
          isCorrect,
          responseMs,
          thetaBefore: outcome.thetaBefore,
          thetaAfter: outcome.thetaAfter,
          seAfter: Number.isFinite(outcome.seAfter) ? outcome.seAfter : 99,
        },
      }),
      this.prisma.placementTest.update({
        where: { id: testId },
        data: {
          theta: outcome.thetaAfter,
          standardError: Number.isFinite(outcome.seAfter) ? outcome.seAfter : 99,
          questionCount: outcome.state.answers.length,
        },
      }),
      // Estadísticas de calibración del banco.
      this.prisma.placementQuestion.update({
        where: { id: questionId },
        data: {
          timesServed: { increment: 1 },
          timesCorrect: { increment: isCorrect ? 1 : 0 },
        },
      }),
    ]);

    const next = shouldStop(outcome.state, CALIBRATED_CONFIG)
      ? null
      : await this.pickNext(test, outcome.state);

    if (!next) {
      await this.finish(testId, outcome.state);
      return { finished: true as const };
    }

    return {
      finished: false as const,
      question: this.toPublic(next),
      questionNumber: outcome.state.answers.length + 1,
      // Progreso aproximado: el total real varía porque el test es adaptativo.
      // La UX pide barra sin número exacto de preguntas.
      progress: Math.min(0.95, outcome.state.answers.length / CALIBRATED_CONFIG.maxQuestions),
    };
  }

  /** GET /placement/:testId/result */
  async result(testId: string) {
    const test = await this.loadTest(testId);

    if (test.status === PlacementTestStatus.IN_PROGRESS) {
      throw new BadRequestException('El test todavía no ha terminado');
    }

    return {
      level: test.resultLevel,
      theta: test.theta,
      standardError: test.standardError,
      questionCount: test.questionCount,
      breakdown: test.breakdown,
    };
  }

  /**
   * Paso [4]: quien se autodeclara principiante no hace el test. Se registra
   * igual un PlacementTest en estado SKIPPED para no perder la métrica de
   * cuánta gente elige esta rama.
   */
  async skipAsBeginner(sessionId: string) {
    const result = beginnerResult(CALIBRATED_CONFIG);

    const test = await this.prisma.placementTest.create({
      data: {
        sessionId,
        status: PlacementTestStatus.SKIPPED,
        theta: result.theta,
        standardError: 99,
        questionCount: 0,
        resultLevel: CefrLevel.A1,
        breakdown: result.breakdown as unknown as object,
        completedAt: new Date(),
      },
    });

    await this.prisma.onboardingSession.update({
      where: { id: sessionId },
      data: { step: OnboardingStep.TEST_DONE, declaredBeginner: true },
    });

    return { testId: test.id, level: CefrLevel.A1, breakdown: result.breakdown };
  }

  // ---------------------------------------------------------------------------

  /** Cierra el test y guarda el nivel calculado por el motor. */
  private async finish(testId: string, state: PlacementState) {
    const result = buildResult(state, CALIBRATED_CONFIG);

    const test = await this.prisma.placementTest.update({
      where: { id: testId },
      data: {
        status: PlacementTestStatus.COMPLETED,
        theta: result.theta,
        standardError: Number.isFinite(result.standardError) ? result.standardError : 99,
        resultLevel: result.level as CefrLevel,
        breakdown: {
          skills: result.breakdown,
          weakSkills: result.weakSkills,
        } as unknown as object,
        completedAt: new Date(),
      },
    });

    if (test.sessionId) {
      await this.prisma.onboardingSession.update({
        where: { id: test.sessionId },
        data: { step: OnboardingStep.TEST_DONE },
      });
    }

    return result;
  }

  /**
   * Reconstruye el estado del motor desde las respuestas guardadas. El estado
   * vive en la base, no en memoria: así el test sobrevive a un reinicio de la
   * API o a que el usuario refresque.
   */
  private async loadState(testId: string, theta: number): Promise<PlacementState> {
    const answers = await this.prisma.placementAnswer.findMany({
      where: { testId },
      orderBy: { position: 'asc' },
      include: { question: { select: { skill: true, difficulty: true } } },
    });

    const state = createState(CALIBRATED_CONFIG);
    state.theta = theta;
    state.answers = answers.map((a) => ({
      itemId: a.questionId,
      skill: a.question.skill as PlacementSkill,
      difficulty: a.question.difficulty,
      correct: a.isCorrect,
    }));
    return state;
  }

  /** Pide al motor la siguiente pregunta y la trae de la base. */
  private async pickNext(
    test: PlacementTest,
    state: PlacementState,
  ): Promise<PlacementQuestion | null> {
    const pool = await this.prisma.placementQuestion.findMany({
      where: { isActive: true, skill: { in: TESTED_SKILLS } },
      select: { id: true, skill: true, difficulty: true },
    });

    const item = selectNextItem(
      pool.map((q) => ({ id: q.id, skill: q.skill as PlacementSkill, difficulty: q.difficulty })),
      state.theta,
      state.answers,
      CALIBRATED_CONFIG,
    );
    if (!item) return null;

    return this.prisma.placementQuestion.findUnique({ where: { id: item.id } });
  }

  private async loadTest(testId: string): Promise<PlacementTest> {
    const test = await this.prisma.placementTest.findUnique({ where: { id: testId } });
    if (!test) throw new NotFoundException('Test no encontrado');
    return test;
  }

  private toItem(q: PlacementQuestion): PlacementItem {
    return { id: q.id, skill: q.skill as PlacementSkill, difficulty: q.difficulty };
  }

  /** Nunca se manda `correctOption` al cliente. */
  private toPublic(q: PlacementQuestion): PublicQuestion {
    return {
      id: q.id,
      skill: q.skill,
      prompt: q.prompt,
      audioUrl: q.audioUrl,
      audioText: q.audioText,
      options: q.options as Array<{ id: string; text: string }>,
    };
  }
}
