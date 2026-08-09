import { Injectable, Logger } from '@nestjs/common';
import {
  CefrLevel,
  LessonType,
  ProgressStatus,
  SkillType,
  type Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { dailyTasksFor } from '../progress/progress.service';

/** Cada cuántas lecciones se intercala una charla con el tutor. */
const CONVERSATION_EVERY = 4;

/** Cuántas lecciones de refuerzo se inyectan por habilidad rezagada. */
const REINFORCEMENT_LESSONS = 3;

@Injectable()
export class LearningPathService {
  private readonly logger = new Logger(LearningPathService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Construye la ruta al terminar el onboarding (ver flujo-onboarding.md):
   *
   *  1. Cargar el Course del nivel detectado.
   *  2. Ordenar unidades por sortOrder.
   *  3. Subir de prioridad las lecciones que hacen match con UserInterest.
   *  4. Desbloquear la unidad 1, el resto LOCKED.
   *  5. Intercalar una lección CONVERSATION cada 4-5 lecciones.
   *  6. Crear los DailyTask del día según dailyMinutesGoal.
   *
   * Si el test detectó una habilidad muy por debajo, sus lecciones suben al
   * principio como refuerzo.
   */
  async generate(userId: string, weakSkills: SkillType[] = []): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { interests: true, goal: true },
    });
    if (!user) return;

    const course = await this.prisma.course.findFirst({
      where: { level: user.currentLevel, isPublished: true },
      include: {
        units: {
          where: { isPublished: true },
          orderBy: { sortOrder: 'asc' },
          include: {
            lessons: {
              where: { isPublished: true },
              orderBy: { sortOrder: 'asc' },
              include: { interests: true },
            },
          },
        },
      },
    });

    if (!course) {
      // Hoy solo existe el curso A1 en el seed. Un usuario que dé B2 no tiene
      // contenido todavía: se registra y se sigue, no se rompe el onboarding.
      this.logger.warn(`Sin curso publicado para el nivel ${user.currentLevel} (user ${userId})`);
      return;
    }

    const interestIds = new Set(user.interests.map((i) => i.interestId));
    const unitOps: Prisma.PrismaPromise<unknown>[] = [];
    const lessonOps: Prisma.PrismaPromise<unknown>[] = [];

    course.units.forEach((unit, unitIndex) => {
      // Paso 4: solo la primera unidad arranca desbloqueada.
      const status = unitIndex === 0 ? ProgressStatus.AVAILABLE : ProgressStatus.LOCKED;

      unitOps.push(
        this.prisma.userUnitProgress.upsert({
          where: { userId_unitId: { userId, unitId: unit.id } },
          update: { pathOrder: unitIndex },
          create: { userId, unitId: unit.id, status, pathOrder: unitIndex },
        }),
      );

      const ordered = this.orderLessons(unit.lessons, interestIds, weakSkills);

      ordered.forEach((lesson, lessonIndex) => {
        // Dentro de la unidad desbloqueada, solo la primera lección está
        // disponible: el resto se abre al completar la anterior.
        const lessonStatus =
          unitIndex === 0 && lessonIndex === 0 ? ProgressStatus.AVAILABLE : ProgressStatus.LOCKED;

        lessonOps.push(
          this.prisma.userLessonProgress.upsert({
            where: { userId_lessonId: { userId, lessonId: lesson.id } },
            update: { pathOrder: lessonIndex },
            create: { userId, lessonId: lesson.id, status: lessonStatus, pathOrder: lessonIndex },
          }),
        );
      });
    });

    await this.prisma.$transaction([...unitOps, ...lessonOps]);
    await this.createDailyTasks(userId, user.goal?.dailyMinutesGoal ?? 10);
  }

  /**
   * Paso 3 + 5: prioriza por intereses y refuerzo, e intercala conversación.
   */
  private orderLessons<T extends { id: string; skill: SkillType; type: LessonType }>(
    lessons: Array<T & { interests: Array<{ interestId: string }> }>,
    interestIds: Set<string>,
    weakSkills: SkillType[],
  ): T[] {
    const conversations = lessons.filter((l) => l.type === LessonType.CONVERSATION);
    const regular = lessons.filter((l) => l.type !== LessonType.CONVERSATION);

    const scored = regular.map((lesson, index) => {
      let score = 0;
      // Refuerzo de la habilidad rezagada: es lo primero que debe ver.
      if (weakSkills.includes(lesson.skill)) score += 100;
      // Match con sus intereses.
      if (lesson.interests.some((li) => interestIds.has(li.interestId))) score += 10;
      return { lesson, score, index };
    });

    scored.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.index - b.index));

    // Solo las primeras REINFORCEMENT_LESSONS conservan el empujón de refuerzo;
    // más allá de eso el orden pedagógico original manda.
    const ordered = scored.map((s) => s.lesson);
    const boosted = scored.filter((s) => s.score >= 100).slice(REINFORCEMENT_LESSONS);
    if (boosted.length > 0) {
      // Devolver el exceso a su posición original.
      const excess = new Set(boosted.map((b) => b.lesson.id));
      const kept = ordered.filter((l) => !excess.has(l.id));
      const rest = scored.filter((s) => excess.has(s.lesson.id)).map((s) => s.lesson);
      ordered.length = 0;
      ordered.push(...kept, ...rest);
    }

    // Paso 5: intercalar las charlas con el tutor cada CONVERSATION_EVERY.
    const result: T[] = [];
    let pending = [...conversations];
    ordered.forEach((lesson, i) => {
      result.push(lesson);
      if ((i + 1) % CONVERSATION_EVERY === 0 && pending.length > 0) {
        result.push(pending.shift()!);
      }
    });
    // Las que no cupieron van al final, no se pierden.
    result.push(...pending);

    return result;
  }

  /**
   * Paso 6: tareas del día según el compromiso del paso [2].
   *
   * La forma de las tareas la define `dailyTasksFor` en ProgressService, que
   * es quien las recrea cada día. Si se calculara aquí también, las metas del
   * primer día y las del resto acabarían siendo distintas.
   */
  async createDailyTasks(userId: string, dailyMinutesGoal: number): Promise<void> {
    const today = startOfDayUtc(new Date());

    await this.prisma.$transaction(
      dailyTasksFor(dailyMinutesGoal).map((t) =>
        this.prisma.dailyTask.upsert({
          where: { userId_date_type: { userId, date: today, type: t.type } },
          update: { targetValue: t.targetValue },
          create: { userId, date: today, ...t },
        }),
      ),
    );
  }

  /** GET /users/me/path — la ruta tal como la ve la app. */
  async getPath(userId: string) {
    await this.ensurePath(userId);

    const units = await this.prisma.userUnitProgress.findMany({
      where: { userId },
      orderBy: { pathOrder: 'asc' },
      include: {
        unit: {
          include: {
            lessons: {
              where: { isPublished: true },
              include: {
                progress: { where: { userId } },
              },
            },
          },
        },
      },
    });

    return units.map((up) => ({
      unitId: up.unitId,
      title: up.unit.title,
      descriptionEs: up.unit.descriptionEs,
      colorHex: up.unit.colorHex,
      status: up.status,
      lessons: up.unit.lessons
        .map((lesson) => {
          const progress = lesson.progress[0];
          return {
            lessonId: lesson.id,
            title: lesson.title,
            skill: lesson.skill,
            type: lesson.type,
            estimatedMinutes: lesson.estimatedMinutes,
            xpReward: lesson.xpReward,
            status: progress?.status ?? ProgressStatus.LOCKED,
            stars: progress?.stars ?? 0,
            pathOrder: progress?.pathOrder ?? lesson.sortOrder,
          };
        })
        .sort((a, b) => a.pathOrder - b.pathOrder),
    }));
  }

  /**
   * Genera la ruta si el usuario todavía no tiene ninguna.
   *
   * `generate` corre una sola vez, al terminar el onboarding. Quien se
   * registró cuando aún no existía el curso de su nivel se quedaba sin ruta
   * para siempre, aunque después publicáramos el contenido. Comprobarlo aquí
   * hace que el catálogo nuevo llegue a los usuarios que ya estaban.
   */
  private async ensurePath(userId: string): Promise<void> {
    const existing = await this.prisma.userUnitProgress.count({ where: { userId } });
    if (existing > 0) return;

    await this.generate(userId);
  }

  /** Nivel → curso, para saber si hay contenido disponible. */
  async hasCourseFor(level: CefrLevel): Promise<boolean> {
    const count = await this.prisma.course.count({ where: { level, isPublished: true } });
    return count > 0;
  }
}

/** Las fechas de DailyTask son @db.Date: se normalizan a medianoche UTC. */
export function startOfDayUtc(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}
