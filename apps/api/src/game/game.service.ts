import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { CefrLevel, type User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProgressService, lessonXp } from '../progress/progress.service';
import {
  buildMap,
  nextSublevel,
  starsFor,
  type WorldInput,
  type WorldState,
} from './progression';

/** Qué mundo le toca a cada nivel del test de nivelación. */
const LEVEL_TO_WORLD: Record<CefrLevel, number> = {
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 5,
  C1: 6,
  C2: 6,
};

@Injectable()
export class GameService {
  private readonly logger = new Logger(GameService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly progress: ProgressService,
  ) {}

  /** GET /game/map — la expedición entera con su estado. */
  async getMap(userId: string) {
    const [worlds, rows] = await Promise.all([
      this.prisma.world.findMany({
        where: { isPublished: true },
        orderBy: { order: 'asc' },
        include: {
          levels: {
            where: { isPublished: true },
            orderBy: { order: 'asc' },
            include: {
              sublevels: {
                orderBy: { order: 'asc' },
                include: {
                  lesson: {
                    select: {
                      id: true,
                      title: true,
                      type: true,
                      estimatedMinutes: true,
                      _count: { select: { exercises: true } },
                    },
                  },
                },
              },
            },
          },
        },
      }),
      this.prisma.userSublevelProgress.findMany({ where: { userId } }),
    ]);

    const entrada: WorldInput[] = worlds.map((w) => ({
      id: w.id,
      order: w.order,
      levels: w.levels.map((l) => ({
        id: l.id,
        order: l.order,
        isBoss: l.isBoss,
        sublevels: l.sublevels.map((s) => ({
          id: s.id,
          order: s.order,
          kind: s.kind,
          // Una lección de conversación no tiene ejercicios a propósito: la
          // da el tutor. Una normal sin ejercicios sí está sin sembrar.
          hasContent:
            s.lessonId !== null &&
            (s.lesson?.type === 'CONVERSATION' || (s.lesson?._count.exercises ?? 0) > 0),
        })),
      })),
    }));

    const estado = buildMap(entrada, rows);
    const porId = new Map(estado.map((w) => [w.id, w]));

    return {
      worlds: worlds.map((w) => {
        const e = porId.get(w.id)!;
        const nivelesPorId = new Map(e.levels.map((l) => [l.id, l]));

        return {
          id: w.id,
          slug: w.slug,
          order: w.order,
          name: w.name,
          descriptionEs: w.descriptionEs,
          cefr: w.cefr,
          colorHex: w.colorHex,
          emoji: w.emoji,
          status: e.status,
          done: e.done,
          total: e.total,
          levels: w.levels.map((l) => {
            const el = nivelesPorId.get(l.id)!;
            const subPorId = new Map(el.sublevels.map((s) => [s.id, s]));

            return {
              id: l.id,
              order: l.order,
              title: l.title,
              topicEs: l.topicEs,
              isBoss: l.isBoss,
              status: el.status,
              stars: el.stars,
              sublevels: l.sublevels.map((s) => {
                const es = subPorId.get(s.id)!;
                return {
                  id: s.id,
                  order: s.order,
                  kind: s.kind,
                  status: es.status,
                  stars: es.stars,
                  // El cliente abre el reproductor con esto. Null = todavía
                  // no hay contenido y se enseña como "en preparación".
                  lessonId: s.lessonId,
                  lessonType: s.lesson?.type ?? null,
                  title: s.lesson?.title ?? null,
                  estimatedMinutes: s.lesson?.estimatedMinutes ?? null,
                };
              }),
            };
          }),
        };
      }),
      next: nextSublevel(estado),
    };
  }

  /**
   * Abre un subnivel. Comprueba en el servidor que de verdad esté disponible:
   * el cliente pinta candados, pero quien los hace cumplir es esto.
   */
  async openSublevel(userId: string, sublevelId: string) {
    const sublevel = await this.prisma.sublevel.findUnique({
      where: { id: sublevelId },
      include: { level: { include: { world: true } } },
    });
    if (!sublevel) throw new NotFoundException('Ese subnivel no existe');

    const estado = await this.stateOf(userId, sublevelId);
    if (estado === 'LOCKED') {
      throw new ForbiddenException('Todavía no has llegado a esta parte de la expedición');
    }
    if (!sublevel.lessonId) {
      throw new NotFoundException('Este subnivel todavía no tiene ejercicios');
    }

    return {
      sublevelId: sublevel.id,
      kind: sublevel.kind,
      lessonId: sublevel.lessonId,
      levelTitle: sublevel.level.title,
      worldName: sublevel.level.world.name,
      isBoss: sublevel.level.isBoss,
    };
  }

