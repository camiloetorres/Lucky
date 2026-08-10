import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  CefrLevel,
  ExamTarget,
  SkillType,
  StudyItemStatus,
  StudyPlanStatus,
  type Prisma,
} from '@prisma/client';
import { combineLevels, nextLevel } from '../common/cefr-levels';
import { ClaudeService } from '../conversations/claude.service';
import { studyPlanPrompt } from '../conversations/prompts';
import { cefrToBand, examLabel, planWeeks } from '../exam/ielts';
import { PrismaService } from '../prisma/prisma.service';
import { ProgressService, lessonXp } from '../progress/progress.service';
import { STUDY_PLAN_SCHEMA, type StudyPlanExtraction } from './study-plan.schema';

/** Por debajo de esto, una habilidad se considera rezagada en el test. */
const WEAK_SKILL_THRESHOLD = 55;

/**
 * Cuántas semanas se desglosan en clases concretas. El resto del plan existe
 * como tema semanal y se detalla cuando toque.
 *
 * Cuatro semanas es lo que el usuario puede abarcar mentalmente, y coincide
 * con el punto en que su nivel ya ha cambiado lo bastante como para que el
 * detalle original hubiera quedado obsoleto igualmente.
 */
const DETAILED_WEEKS = 4;

/** Tope duro de clases persistidas, por si el modelo se pasa de la raya. */
const MAX_ITEMS = 40;

@Injectable()
export class StudyPlanService {
  private readonly logger = new Logger(StudyPlanService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly claude: ClaudeService,
    private readonly progress: ProgressService,
  ) {}

