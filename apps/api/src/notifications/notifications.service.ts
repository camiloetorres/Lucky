import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  NotificationChannel,
  NotificationStatus,
  type NotificationPreference,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Envío de avances y recordatorios.
 *
 * Todo mensaje pasa por `NotificationLog`, incluso los que no se envían: es la
 * única forma de auditar por qué alguien recibió algo, y WhatsApp se cobra por
 * conversación iniciada, así que el costo se registra por mensaje.
 *
 * Sin credenciales de Meta, los mensajes se encolan como QUEUED y se registran
 * en el log de la aplicación. Cuando se configure WhatsApp Cloud API, solo
 * cambia `deliver()`.
 */

/** Plantillas. Meta exige plantillas aprobadas para iniciar conversación. */
export const TEMPLATES = {
  /** Después de una clase: qué hizo y qué le falta. */
  lessonDone: 'clase_completada',
  /** No se conecta desde hace días. */
  comeBack: 'vuelve_a_practicar',
  /** Resumen semanal de avance. */
  weeklyProgress: 'avance_semanal',
} as const;

export type TemplateKey = (typeof TEMPLATES)[keyof typeof TEMPLATES];

/** Días sin conectarse antes de mandar el primer recordatorio. */
export const IDLE_DAYS_BEFORE_REMINDER = 3;

/**
 * WhatsApp no se ofrece el primer día: Meta penaliza los opt-in masivos que
 * luego nadie usa, y el usuario que acaba de registrarse todavía no tiene nada
 * que contar. Ver ROBIN-CONTEXT, decisión 3.
 */
export const DAYS_BEFORE_FIRST_WHATSAPP = 1;

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly enabled: boolean;
  private readonly phoneNumberId?: string;
  private readonly accessToken?: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.phoneNumberId = config.get<string>('WHATSAPP_PHONE_NUMBER_ID') || undefined;
    this.accessToken = config.get<string>('WHATSAPP_ACCESS_TOKEN') || undefined;
    this.enabled =
      config.get<string>('WHATSAPP_ENABLED') === 'true' &&
      Boolean(this.phoneNumberId && this.accessToken);

    if (!this.enabled) {
      this.logger.warn(
        'WhatsApp desactivado: los mensajes se encolan pero no se envían. ' +
          'Faltan WHATSAPP_ENABLED, WHATSAPP_PHONE_NUMBER_ID o WHATSAPP_ACCESS_TOKEN.',
      );
    }
  }

  /**
   * Avisa por WhatsApp de que terminó una clase. Se llama al cerrar la clase,
   * en segundo plano: el usuario no debe esperar a que salga el mensaje.
   */
  async notifyLessonDone(params: {
    userId: string;
    titleEs: string;
    xpEarned: number;
    streak: number;
    weekProgress: string;
  }): Promise<void> {
    await this.queue({
      userId: params.userId,
      template: TEMPLATES.lessonDone,
      payload: {
        clase: params.titleEs,
        xp: params.xpEarned,
        racha: params.streak,
        progreso: params.weekProgress,
      },
    });
  }

  /** Recordatorio para quien lleva días sin aparecer. Lo dispara un job. */
  async notifyComeBack(userId: string, daysAway: number): Promise<void> {
    await this.queue({
      userId,
      template: TEMPLATES.comeBack,
      payload: { dias: daysAway },
    });
  }

  /**
   * Quiénes llevan días sin conectarse y aceptan WhatsApp. Es lo que consume
   * el job de recordatorios; vive aquí para que la regla de "cuándo molestar"
   * esté en un solo sitio.
   */
  async findIdleUsers(days = IDLE_DAYS_BEFORE_REMINDER) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    return this.prisma.user.findMany({
      where: {
        deletedAt: null,
        lastActiveAt: { lt: cutoff },
        notificationPrefs: { whatsappEnabled: true, whatsappOptOutAt: null },
      },
      select: { id: true, name: true, lastActiveAt: true },
      take: 500,
    });
  }

  // ---------------------------------------------------------------------------

  /**
   * Registra el mensaje y lo intenta enviar. Un fallo de envío no puede tumbar
   * lo que estaba haciendo el usuario, así que aquí nunca se lanza.
   */
  private async queue(params: {
    userId: string;
    template: TemplateKey;
    payload: Record<string, unknown>;
  }): Promise<void> {
    const prefs = await this.prisma.notificationPreference.findUnique({
      where: { userId: params.userId },
    });

    if (!this.canSend(prefs)) return;

    const log = await this.prisma.notificationLog.create({
      data: {
        userId: params.userId,
        channel: NotificationChannel.WHATSAPP,
        template: params.template,
        payload: params.payload as never,
        status: NotificationStatus.QUEUED,
      },
    });

    if (!this.enabled) {
      this.logger.log(
        `[simulado] WhatsApp "${params.template}" a ${prefs!.whatsappPhone}: ` +
          JSON.stringify(params.payload),
      );
      return;
    }

    try {
      const messageId = await this.deliver(prefs!.whatsappPhone!, params.template, params.payload);
      await this.prisma.notificationLog.update({
        where: { id: log.id },
        data: {
          status: NotificationStatus.SENT,
          providerMessageId: messageId,
          sentAt: new Date(),
        },
      });
    } catch (error) {
      this.logger.error(`No se pudo enviar "${params.template}" a ${params.userId}`, error);
      await this.prisma.notificationLog.update({
        where: { id: log.id },
        data: {
          status: NotificationStatus.FAILED,
          error: error instanceof Error ? error.message : 'desconocido',
        },
      });
    }
  }

  /** Las tres condiciones que Meta exige antes de escribirle a alguien. */
  private canSend(prefs: NotificationPreference | null): boolean {
    if (!prefs) return false;
    if (!prefs.whatsappEnabled) return false;
    if (!prefs.whatsappPhone) return false;
    // Sin sello de opt-in no hay consentimiento demostrable.
    if (!prefs.whatsappOptInAt) return false;
    // Quien se dio de baja no vuelve a recibir nada.
    if (prefs.whatsappOptOutAt) return false;
    return true;
  }

  /** La llamada real a WhatsApp Cloud API. */
  private async deliver(
    phone: string,
    template: TemplateKey,
    payload: Record<string, unknown>,
  ): Promise<string> {
    const response = await fetch(
      `https://graph.facebook.com/v21.0/${this.phoneNumberId}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: phone.replace(/^\+/, ''),
          type: 'template',
          template: {
            name: template,
            language: { code: 'es' },
            components: [
              {
                type: 'body',
                parameters: Object.values(payload).map((value) => ({
                  type: 'text',
                  text: String(value),
                })),
              },
            ],
          },
        }),
      },
    );

    const body = (await response.json()) as {
      messages?: Array<{ id: string }>;
      error?: { message?: string };
    };

    if (!response.ok) {
      throw new Error(body.error?.message ?? `WhatsApp respondió ${response.status}`);
    }

    return body.messages?.[0]?.id ?? 'sin-id';
  }
}
