import { BadRequestException, Injectable } from '@nestjs/common';
import { OnboardingStep, type User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProgressService } from '../progress/progress.service';
import type { UpdateNotificationsDto } from './dto/users.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly progress: ProgressService,
  ) {}

  /**
   * Paso [9]. WhatsApp requiere opt-in explícito y separado: Meta suspende
   * cuentas por opt-ins ambiguos y cada mensaje cuesta dinero. Solo se sella
   * `whatsappOptInAt` cuando el usuario lo activa de verdad, y hace falta
   * teléfono.
   */
  async updateNotifications(user: User, dto: UpdateNotificationsDto) {
    const current = await this.prisma.notificationPreference.findUnique({
      where: { userId: user.id },
    });

    if (dto.whatsappEnabled && !dto.whatsappPhone && !current?.whatsappPhone) {
      throw new BadRequestException('Para recibir WhatsApp hace falta un número de teléfono');
    }

    const turningOn = dto.whatsappEnabled && !current?.whatsappEnabled;
    const turningOff = dto.whatsappEnabled === false && current?.whatsappEnabled;

    const prefs = await this.prisma.notificationPreference.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        reminderHour: dto.reminderHour,
        reminderMinute: dto.reminderMinute ?? 0,
        timezone: dto.timezone ?? user.timezone,
        pushEnabled: dto.pushEnabled ?? true,
        emailEnabled: dto.emailEnabled ?? true,
        whatsappEnabled: dto.whatsappEnabled ?? false,
        whatsappPhone: dto.whatsappPhone,
        whatsappOptInAt: dto.whatsappEnabled ? new Date() : null,
      },
      update: {
        reminderHour: dto.reminderHour,
        reminderMinute: dto.reminderMinute ?? 0,
        timezone: dto.timezone ?? user.timezone,
        pushEnabled: dto.pushEnabled ?? true,
        emailEnabled: dto.emailEnabled ?? true,
        whatsappEnabled: dto.whatsappEnabled ?? false,
        ...(dto.whatsappPhone ? { whatsappPhone: dto.whatsappPhone } : {}),
        ...(turningOn ? { whatsappOptInAt: new Date(), whatsappOptOutAt: null } : {}),
        ...(turningOff ? { whatsappOptOutAt: new Date() } : {}),
      },
    });

    // Con los recordatorios puestos, el onboarding solo espera la primera lección.
    if (user.onboardingStep === OnboardingStep.TUTOR_SELECTED) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { onboardingStep: OnboardingStep.NOTIFICATIONS_SET },
      });
    }

    return prefs;
  }

  async getNotifications(userId: string) {
    return this.prisma.notificationPreference.findUnique({ where: { userId } });
  }

  /** Estado completo para la pantalla principal. */
  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        goal: true,
        streak: true,
        subscription: true,
        selectedTutor: {
          select: { id: true, name: true, slug: true, accent: true, avatarKey: true },
        },
        interests: { include: { interest: true }, orderBy: { rank: 'asc' } },
      },
    });
    if (!user) return null;

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      currentLevel: user.currentLevel,
      onboardingStep: user.onboardingStep,
      totalXp: user.totalXp,
      tutor: user.selectedTutor,
      plan: user.subscription?.plan ?? 'FREE',
      dailyMinutesGoal: user.goal?.dailyMinutesGoal ?? 10,
      // El examen es lo que da urgencia a la pantalla principal: sin esto, el
      // usuario que se juega la residencia ve la app como un juego más.
      exam: {
        target: user.goal?.examTarget ?? 'NONE',
        targetBand: user.goal?.targetBand ?? null,
        date: user.goal?.examDate ?? null,
        weeksLeft: user.goal?.examDate ? weeksUntil(user.goal.examDate) : null,
      },
      motivationEs: user.goal?.motivationEs ?? null,
      streak: {
        current: user.streak?.currentStreak ?? 0,
        longest: user.streak?.longestStreak ?? 0,
      },
      interests: user.interests.map((ui) => ({
        id: ui.interest.id,
        slug: ui.interest.slug,
        nameEs: ui.interest.nameEs,
        emoji: ui.interest.emoji,
      })),
    };
  }

  /** Tareas del día para la pantalla principal. */
  async getDailyTasks(userId: string) {
    // Se crean al mirarlas si aún no existen: así el usuario que vuelve tras
    // una semana encuentra sus tareas de hoy, no las de la última vez.
    await this.progress.ensureTodayTasks(userId);

    const today = new Date();
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));

    return this.prisma.dailyTask.findMany({
      where: { userId, date },
      orderBy: { type: 'asc' },
    });
  }
}

/** Semanas que faltan para el examen. Nunca negativo: 0 es "ya llegó". */
function weeksUntil(date: Date): number {
  const ms = date.getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / (7 * 24 * 60 * 60 * 1000)));
}
