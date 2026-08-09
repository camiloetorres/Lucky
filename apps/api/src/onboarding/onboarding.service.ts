import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { OnboardingStep, type OnboardingSession } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { DeclareLevelDto, UpdateGoalDto, UpdateInterestsDto } from './dto/onboarding.dto';

/** Las sesiones anónimas sin merge se purgan a los 30 días. */
const SESSION_TTL_DAYS = 30;

@Injectable()
export class OnboardingService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Paso [0]. Crea la sesión anónima. Regla de oro: no se pide registro hasta
   * después del test, así que todo lo de los pasos [1]-[6] cuelga de aquí.
   */
  async createSession(timezone?: string): Promise<OnboardingSession> {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + SESSION_TTL_DAYS);

    return this.prisma.onboardingSession.create({
      data: { timezone, expiresAt, step: OnboardingStep.STARTED },
    });
  }

  async getSession(id: string): Promise<OnboardingSession> {
    const session = await this.prisma.onboardingSession.findUnique({ where: { id } });
    if (!session) throw new NotFoundException('Sesión de onboarding no encontrada');
    return session;
  }

  /** Pasos [1] y [2]: motivación y compromiso diario. */
  async updateGoal(id: string, dto: UpdateGoalDto): Promise<OnboardingSession> {
    await this.assertOpen(id);

    return this.prisma.onboardingSession.update({
      where: { id },
      data: {
        reason: dto.reason,
        reasonOther: dto.reasonOther,
        dailyMinutesGoal: dto.dailyMinutesGoal,
        step: OnboardingStep.GOAL_SET,
      },
    });
  }

  /** Paso [3]: intereses. */
  async updateInterests(id: string, dto: UpdateInterestsDto): Promise<OnboardingSession> {
    await this.assertOpen(id);

    // Que los ids existan de verdad: si no, la ruta de aprendizaje se
    // construiría sobre intereses fantasma.
    const found = await this.prisma.interest.count({
      where: { id: { in: dto.interestIds }, isActive: true },
    });
    if (found !== dto.interestIds.length) {
      throw new BadRequestException('Alguno de los intereses no existe');
    }

    return this.prisma.onboardingSession.update({
      where: { id },
      data: { interestIds: dto.interestIds, step: OnboardingStep.INTERESTS_SET },
    });
  }

  /** Paso [4]: autodeclaración de nivel. */
  async declareLevel(id: string, dto: DeclareLevelDto): Promise<OnboardingSession> {
    await this.assertOpen(id);

    return this.prisma.onboardingSession.update({
      where: { id },
      data: { declaredBeginner: dto.isBeginner, step: OnboardingStep.LEVEL_DECLARED },
    });
  }

  /** Catálogo del paso [3]. */
  async listInterests() {
    return this.prisma.interest.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      select: { id: true, slug: true, nameEs: true, emoji: true },
    });
  }

  /** Una sesión ya fusionada con una cuenta no se puede seguir editando. */
  private async assertOpen(id: string): Promise<OnboardingSession> {
    const session = await this.getSession(id);
    if (session.mergedAt) {
      throw new BadRequestException('Esta sesión ya se guardó en una cuenta');
    }
    return session;
  }
}
