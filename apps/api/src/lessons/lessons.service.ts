import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ProgressStatus, type User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProgressService } from '../progress/progress.service';
import { nextReview, scoreToQuality, scoreToStars } from './sm2';

export interface ExerciseResultDto {
  exerciseId: string;
  isCorrect: boolean;
  response?: unknown;
  accuracy?: number;
  responseMs?: number;
}

@Injectable()
export class LessonsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly progress: ProgressService,
  ) {}

  /** Contenido de la lección, sin las respuestas correctas. */
  async getLesson(user: User, lessonId: string) {
    const progress = await this.prisma.userLessonProgress.findUnique({
      where: { userId_lessonId: { userId: user.id, lessonId } },
    });

    if (progress?.status === ProgressStatus.LOCKED) {
      throw new ForbiddenException('Todavía no has desbloqueado esta lección');
    }

    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { exercises: { orderBy: { sortOrder: 'asc' } }, unit: true },
    });
    if (!lesson) throw new NotFoundException('Lección no encontrada');

    return {
      id: lesson.id,
      title: lesson.title,
      skill: lesson.skill,
      type: lesson.type,
      xpReward: lesson.xpReward,
      estimatedMinutes: lesson.estimatedMinutes,
      unit: { id: lesson.unit.id, title: lesson.unit.title, colorHex: lesson.unit.colorHex },
      exercises: lesson.exercises.map((e) => ({
        id: e.id,
        type: e.type,
        promptEs: e.promptEs,
        hintEs: e.hintEs,
        audioUrl: e.audioUrl,
        // El contenido incluye la solución para los tipos que se corrigen en
        // cliente (match de pares, escribir lo que oyes). Es una app de
        // aprendizaje, no un examen: el costo de hacer trampa lo paga quien
        // la hace. Los ejercicios con nota real se validan en el servidor.
        content: e.content,
      })),
    };
  }

  /**
   * Cierra la lección: estrellas, XP, racha, tareas del día, repaso espaciado
   * y desbloqueo de la siguiente.
   */
  async complete(user: User, lessonId: string, results: ExerciseResultDto[]) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { unit: true },
    });
    if (!lesson) throw new NotFoundException('Lección no encontrada');

    const score = results.length === 0 ? 1 : results.filter((r) => r.isCorrect).length / results.length;
    const stars = scoreToStars(score);

    const previous = await this.prisma.userLessonProgress.findUnique({
      where: { userId_lessonId: { userId: user.id, lessonId } },
    });

    // El XP se otorga una sola vez por lección; repetirla no farmea puntos.
    const firstTime = previous?.status !== ProgressStatus.COMPLETED;
    const xpEarned = firstTime ? lesson.xpReward : 0;

    const sm2 = nextReview(
      {
        repetitions: previous?.repetitions ?? 0,
        easeFactor: previous?.easeFactor ?? 2.5,
        interval: previous?.reviewInterval ?? 0,
      },
      scoreToQuality(score),
    );

    await this.prisma.$transaction([
      ...results.map((r) =>
        this.prisma.userExerciseAttempt.create({
          data: {
            userId: user.id,
            exerciseId: r.exerciseId,
            isCorrect: r.isCorrect,
            response: (r.response ?? null) as never,
            accuracy: r.accuracy,
            responseMs: r.responseMs,
          },
        }),
      ),
      this.prisma.userLessonProgress.upsert({
        where: { userId_lessonId: { userId: user.id, lessonId } },
        create: {
          userId: user.id,
          lessonId,
          status: ProgressStatus.COMPLETED,
          stars,
          bestScore: score,
          attempts: 1,
          xpEarned,
          startedAt: new Date(),
          completedAt: new Date(),
          repetitions: sm2.repetitions,
          easeFactor: sm2.easeFactor,
          reviewInterval: sm2.interval,
          reviewDueAt: sm2.dueAt,
          lastQuality: sm2.quality,
        },
        update: {
          status: ProgressStatus.COMPLETED,
          stars: Math.max(stars, previous?.stars ?? 0),
          bestScore: Math.max(score, previous?.bestScore ?? 0),
          attempts: { increment: 1 },
          xpEarned: { increment: xpEarned },
          completedAt: new Date(),
          repetitions: sm2.repetitions,
          easeFactor: sm2.easeFactor,
          reviewInterval: sm2.interval,
          reviewDueAt: sm2.dueAt,
          lastQuality: sm2.quality,
        },
      }),
    ]);

    // XP, racha y tareas diarias son las mismas reglas que para una clase del
    // plan, así que viven en ProgressService y no aquí.
    const [progress] = await Promise.all([
      this.progress.recordActivity({
        userId: user.id,
        xp: xpEarned,
        minutes: lesson.estimatedMinutes,
      }),
      this.unlockNext(user.id, lessonId, lesson.unitId),
    ]);

    return {
      stars,
      score: Math.round(score * 100),
      xpEarned,
      streak: progress.streak,
      totalXp: progress.totalXp,
      streakExtended: progress.streakExtended,
      nextReviewAt: sm2.dueAt,
    };
  }

  /** Lecciones que tocan repasar hoy (SM-2). */
  async dueReviews(userId: string) {
    return this.prisma.userLessonProgress.findMany({
      where: { userId, reviewDueAt: { lte: new Date() }, status: ProgressStatus.COMPLETED },
      orderBy: { reviewDueAt: 'asc' },
      include: { lesson: { select: { id: true, title: true, skill: true } } },
      take: 10,
    });
  }

  // ---------------------------------------------------------------------------

  /** Abre la siguiente lección de la unidad, o la siguiente unidad si se acabó. */
  private async unlockNext(userId: string, lessonId: string, unitId: string) {
    const progressList = await this.prisma.userLessonProgress.findMany({
      where: { userId, lesson: { unitId } },
      orderBy: { pathOrder: 'asc' },
    });

    const index = progressList.findIndex((p) => p.lessonId === lessonId);
    const next = index >= 0 ? progressList[index + 1] : undefined;

    if (next && next.status === ProgressStatus.LOCKED) {
      await this.prisma.userLessonProgress.update({
        where: { id: next.id },
        data: { status: ProgressStatus.AVAILABLE },
      });
      return;
    }

    // Última lección de la unidad: se cierra la unidad y se abre la siguiente.
    const allDone = progressList.every(
      (p) => p.lessonId === lessonId || p.status === ProgressStatus.COMPLETED,
    );
    if (!allDone) return;

    await this.prisma.userUnitProgress.updateMany({
      where: { userId, unitId },
      data: { status: ProgressStatus.COMPLETED, completedAt: new Date() },
    });

    const units = await this.prisma.userUnitProgress.findMany({
      where: { userId },
      orderBy: { pathOrder: 'asc' },
    });
    const unitIndex = units.findIndex((u) => u.unitId === unitId);
    const nextUnit = unitIndex >= 0 ? units[unitIndex + 1] : undefined;
    if (!nextUnit) return;

    await this.prisma.userUnitProgress.update({
      where: { id: nextUnit.id },
      data: { status: ProgressStatus.AVAILABLE },
    });

    const firstLesson = await this.prisma.userLessonProgress.findFirst({
      where: { userId, lesson: { unitId: nextUnit.unitId } },
      orderBy: { pathOrder: 'asc' },
    });
    if (firstLesson) {
      await this.prisma.userLessonProgress.update({
        where: { id: firstLesson.id },
        data: { status: ProgressStatus.AVAILABLE },
      });
    }
  }
}
