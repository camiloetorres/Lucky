import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { NotificationChannel } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService, TEMPLATES } from './notifications.service';

/**
 * Los recordatorios a quien lleva días sin aparecer.
 *
 * Corre cada hora, no una vez al día: los usuarios están en zonas horarias
 * distintas y cada uno eligió a qué hora quiere que le escriban. Un solo cron
 * diario le mandaría el recordatorio a las 3 de la mañana a media base.
 *
 * Cada ejecución solo toca a quien, en SU hora local, es justo la hora que
 * pidió. Así "las 7 de la tarde" significa las 7 de la tarde de verdad.
 */

/** No se vuelve a insistir a alguien hasta que pasen estos días. */
export const DAYS_BETWEEN_REMINDERS = 3;

/** Tope por ejecución. Un pico de envíos a Meta se paga caro. */
const MAX_PER_RUN = 200;

@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR, { name: 'recordatorios' })
  async sendDueReminders(): Promise<void> {
    const candidates = await this.notifications.findIdleUsers();
    if (candidates.length === 0) return;

    const ids = candidates.map((u) => u.id);

    const [prefs, recent] = await Promise.all([
      this.prisma.notificationPreference.findMany({
        where: { userId: { in: ids } },
        select: { userId: true, reminderHour: true, timezone: true },
      }),
      // A quién ya se le escribió hace poco: no se insiste todos los días.
      this.prisma.notificationLog.findMany({
        where: {
          userId: { in: ids },
          channel: NotificationChannel.WHATSAPP,
          template: TEMPLATES.comeBack,
          createdAt: { gte: daysAgo(DAYS_BETWEEN_REMINDERS) },
        },
        select: { userId: true },
      }),
    ]);

    const alreadyNudged = new Set(recent.map((r) => r.userId));
    const prefsByUser = new Map(prefs.map((p) => [p.userId, p]));

    let sent = 0;

    for (const user of candidates) {
      if (sent >= MAX_PER_RUN) break;
      if (alreadyNudged.has(user.id)) continue;

      const pref = prefsByUser.get(user.id);
      if (!pref) continue;
      if (localHour(pref.timezone) !== pref.reminderHour) continue;

      await this.notifications.notifyComeBack(user.id, daysSince(user.lastActiveAt));
      sent++;
    }

    if (sent > 0) {
      this.logger.log(`Recordatorios encolados: ${sent} de ${candidates.length} inactivos`);
    }
  }
}

/**
 * La hora que es ahora mismo donde vive el usuario. Una zona horaria inválida
 * no puede tumbar el job entero: se cae a UTC y ese usuario recibirá su aviso
 * a una hora rara, que es mejor que dejar a todos sin aviso.
 */
export function localHour(timezone: string, now = new Date()): number {
  try {
    return Number(
      new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        hour: 'numeric',
        hour12: false,
      }).format(now),
    );
  } catch {
    return now.getUTCHours();
  }
}

function daysAgo(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
}

function daysSince(date: Date | null): number {
  if (!date) return 0;
  return Math.floor((Date.now() - date.getTime()) / (24 * 60 * 60 * 1000));
}