  /**
   * Guarda el resultado de un subnivel.
   *
   * Solo mejora: repetir un subnivel para subir estrellas no puede bajar las
   * que ya tenías. Rejugar es la mecánica que pide la especificación (§3.3) y
   * castigarla haría que nadie repitiera.
   */
  async completeSublevel(user: User, sublevelId: string, score: number) {
    const sublevel = await this.prisma.sublevel.findUnique({
      where: { id: sublevelId },
      include: { lesson: { select: { estimatedMinutes: true, xpReward: true } } },
    });
    if (!sublevel) throw new NotFoundException('Ese subnivel no existe');

    const estado = await this.stateOf(user.id, sublevelId);
    if (estado === 'LOCKED') {
      throw new ForbiddenException('Todavía no has llegado a esta parte de la expedición');
    }

    const previo = await this.prisma.userSublevelProgress.findUnique({
      where: { userId_sublevelId: { userId: user.id, sublevelId } },
    });

    const acotado = Math.min(1, Math.max(0, score));
    const mejorScore = Math.max(previo?.bestScore ?? 0, acotado);
    const estrellas = Math.max(previo?.stars ?? 0, starsFor(acotado));
    const primeraVez = previo?.completedAt == null;

    await this.prisma.userSublevelProgress.upsert({
      where: { userId_sublevelId: { userId: user.id, sublevelId } },
      update: {
        stars: estrellas,
        bestScore: mejorScore,
        attempts: { increment: 1 },
        completedAt: previo?.completedAt ?? new Date(),
        // Al jugarlo de verdad deja de ser un regalo del test de nivelación.
        viaPlacement: false,
      },
      create: {
        userId: user.id,
        sublevelId,
        stars: estrellas,
        bestScore: mejorScore,
        attempts: 1,
        completedAt: new Date(),
      },
    });

    // La XP solo se gana la primera vez: si no, repetir el primer subnivel
    // sería la forma más rápida de subir, y nadie avanzaría.
    const minutos = sublevel.lesson?.estimatedMinutes ?? 3;
    const xp = primeraVez ? (sublevel.lesson?.xpReward ?? lessonXp(minutos)) : 0;

    const actividad = await this.progress.recordActivity({
      userId: user.id,
      xp,
      minutes: minutos,
      // Repetir un subnivel no cuenta como lección del día: la meta diaria se
      // cumpliría rejugando el mismo tres veces.
      completedCount: primeraVez ? 1 : 0,
    });

    return {
      stars: estrellas,
      score: Math.round(acotado * 100),
      xpEarned: xp,
      firstTime: primeraVez,
      totalXp: actividad.totalXp,
      streak: actividad.streak,
      streakExtended: actividad.streakExtended,
    };
  }

  /**
   * Aterriza al usuario en el mundo de su nivel real (especificación §3.3).
   *
   * Los mundos anteriores se dan por hechos para que no tenga que jugárselos,
   * pero con 0 estrellas y marcados como `viaPlacement`: no los ha ganado, y
   * el mapa no debe presumir de un progreso que nadie hizo. Puede volver a
   * jugarlos cuando quiera y entonces sí sumarán.
   */
  async landFromPlacement(userId: string, level: CefrLevel): Promise<number> {
    const destino = LEVEL_TO_WORLD[level] ?? 1;
    if (destino <= 1) return 0;

    const previos = await this.prisma.sublevel.findMany({
      where: {
        level: {
          isPublished: true,
          world: { isPublished: true, order: { lt: destino } },
        },
      },
      select: { id: true },
    });
    if (previos.length === 0) return 0;

    // No se pisa lo ya jugado: quien tenga estrellas se las queda.
    const yaTiene = new Set(
      (
        await this.prisma.userSublevelProgress.findMany({
          where: { userId, sublevelId: { in: previos.map((s) => s.id) } },
          select: { sublevelId: true },
        })
      ).map((r) => r.sublevelId),
    );

    const nuevos = previos.filter((s) => !yaTiene.has(s.id));
    if (nuevos.length === 0) return 0;

    await this.prisma.userSublevelProgress.createMany({
      data: nuevos.map((s) => ({
        userId,
        sublevelId: s.id,
        stars: 0,
        bestScore: 0,
        attempts: 0,
        viaPlacement: true,
        completedAt: new Date(),
      })),
      skipDuplicates: true,
    });

    this.logger.log(
      `Nivel ${level}: ${nuevos.length} subniveles dados por hechos hasta el mundo ${destino}`,
    );
    return nuevos.length;
  }

  /** El estado de un subnivel según el mapa recalculado. */
  private async stateOf(userId: string, sublevelId: string) {
    const mapa = await this.getMap(userId);
    for (const w of mapa.worlds) {
      for (const l of w.levels) {
        const s = l.sublevels.find((x) => x.id === sublevelId);
        if (s) return s.status;
      }
    }
    return 'LOCKED' as const;
  }
}

export type GameMap = Awaited<ReturnType<GameService['getMap']>>;
export type { WorldState };
