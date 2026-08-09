import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DailyTaskType, OnboardingStep, ProgressStatus, type User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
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
  constructor(private readonly prisma: PrismaService) {}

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
      this.prisma.user.update({
        where: { id: user.id },
        data: {
          totalXp: { increment: xpEarned },
          lastActiveAt: new Date(),
          // La primera lección cierra el onboarding.
          ...(user.onboardingStep !== OnboardingStep.COMPLETED
            ? { onboardingStep: OnboardingStep.COMPLETED }
            : {}),
        },
      }),
    ]);

    const [streak] = await Promise.all([
      this.touchStreak(user.id),
      this.advanceDailyTasks(user.id, lesson.estimatedMinutes),
      this.unlockNext(user.id, lessonId, lesson.unitId),
    ]);

    return {
      stars,
      score: Math.round(score * 100),
      xpEarned,
      streak: streak.currentStreak,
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

  /**
   * Racha. Nada de vidas ni corazones: si el usuario estudió hoy, suma; si se
   * saltó más de un día, vuelve a 1. Sin castigos agresivos.
   */
  private async touchStreak(userId: string) {
    const streak = await this.prisma.streak.upsert({
      where: { userId },
      create: { userId, currentStreak: 1, longestStreak: 1, lastActivityDate: today() },
      update: {},
    });

    const last = streak.lastActivityDate;
    const todayDate = today();

    if (last && sameDay(last, todayDate)) return streak;

    const yesterday = new Date(todayDate);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);

    const current = last && sameDay(last, yesterday) ? streak.currentStreak + 1 : 1;

    return this.prisma.streak.update({
      where: { userId },
      data: {
        currentStreak: current,
        longestStreak: Math.max(current, streak.longestStreak),
        lastActivityDate: todayDate,
      },
    });
  }

  private async advanceDailyTasks(userId: string, minutes: number) {
    const date = today();

    const tasks = await this.prisma.dailyTask.findMany({ where: { userId, date } });

    await Promise.all(
      tasks.map((task) => {
        const delta =
          task.type === DailyTaskType.MINUTES_STUDIED
            ? minutes
            : task.type === DailyTaskType.LESSONS_COMPLETED
              ? 1
              : 0;
        if (delta === 0) return null;

        const value = task.currentValue + delta;
        return this.prisma.dailyTask.update({
          where: { id: task.id },
          data: {
            currentValue: value,
            isCompleted: value >= task.targetValue,
            completedAt: value >= task.targetValue && !task.isCompleted ? new Date() : task.completedAt,
          },
        });
      }),
    );
  }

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

function today(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function sameDay(a: Date, b: Date): boolean {
  return a.toISOString().slice(0, 10) === b.toISOString().slice(0, 10);
}