  /**
   * Diseña el programa. Junta todo lo que se sabe del usuario —entrevista,
   * test adaptativo, prueba oral e intereses— y se lo da al tutor para que
   * lo convierta en semanas y clases concretas.
   */
  async generate(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        goal: true,
        interests: { orderBy: { rank: 'asc' }, include: { interest: true } },
        selectedTutor: true,
      },
    });
    if (!user) throw new NotFoundException('Usuario no encontrado');

    const [speaking, placement] = await Promise.all([
      this.prisma.speakingAssessment.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.placementTest.findFirst({
        where: { userId, status: 'COMPLETED' },
        orderBy: { completedAt: 'desc' },
        select: { resultLevel: true, breakdown: true, theta: true },
      }),
    ]);

    const examTarget = user.goal?.examTarget ?? ExamTarget.NONE;
    const weakSkills = this.detectWeakSkills(placement?.breakdown, speaking);

    const weeks = planWeeks({
      examDate: user.goal?.examDate,
      startLevel: user.currentLevel,
      // Sin examen, se apunta un nivel por encima del actual.
      targetLevel: nextLevel(user.currentLevel),
    });

    const dossier = this.buildDossier({
      name: user.name,
      level: user.currentLevel,
      dailyMinutesGoal: user.goal?.dailyMinutesGoal ?? 10,
      motivationEs: user.goal?.motivationEs,
      examTarget,
      targetBand: user.goal?.targetBand,
      examDate: user.goal?.examDate,
      interests: user.interests.map((i) => i.interest.nameEs),
      weakSkills,
      weeks,
      placementBreakdown: placement?.breakdown,
      speaking,
    });

    const plan = await this.claude.extract<StudyPlanExtraction>({
      systemPrompt: studyPlanPrompt(examTarget, DETAILED_WEEKS),
      userContent: dossier,
      schema: STUDY_PLAN_SCHEMA,
      // Diseñar el plan es la decisión más cara de deshacer: aquí sí se paga.
      effort: 'high',
    });

    return this.persist(userId, {
      plan,
      weeks,
      examTarget,
      targetBand: user.goal?.targetBand ?? null,
      examDate: user.goal?.examDate ?? null,
      startLevel: user.currentLevel,
      weakSkills,
    });
  }

  /**
   * Vista previa del plan desde la sesión anónima, sin persistir nada.
   *
   * Existe por la regla de oro del onboarding: primero se le enseña al usuario
   * el programa que le hemos diseñado, y solo entonces se le pide la cuenta
   * para guardarlo. Pedirle el correo antes de enseñarle nada cuesta funnel.
   */
  async preview(sessionId: string) {
    const session = await this.prisma.onboardingSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) throw new NotFoundException('Sesión de onboarding no encontrada');

    const [placement, speaking, interests] = await Promise.all([
      this.prisma.placementTest.findFirst({
        where: { sessionId, status: { in: ['COMPLETED', 'SKIPPED'] } },
        orderBy: { completedAt: 'desc' },
        select: { resultLevel: true, breakdown: true },
      }),
      this.prisma.speakingAssessment.findFirst({
        where: { sessionId },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.interest.findMany({
        where: { id: { in: session.interestIds } },
        select: { id: true, nameEs: true },
      }),
    ]);

    const writtenLevel = placement?.resultLevel ?? CefrLevel.A1;
    const level = speaking ? combineLevels(writtenLevel, speaking.cefrLevel) : writtenLevel;
    const examTarget = session.examTarget;
    const weakSkills = this.detectWeakSkills(placement?.breakdown, speaking);

    const weeks = planWeeks({
      examDate: session.examDate,
      startLevel: level,
      targetLevel: nextLevel(level),
    });

    const plan = await this.claude.extract<StudyPlanExtraction>({
      systemPrompt: studyPlanPrompt(examTarget, DETAILED_WEEKS),
      userContent: this.buildDossier({
        name: null,
        level,
        dailyMinutesGoal: session.dailyMinutesGoal ?? 10,
        motivationEs: session.motivationEs,
        examTarget,
        targetBand: session.targetBand,
        examDate: session.examDate,
        interests: interests.map((i) => i.nameEs),
        weakSkills,
        weeks,
        placementBreakdown: placement?.breakdown,
        speaking,
      }),
      schema: STUDY_PLAN_SCHEMA,
      effort: 'high',
    });

    // Se guarda tal cual para poder adoptarlo al crear la cuenta sin volver a
    // llamar al modelo. Ver `adoptFromSession`.
    const snapshot: PlanSnapshot = {
      plan,
      weeks,
      startLevel: level,
      examTarget,
      targetBand: session.targetBand,
      examDate: session.examDate?.toISOString() ?? null,
      weakSkills,
    };

    await this.prisma.onboardingSession.update({
      where: { id: sessionId },
      data: { planPreview: snapshot as unknown as Prisma.InputJsonValue },
    });

    return {
      persisted: false,
      startLevel: level,
      weeks,
      detailedUntilWeek: DETAILED_WEEKS,
      examTarget,
      targetBand: session.targetBand,
      examDate: session.examDate,
      focusSkills: plan.focusSkills.length > 0 ? plan.focusSkills : weakSkills,
      summaryEs: plan.summaryEs,
      targetLevel: plan.targetLevel,
      hoursPerWeek: plan.hoursPerWeek,
      weekThemes: plan.weekThemes,
      weeksBreakdown: groupByWeek(plan.items),
    };
  }

  /**
   * Adopta el plan que el usuario vio antes de registrarse. Lo llama el
   * registro: el plan queda guardado en el mismo instante en que existe la
   * cuenta, sin segunda llamada al modelo ni segunda espera.
   *
   * Devuelve null si no había vista previa, que es el caso de quien se
   * registra sin haber llegado al final del onboarding.
   */
  async adoptFromSession(userId: string, planPreview: Prisma.JsonValue | null) {
    const snapshot = parseSnapshot(planPreview);
    if (!snapshot) return null;

    return this.persist(userId, {
      plan: snapshot.plan,
      weeks: snapshot.weeks,
      examTarget: snapshot.examTarget,
      targetBand: snapshot.targetBand,
      examDate: snapshot.examDate ? new Date(snapshot.examDate) : null,
      startLevel: snapshot.startLevel,
      weakSkills: snapshot.weakSkills,
    });
  }

  /**
   * Adopta el plan de una sesión anónima en una cuenta que YA existe — para
   * quien creó la cuenta rápido (sin pasar por el onboarding) y hace el test
   * de nivel más tarde. Es el mismo camino que usa `register()` para
   * adoptar el plan, pero deliberadamente más angosto: NO regenera la ruta
   * de aprendizaje ni vuelve a aterrizar al usuario en el mapa del juego,
   * porque esos ya existen desde el registro y no hay motivo para tocarlos
   * solo porque ahora se sabe el nivel real. Sí actualiza `currentLevel` —
   * para eso se hizo el test — y migra el test/la prueba oral/las
   * conversaciones de la sesión anónima a la cuenta, igual que `register()`.
   */
  async adoptSessionForUser(userId: string, sessionId: string) {
    const session = await this.prisma.onboardingSession.findUnique({ where: { id: sessionId } });
    if (!session) throw new NotFoundException('Sesión de onboarding no encontrada');

    const snapshot = parseSnapshot(session.planPreview);
    if (!snapshot) {
      throw new BadRequestException('Esta sesión todavía no tiene un plan generado');
    }

    const plan = await this.adoptFromSession(userId, session.planPreview);
    if (!plan) {
      throw new BadRequestException('No se pudo guardar el plan');
    }

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { currentLevel: snapshot.startLevel },
      }),
      this.prisma.placementTest.updateMany({ where: { sessionId }, data: { userId } }),
      this.prisma.speakingAssessment.updateMany({ where: { sessionId }, data: { userId } }),
      this.prisma.conversation.updateMany({ where: { sessionId }, data: { userId } }),
      this.prisma.onboardingSession.update({
        where: { id: sessionId },
        data: { userId, mergedAt: new Date() },
      }),
    ]);

    return { planSaved: true, level: snapshot.startLevel };
  }

  /** El plan vigente, agrupado por semana, que es como lo ve el usuario. */
  async getActive(userId: string) {
    const plan = await this.prisma.studyPlan.findFirst({
      where: { userId, status: StudyPlanStatus.ACTIVE },
      orderBy: { createdAt: 'desc' },
      include: { items: { orderBy: [{ weekNumber: 'asc' }, { sortOrder: 'asc' }] } },
    });
    if (!plan) return null;

    // `items` se sustituye por `weeksBreakdown`, con la misma forma que
    // devuelve `preview`: así la pantalla del plan es la misma antes y después
    // de registrarse. Ojo con no pisar `weeks`, que es la DURACIÓN en semanas.
    const { items, ...rest } = plan;
    const done = items.filter((i) => i.status === StudyItemStatus.DONE).length;

    return {
      ...rest,
      progress: {
        total: items.length,
        done,
        percent: items.length === 0 ? 0 : Math.round((done / items.length) * 100),
      },
      weeksBreakdown: groupByWeek(items),
    };
  }

  /**
   * Marca una clase a mano, para quien la estudió por su cuenta y solo quiere
   * apuntarlo. Suma XP y racha igual que hacerla con el tutor.
   */
  async setItemStatus(userId: string, itemId: string, status: StudyItemStatus) {
    const item = await this.prisma.studyPlanItem.findUnique({
      where: { id: itemId },
      include: { plan: { select: { userId: true } } },
    });
    if (!item) throw new NotFoundException('Clase no encontrada');
    if (item.plan.userId !== userId) {
      throw new NotFoundException('Clase no encontrada');
    }

    // `completedAt` no se borra al desmarcar: es el registro de que esta clase
    // ya se completó una vez. Sin eso, marcar y desmarcar sería una forma de
    // farmear XP indefinidamente.
    const alreadyAwarded = item.completedAt !== null;

    const updated = await this.prisma.studyPlanItem.update({
      where: { id: itemId },
      data: {
        status,
        ...(status === StudyItemStatus.DONE && !alreadyAwarded
          ? { completedAt: new Date() }
          : {}),
      },
    });

    const progress =
      status === StudyItemStatus.DONE && !alreadyAwarded
        ? await this.progress.recordActivity({
            userId,
            xp: lessonXp(item.estimatedMinutes),
            minutes: item.estimatedMinutes,
          })
        : null;

    return { ...updated, progress };
  }

  // ---------------------------------------------------------------------------

  /** Guarda el plan y archiva el anterior: solo hay uno activo a la vez. */
  private async persist(
    userId: string,
    input: {
      plan: StudyPlanExtraction;
      weeks: number;
      examTarget: ExamTarget;
      targetBand: number | null;
      examDate: Date | null;
      startLevel: Prisma.StudyPlanCreateInput['startLevel'];
      weakSkills: SkillType[];
    },
  ) {
    const { plan } = input;

    if (plan.items.length === 0) {
      throw new BadRequestException('El tutor no generó ninguna clase');
    }

    // El orden dentro de cada semana lo da la posición en el array: el tutor
    // ya las devuelve en el orden en que quiere que se hagan.
    const perWeek = new Map<number, number>();
    const items = plan.items
      // Solo se detallan las primeras semanas; si el modelo se pasa, se corta.
      .filter((item) => item.weekNumber <= DETAILED_WEEKS)
      .slice(0, MAX_ITEMS)
      .map((item) => {
        const sortOrder = perWeek.get(item.weekNumber) ?? 0;
        perWeek.set(item.weekNumber, sortOrder + 1);

        return {
          weekNumber: Math.max(1, Math.min(input.weeks, item.weekNumber)),
          sortOrder,
          kind: item.kind,
          skill: item.skill,
          titleEs: item.titleEs,
          titleEn: item.titleEn,
          descriptionEs: item.descriptionEs,
          focusPoints: item.focusPoints,
          estimatedMinutes: item.estimatedMinutes,
        };
      });

    return this.prisma.$transaction(async (tx) => {
      await tx.studyPlan.updateMany({
        where: { userId, status: StudyPlanStatus.ACTIVE },
        data: { status: StudyPlanStatus.ARCHIVED },
      });

      return tx.studyPlan.create({
        data: {
          userId,
          status: StudyPlanStatus.ACTIVE,
          activatedAt: new Date(),
          examTarget: input.examTarget,
          targetBand: input.targetBand,
          examDate: input.examDate,
          startLevel: input.startLevel,
          targetLevel: plan.targetLevel,
          weeks: input.weeks,
          hoursPerWeek: plan.hoursPerWeek,
          summaryEs: plan.summaryEs,
          weekThemes: plan.weekThemes,
          detailedUntilWeek: DETAILED_WEEKS,
          focusSkills: plan.focusSkills.length > 0 ? plan.focusSkills : input.weakSkills,
          generatedByModel: this.claude.modelId,
          items: { create: items },
        },
        include: { items: { orderBy: [{ weekNumber: 'asc' }, { sortOrder: 'asc' }] } },
      });
    });
  }

  /**
   * Habilidades rezagadas. El test adaptativo da un desglose por habilidad
   * (0-100); la prueba oral añade speaking, que el test escrito no mide.
   */
  private detectWeakSkills(
    breakdown: Prisma.JsonValue | null | undefined,
    speaking: { overallBand: number } | null,
  ): SkillType[] {
    const weak = new Set<SkillType>();

    if (breakdown && typeof breakdown === 'object' && !Array.isArray(breakdown)) {
      for (const [skill, score] of Object.entries(breakdown)) {
        if (
          typeof score === 'number' &&
          score < WEAK_SKILL_THRESHOLD &&
          skill in SkillType
        ) {
          weak.add(skill as SkillType);
        }
      }
    }

    // Banda 5 es el punto en que la fluidez ya frena la comunicación real.
    if (speaking && speaking.overallBand < 5) weak.add(SkillType.SPEAKING);

    return [...weak];
  }

  /** El expediente que se le pasa al tutor para que diseñe. */
  private buildDossier(input: {
    name: string | null;
    level: CefrLevel;
    dailyMinutesGoal: number;
    motivationEs?: string | null;
    examTarget: ExamTarget;
    targetBand?: number | null;
    examDate?: Date | null;
    interests: string[];
    weakSkills: SkillType[];
    weeks: number;
    placementBreakdown?: Prisma.JsonValue | null;
    speaking: {
      overallBand: number;
      fluencyBand: number;
      lexicalBand: number;
      grammarBand: number;
      pronunciationBand: number;
      weaknessesEs: string[];
      strengthsEs: string[];
    } | null;
  }): string {
    const lines = [
      'EXPEDIENTE DEL ESTUDIANTE',
      input.name ? `- Nombre: ${input.name}` : null,
      `- Nivel medido: ${input.level}`,
      `- Tiempo disponible: ${input.dailyMinutesGoal} minutos al día`,
      `- Duración del plan: ${input.weeks} semanas`,
      input.motivationEs ? `- Para qué lo necesita: ${input.motivationEs}` : null,
      `- Examen: ${examLabel(input.examTarget)}`,
      input.targetBand ? `- Banda objetivo: ${input.targetBand}` : null,
      input.examDate
        ? `- Fecha del examen: ${input.examDate.toISOString().slice(0, 10)}`
        : '- Sin fecha de examen fijada',
      input.interests.length > 0 ? `- Intereses: ${input.interests.join(', ')}` : null,
      input.weakSkills.length > 0
        ? `- Habilidades rezagadas: ${input.weakSkills.join(', ')}`
        : '- Sin habilidades claramente rezagadas',
    ];

    if (input.placementBreakdown) {
      lines.push(
        `\nDESGLOSE DEL TEST ESCRITO (0-100):\n${JSON.stringify(input.placementBreakdown)}`,
      );
    }

    if (input.speaking) {
      lines.push(
        `\nPRUEBA ORAL (bandas IELTS):`,
        `- Global: ${input.speaking.overallBand}`,
        `- Fluency: ${input.speaking.fluencyBand} · Lexical: ${input.speaking.lexicalBand} · Grammar: ${input.speaking.grammarBand} · Pronunciation: ${input.speaking.pronunciationBand}`,
        `- Fortalezas: ${input.speaking.strengthsEs.join(' · ') || 'ninguna anotada'}`,
        `- Debilidades: ${input.speaking.weaknessesEs.join(' · ') || 'ninguna anotada'}`,
      );
    } else {
      lines.push('\nNo hizo prueba oral: asume que el speaking está por debajo del resto.');
    }

    lines.push(
      `\nBanda esperable para su nivel actual: ${cefrToBand(input.level)}. ` +
        'Úsala para juzgar si la meta que pide es realista en el tiempo que tiene.',
      `\nDevuelve el tema de las ${input.weeks} semanas y las clases detalladas ` +
        `de las primeras ${DETAILED_WEEKS}.`,
    );

    return lines.filter(Boolean).join('\n');
  }
}

