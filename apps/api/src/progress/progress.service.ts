import { Injectable } from '@nestjs/common';
import { DailyTaskType, OnboardingStep } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * XP, racha y tareas diarias.
 *
 * Vive aparte porque hay dos formas de estudiar —una lección del curso y una
 * clase del plan dada por el tutor— y las reglas de racha tienen que ser las
 * mismas. Duplicadas se acabarían separando.
 */
export interface ActivityResult {
  xpEarned: number;
  totalXp: number;
  streak: number;
  longestStreak: number;
  /** true la primera vez que se estudia hoy: sirve para celebrarlo en la UI. */
  streakExtended: boolean;
}

/** XP por minuto de clase del plan. Una clase de 15 min da 30 XP. */
const XP_PER_MINUTE = 2;

/** Suelo de XP: ninguna actividad terminada vale menos que esto. */
const MIN_XP = 10;

/** Minutos que se asumen por clase al repartir la meta diaria. */
const MINUTES_PER_LESSON = 5;

/** Las dos tareas del día, calculadas desde el compromiso del usuario. */
export function dailyTasksFor(dailyMinutesGoal: number) {
  return [
    {
      type: DailyTaskType.MINUTES_STUDIED,
      targetValue: dailyMinutesGoal,
      xpReward: 10,
    },
    {
      type: DailyTaskType.LESSONS_COMPLETED,
      targetValue: Math.max(1, Math.round(dailyMinutesGoal / MINUTES_PER_LESSON)),
      xpReward: 15,
    },
  ];
}

/** Cuánto XP vale una clase del plan según lo que dura. */
export function lessonXp(minutes: number): number {
  return Math.max(MIN_XP, Math.round(minutes * XP_PER_MINUTE));
}

@Injectable()
export class ProgressService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Registra que el usuario estudió: suma XP, toca la racha y avanza las
   * tareas del día. Es el único sitio donde se escriben esas tres cosas.
   */
  async recordActivity(params: {
    userId: string;
    xp: number;
    minutes: number;
    /** Cuántas actividades cuentan como "lección completada" hoy. */
    completedCount?: number;
    /** La primera actividad cierra el onboarding. */
    closeOnboarding?: boolean;
  }): Promise<ActivityResult> {
    const { userId, xp, minutes, completedCount = 1, closeOnboarding = true } = params;

    // Las tareas de hoy pueden no existir todavía: se crean al vuelo.
    await this.ensureTodayTasks(userId);

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        totalXp: { increment: xp },
        lastActiveAt: new Date(),
        ...(closeOnboarding ? { onboardingStep: OnboardingStep.COMPLETED } : {}),
      },
      select: { totalXp: true },
    });

    const [streak] = await Promise.all([
      this.touchStreak(userId),
      this.advanceDailyTasks(userId, minutes, completedCount),
    ]);

    return {
      xpEarned: xp,
      totalXp: user.totalXp,
      streak: streak.currentStreak,
      longestStreak: streak.longestStreak,
      streakExtended: streak.extended,
    };
  }

  /**
   * Crea las tareas de hoy si no existen.
   *
   * Se hace al vuelo y no con un cron a medianoche: un cron falla si el
   * servidor estuvo caído, se descuadra con las zonas horarias y deja al
   * usuario sin tareas justo el día que vuelve. Así se autorepara, y quien no
   * abre la app tampoco genera filas que nadie va a mirar.
   */
  async ensureTodayTasks(userId: string): Promise<void> {
    const date = today();

    const existing = await this.prisma.dailyTask.count({ where: { userId, date } });
    if (existing > 0) return;

    const goal = await this.prisma.userGoal.findUnique({
      where: { userId },
      select: { dailyMinutesGoal: true },
    });

    await this.prisma.dailyTask.createMany({
      data: dailyTasksFor(goal?.dailyMinutesGoal ?? 10).map((task) => ({
        userId,
        date,
        ...task,
      })),
      // Dos peticiones a la vez podrían intentar crearlas las dos.
      skipDuplicates: true,
    });
  }

  /**
   * Racha. Nada de vidas ni corazones: si estudió hoy, suma; si se saltó más
   * de un día, vuelve a 1. Sin castigos agresivos, que suben el churn.
   */
  private async touchStreak(userId: string) {
    const streak = await this.prisma.streak.upsert({
      where: { userId },
      create: { userId, currentStreak: 1, longestStreak: 1, lastActivityDate: today() },
      update: {},
    });

    const todayDate = today();
    const last = streak.lastActivityDate;

    // Ya estudió hoy: la racha no sube dos veces el mismo día.
    if (last && sameDay(last, todayDate)) return { ...streak, extended: false };

    const yesterday = new Date(todayDate);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);

    const current = last && sameDay(last, yesterday) ? streak.currentStreak + 1 : 1;

    const updated = await this.prisma.streak.update({
      where: { userId },
      data: {
        currentStreak: current,
        longestStreak: Math.max(current, streak.longestStreak),
        lastActivityDate: todayDate,
      },
    });

    return { ...updated, extended: true };
  }

  private async advanceDailyTasks(userId: string, minutes: number, completedCount: number) {
    const date = today();
    const tasks = await this.prisma.dailyTask.findMany({ where: { userId, date } });

    await Promise.all(
      tasks.map((task) => {
        const delta = deltaFor(task.type, minutes, completedCount);
        if (delta === 0) return null;

        const value = task.currentValue + delta;
        const justCompleted = value >= task.targetValue && !task.isCompleted;

        return this.prisma.dailyTask.update({
          where: { id: task.id },
          data: {
            currentValue: value,
            isCompleted: value >= task.targetValue,
            completedAt: justCompleted ? new Date() : task.completedAt,
          },
        });
      }),
    );
  }
}

/** Cuánto avanza cada tipo de tarea con esta actividad. */
function deltaFor(type: DailyTaskType, minutes: number, completedCount: number): number {
  switch (type) {
    case DailyTaskType.MINUTES_STUDIED:
      return minutes;
    case DailyTaskType.LESSONS_COMPLETED:
      return completedCount;
    default:
      // CONVERSATION_TURNS, XP_EARNED y REVIEW_COMPLETED los avanza quien
      // corresponde, no el completar una actividad.
      return 0;
  }
}

/** Hoy a medianoche UTC, que es como se guarda `date` en las tareas. */
function today(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function sameDay(a: Date, b: Date): boolean {
  return a.toISOString().slice(0, 10) === b.toISOString().slice(0, 10);
}
