import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CefrLevel, OnboardingStep, Plan, type User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const LEVEL_ORDER: CefrLevel[] = [
  CefrLevel.A1,
  CefrLevel.A2,
  CefrLevel.B1,
  CefrLevel.B2,
  CefrLevel.C1,
  CefrLevel.C2,
];

@Injectable()
export class TutorsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Paso [8]. Devuelve todos los tutores, marcando cuáles están bloqueados y
   * por qué. Los premium se muestran con candado a propósito: es el primer
   * roce con el paywall, suave.
   */
  async list(user?: User) {
    const plan = user ? await this.planOf(user.id) : Plan.FREE;
    const level = user?.currentLevel ?? CefrLevel.A1;

    const tutors = await this.prisma.tutor.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      select: {
        id: true,
        slug: true,
        name: true,
        gender: true,
        accent: true,
        avatarKey: true,
        imageUrl: true,
        personaEs: true,
        sampleAudioUrl: true,
        isPremiumOnly: true,
        minLevel: true,
      },
    });

    return tutors.map((tutor) => {
      const needsPremium = tutor.isPremiumOnly && plan !== Plan.PREMIUM;
      const needsLevel = tutor.minLevel ? rank(level) < rank(tutor.minLevel) : false;

      return {
        ...tutor,
        locked: needsPremium || needsLevel,
        lockReason: needsPremium
          ? ('PREMIUM' as const)
          : needsLevel
            ? ('LEVEL' as const)
            : null,
      };
    });
  }

  /** PATCH /users/me/tutor */
  async select(user: User, tutorId: string) {
    const tutor = await this.prisma.tutor.findUnique({ where: { id: tutorId } });
    if (!tutor || !tutor.isActive) throw new NotFoundException('Tutor no encontrado');

    const plan = await this.planOf(user.id);
    if (tutor.isPremiumOnly && plan !== Plan.PREMIUM) {
      throw new BadRequestException('Este tutor es solo para Premium');
    }
    if (tutor.minLevel && rank(user.currentLevel) < rank(tutor.minLevel)) {
      throw new BadRequestException(`Este tutor se desbloquea en nivel ${tutor.minLevel}`);
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        selectedTutorId: tutor.id,
        onboardingStep:
          user.onboardingStep === OnboardingStep.ACCOUNT_CREATED
            ? OnboardingStep.TUTOR_SELECTED
            : user.onboardingStep,
      },
    });

    return { tutorId: tutor.id, name: tutor.name };
  }

  private async planOf(userId: string): Promise<Plan> {
    const subscription = await this.prisma.subscription.findUnique({ where: { userId } });
    return subscription?.plan ?? Plan.FREE;
  }
}

function rank(level: CefrLevel): number {
  return LEVEL_ORDER.indexOf(level);
}