/** Lo que se guarda en `OnboardingSession.planPreview`. */
interface PlanSnapshot {
  plan: StudyPlanExtraction;
  weeks: number;
  startLevel: CefrLevel;
  examTarget: ExamTarget;
  targetBand: number | null;
  examDate: string | null;
  weakSkills: SkillType[];
}

/**
 * Lee la vista previa guardada. Es un Json sin tipar y puede venir de una
 * versión anterior del schema, así que se valida lo mínimo antes de usarlo:
 * un plan corrupto no debe tumbar el registro del usuario.
 */
function parseSnapshot(value: Prisma.JsonValue | null): PlanSnapshot | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;

  const snapshot = value as unknown as Partial<PlanSnapshot>;
  if (!snapshot.plan || !Array.isArray(snapshot.plan.items) || !snapshot.weeks) {
    return null;
  }
  return snapshot as PlanSnapshot;
}

/** Agrupa las clases por semana, que es como se pintan en la pantalla. */
function groupByWeek<T extends { weekNumber: number }>(
  items: T[],
): Array<{ weekNumber: number; items: T[] }> {
  const byWeek = new Map<number, T[]>();
  for (const item of items) {
    const list = byWeek.get(item.weekNumber) ?? [];
    list.push(item);
    byWeek.set(item.weekNumber, list);
  }
  return [...byWeek.entries()]
    .sort(([a], [b]) => a - b)
    .map(([weekNumber, weekItems]) => ({ weekNumber, items: weekItems }));
}
