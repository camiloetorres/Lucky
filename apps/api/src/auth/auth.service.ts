import { randomBytes, createHash } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import {
  CefrLevel,
  OnboardingStep,
  Plan,
  PlacementTestStatus,
  SkillType,
  type OnboardingSession,
  type User,
} from '@prisma/client';
import { combineLevels } from '../common/cefr-levels';
import { GameService } from '../game/game.service';
import { LearningPathService } from '../learning-path/learning-path.service';
import { PrismaService } from '../prisma/prisma.service';
import { StudyPlanService } from '../study-plan/study-plan.service';
import type { LoginDto, RegisterDto } from './dto/auth.dto';

const BCRYPT_ROUNDS = 12;
const REFRESH_TOKEN_DAYS = 30;

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly learningPath: LearningPathService,
    private readonly studyPlan: StudyPlanService,
    private readonly game: GameService,
  ) {}

  /**
   * Paso [7]: "Guarda tu progreso", nunca "Regístrate".
   *
   * Aquí ocurre el merge: todo lo que el usuario hizo como anónimo (metas,
   * intereses, resultado del test) pasa a su cuenta. Si esto fallara, el
   * usuario perdería los 3 minutos que acaba de invertir, así que va todo
   * dentro de una transacción.
   */
  async register(
    dto: RegisterDto,
  ): Promise<{ user: PublicUser; tokens: AuthTokens; planSaved: boolean }> {
    const email = dto.email.toLowerCase().trim();

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('Ya existe una cuenta con este correo');

    const session = dto.sessionId ? await this.loadSession(dto.sessionId) : null;
    const [placement, speaking, tutorId] = session
      ? await Promise.all([
          this.latestPlacement(session.id),
          this.latestSpeaking(session.id),
          this.tutorFromSession(session.id),
        ])
      : [null, null, await this.defaultTutorId()];

    // Hacen falta las dos cosas: la casilla marcada y un número. Una sola no
    // vale como consentimiento.
    const whatsappOptIn = Boolean(dto.whatsappOptIn && dto.whatsappPhone);

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    // El nivel final combina lo que reconoce por escrito con lo que logra
    // hablar. Sin prueba oral se queda con el del test.
    const writtenLevel = placement?.resultLevel ?? CefrLevel.A1;
    const level = speaking ? combineLevels(writtenLevel, speaking.cefrLevel) : writtenLevel;

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email,
          passwordHash,
          // Si ya se presentó en la entrevista, no se le vuelve a preguntar.
          name: dto.name ?? session?.userName ?? null,
          timezone: dto.timezone ?? session?.timezone ?? 'America/Bogota',
          currentLevel: level,
          onboardingStep: OnboardingStep.ACCOUNT_CREATED,
          // Se queda con el tutor que ya lo entrevistó: no tendría sentido
          // pedirle que elija tutor a alguien que lleva media hora hablando
          // con Lucky. Puede cambiarlo después desde su perfil.
          selectedTutorId: tutorId,
          // Todo el mundo arranca con su racha y su plan gratis creados: evita
          // ramas de "y si no existe" por toda la app.
          streak: { create: {} },
          subscription: { create: { plan: Plan.FREE } },
          // WhatsApp solo se activa si el usuario marcó la casilla Y dejó un
          // número. Meta suspende cuentas por opt-in ambiguo, así que el sello
          // `whatsappOptInAt` es lo que prueba que fue explícito.
          notificationPrefs: {
            create: {
              timezone: dto.timezone ?? session?.timezone ?? 'America/Bogota',
              ...(whatsappOptIn
                ? {
                    whatsappEnabled: true,
                    whatsappPhone: dto.whatsappPhone,
                    whatsappOptInAt: new Date(),
                  }
                : {}),
            },
          },
        },
      });

      if (session) {
        if (session.reason && session.dailyMinutesGoal) {
          await tx.userGoal.create({
            data: {
              userId: created.id,
              reason: session.reason,
              reasonOther: session.reasonOther,
              dailyMinutesGoal: session.dailyMinutesGoal,
              // Lo que salió de la entrevista con el tutor.
              examTarget: session.examTarget,
              targetBand: session.targetBand,
              examDate: session.examDate,
              motivationEs: session.motivationEs,
            },
          });
        }

        if (session.interestIds.length > 0) {
          await tx.userInterest.createMany({
            data: session.interestIds.map((interestId, rank) => ({
              userId: created.id,
              interestId,
              rank,
            })),
            skipDuplicates: true,
          });
        }

        // Todo lo que hizo como anónimo pasa a ser suyo: el test, la prueba
        // oral y las conversaciones (entrevista incluida).
        await Promise.all([
          tx.placementTest.updateMany({
            where: { sessionId: session.id },
            data: { userId: created.id },
          }),
          tx.speakingAssessment.updateMany({
            where: { sessionId: session.id },
            data: { userId: created.id },
          }),
          tx.conversation.updateMany({
            where: { sessionId: session.id },
            data: { userId: created.id },
          }),
        ]);

        await tx.onboardingSession.update({
          where: { id: session.id },
          data: { userId: created.id, mergedAt: new Date(), step: OnboardingStep.ACCOUNT_CREATED },
        });
      }

      return created;
    });

    // La ruta y el plan se construyen fuera de la transacción: si fallan, la
    // cuenta ya existe y se pueden regenerar. No vale la pena bloquear el
    // registro por esto.
    try {
      await this.learningPath.generate(user.id, extractWeakSkills(placement?.breakdown));
    } catch (error) {
      this.logger.error(`No se pudo generar la ruta del usuario ${user.id}`, error);
    }

    // El test de nivelación le abre la expedición donde de verdad está, en vez
    // de obligarle a empezar por "Hello!" a un B2.
    try {
      await this.game.landFromPlacement(user.id, user.currentLevel);
    } catch (error) {
      this.logger.error(`No se pudo aterrizar al usuario ${user.id} en su mundo`, error);
    }

    // Se adopta el plan que el usuario aprobó antes de registrarse, no uno
    // nuevo: es el que acaba de leer y por el que decidió crear la cuenta.
    let planSaved = false;
    if (session?.planPreview) {
      try {
        planSaved = (await this.studyPlan.adoptFromSession(user.id, session.planPreview)) !== null;
      } catch (error) {
        this.logger.error(`No se pudo guardar el plan del usuario ${user.id}`, error);
      }
    }

    return { user: toPublicUser(user), tokens: await this.issueTokens(user), planSaved };
  }

  async login(dto: LoginDto): Promise<{ user: PublicUser; tokens: AuthTokens }> {
    const email = dto.email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({ where: { email } });

    // Mismo mensaje exista o no la cuenta: no revelar qué correos hay
    // registrados. El hash falso mantiene constante el tiempo de respuesta.
    if (!user?.passwordHash) {
      await bcrypt.compare(dto.password, '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidin');
      throw new UnauthorizedException('Correo o contraseña incorrectos');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Correo o contraseña incorrectos');

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastActiveAt: new Date() },
    });

    return { user: toPublicUser(user), tokens: await this.issueTokens(user) };
  }

  /** Rota el refresh token: el viejo se revoca al usarlo. */
  async refresh(refreshToken: string): Promise<AuthTokens> {
    const tokenHash = hashToken(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Sesión expirada, vuelve a entrar');
    }

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    return this.issueTokens(stored.user);
  }

  async logout(refreshToken: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  // ---------------------------------------------------------------------------

  private async issueTokens(user: User): Promise<AuthTokens> {
    const accessToken = await this.jwt.signAsync({ sub: user.id, email: user.email });

    // El refresh token se guarda hasheado: si se filtra la base, no sirve.
    const refreshToken = randomBytes(48).toString('base64url');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_DAYS);

    await this.prisma.refreshToken.create({
      data: { userId: user.id, tokenHash: hashToken(refreshToken), expiresAt },
    });

    return { accessToken, refreshToken };
  }

  private async loadSession(sessionId: string): Promise<OnboardingSession | null> {
    const session = await this.prisma.onboardingSession.findUnique({ where: { id: sessionId } });
    // Una sesión inválida no debe impedir registrarse: se pierde la
    // personalización, no la cuenta.
    if (!session) this.logger.warn(`Sesión de onboarding ${sessionId} no encontrada en el merge`);
    if (session?.mergedAt) return null;
    return session;
  }

  private async latestPlacement(sessionId: string) {
    return this.prisma.placementTest.findFirst({
      where: {
        sessionId,
        status: { in: [PlacementTestStatus.COMPLETED, PlacementTestStatus.SKIPPED] },
      },
      orderBy: { completedAt: 'desc' },
    });
  }

  /**
   * El tutor con el que ya habló durante el onboarding. Si por lo que sea no
   * hubo conversación, cae en el tutor por defecto: un usuario sin tutor no
   * puede abrir una conversación, y eso rompería la app nada más entrar.
   */
  private async tutorFromSession(sessionId: string): Promise<string | null> {
    const conversation = await this.prisma.conversation.findFirst({
      where: { sessionId },
      orderBy: { startedAt: 'asc' },
      select: { tutorId: true },
    });

    return conversation?.tutorId ?? (await this.defaultTutorId());
  }

  private async defaultTutorId(): Promise<string | null> {
    const tutor = await this.prisma.tutor.findFirst({
      where: { isActive: true, isPremiumOnly: false },
      orderBy: { sortOrder: 'asc' },
      select: { id: true },
    });
    return tutor?.id ?? null;
  }

  private async latestSpeaking(sessionId: string) {
    return this.prisma.speakingAssessment.findFirst({
      where: { sessionId },
      orderBy: { createdAt: 'desc' },
      select: { cefrLevel: true, overallBand: true },
    });
  }
}

export interface PublicUser {
  id: string;
  email: string;
  name: string | null;
  currentLevel: CefrLevel;
  onboardingStep: OnboardingStep;
  selectedTutorId: string | null;
  totalXp: number;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    currentLevel: user.currentLevel,
    onboardingStep: user.onboardingStep,
    selectedTutorId: user.selectedTutorId,
    totalXp: user.totalXp,
  };
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Lee las habilidades débiles del breakdown guardado por el motor. */
function extractWeakSkills(breakdown: unknown): SkillType[] {
  if (!breakdown || typeof breakdown !== 'object') return [];
  const weak = (breakdown as { weakSkills?: unknown }).weakSkills;
  if (!Array.isArray(weak)) return [];

  const valid = Object.values(SkillType) as string[];
  return weak.filter((s): s is SkillType => typeof s === 'string' && valid.includes(s));
}
