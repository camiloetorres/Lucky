/**
 * Cliente de la API de Lucky.
 *
 * Todo el onboarding corre con la sesión anónima guardada en localStorage: no
 * se pide cuenta hasta que el usuario ya tiene su plan delante.
 */

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

const SESSION_KEY = 'lucky.sessionId';
const ACCESS_KEY = 'lucky.accessToken';
const REFRESH_KEY = 'lucky.refreshToken';

/**
 * Arrastra la sesión guardada con el nombre viejo.
 *
 * Cambiar la clave de localStorage habría echado a la calle a todo el que
 * tuviera la sesión abierta, y a mitad del onboarding le habría borrado el
 * avance sin cuenta donde recuperarlo. Se corre una vez por carga y se puede
 * borrar cuando ya nadie tenga claves `robin.*`, calculando por la caducidad
 * del refresh token.
 */
function migrarClavesDeRobin(): void {
  if (typeof window === 'undefined') return;

  for (const [viejo, nuevo] of [
    ['robin.sessionId', SESSION_KEY],
    ['robin.accessToken', ACCESS_KEY],
    ['robin.refreshToken', REFRESH_KEY],
  ]) {
    const valor = window.localStorage.getItem(viejo!);
    if (valor === null) continue;
    // Si ya hay sesión nueva, la vieja sobra: se descarta sin pisar nada.
    if (window.localStorage.getItem(nuevo!) === null) {
      window.localStorage.setItem(nuevo!, valor);
    }
    window.localStorage.removeItem(viejo!);
  }
}

migrarClavesDeRobin();

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function send(path: string, init: RequestInit | undefined, token: string | null) {
  return fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
}

async function request<T>(path: string, init?: RequestInit, auth = false): Promise<T> {
  let response = await send(path, init, auth ? accessToken() : null);

  // El access token dura 15 minutos. Sin este reintento, al usuario se le
  // caería la sesión a media conversación con el tutor.
  if (auth && response.status === 401) {
    const renewed = await refreshTokens();
    if (renewed) response = await send(path, init, renewed);
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: unknown } | null;
    const message = Array.isArray(body?.message)
      ? body.message.join('. ')
      : typeof body?.message === 'string'
        ? body.message
        : `Error ${response.status}`;
    throw new ApiError(message, response.status);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

/**
 * Renueva el par de tokens. Devuelve el nuevo access token, o null si la
 * sesión ya no vale (entonces toca volver a entrar).
 *
 * Se comparte una sola promesa entre llamadas concurrentes: el refresh token
 * se rota al usarlo, así que dos refrescos a la vez invalidarían la sesión.
 */
let refreshing: Promise<string | null> | null = null;

function refreshTokens(): Promise<string | null> {
  refreshing ??= (async () => {
    try {
      const refreshToken = window.localStorage.getItem(REFRESH_KEY);
      if (!refreshToken) return null;

      const response = await send('/auth/refresh', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      }, null);

      if (!response.ok) {
        logout();
        return null;
      }

      const tokens = (await response.json()) as {
        accessToken: string;
        refreshToken: string;
      };
      storeTokens(tokens);
      return tokens.accessToken;
    } finally {
      refreshing = null;
    }
  })();

  return refreshing;
}

const post = <T>(path: string, body?: unknown, auth = false) =>
  request<T>(path, { method: 'POST', body: JSON.stringify(body ?? {}) }, auth);

// -----------------------------------------------------------------------------
// Sesión autenticada
// -----------------------------------------------------------------------------

export function accessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(ACCESS_KEY);
}

export function isLoggedIn(): boolean {
  return accessToken() !== null;
}

function storeTokens(tokens: { accessToken: string; refreshToken: string }): void {
  window.localStorage.setItem(ACCESS_KEY, tokens.accessToken);
  window.localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
}

export function logout(): void {
  window.localStorage.removeItem(ACCESS_KEY);
  window.localStorage.removeItem(REFRESH_KEY);
}

// -----------------------------------------------------------------------------
// Sesión anónima
// -----------------------------------------------------------------------------

export function storedSessionId(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(SESSION_KEY);
}

/** Reutiliza la sesión guardada si la hay: refrescar no debe borrar el avance. */
export async function ensureSession(): Promise<string> {
  const existing = storedSessionId();
  if (existing) return existing;

  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const { sessionId } = await post<{ sessionId: string }>('/onboarding/session', {
    timezone,
  });
  window.localStorage.setItem(SESSION_KEY, sessionId);
  return sessionId;
}

export function clearSession(): void {
  window.localStorage.removeItem(SESSION_KEY);
}

// -----------------------------------------------------------------------------
// Tipos
// -----------------------------------------------------------------------------

export type Accent = 'american' | 'british' | 'australian' | 'south_african';

export interface TutorInfo {
  name: string;
  slug: string;
  accent: Accent;
  avatarKey?: string;
}

/** Un tutor del catálogo, con su estado de bloqueo para este usuario. */
export interface TutorOption {
  id: string;
  slug: string;
  name: string;
  gender: string;
  accent: Accent;
  avatarKey: string;
  imageUrl: string | null;
  personaEs: string;
  sampleAudioUrl: string | null;
  isPremiumOnly: boolean;
  minLevel: string | null;
  locked: boolean;
  lockReason: 'PREMIUM' | 'LEVEL' | null;
}

export interface InterviewStart {
  conversationId: string;
  resumed: boolean;
  tutor?: TutorInfo;
  messages: Array<{ role: 'USER' | 'ASSISTANT'; content: string; seq: number }>;
}

export interface InterviewTurn {
  reply: string;
  completed: boolean;
  turn: number;
}

export interface InterviewProfile {
  sessionId: string;
  step: string;
  profile: {
    userName: string | null;
    reason: string | null;
    motivationEs: string | null;
    examTarget: string;
    targetBand: number | null;
    examDate: string | null;
    dailyMinutesGoal: number | null;
    interests: Array<{ id: string; slug: string; nameEs: string }>;
  };
}

export interface PlacementQuestion {
  id: string;
  skill: 'GRAMMAR' | 'VOCABULARY' | 'LISTENING';
  prompt: string;
  audioUrl: string | null;
  /** Lo que hay que escuchar. Se locuta si no hay grabación. */
  audioText: string | null;
  options: Array<{ id: string; text: string }>;
}

export interface PlacementStart {
  testId: string;
  question: PlacementQuestion;
  questionNumber: number;
}

export type PlacementAnswer =
  | { finished: true }
  | {
      finished: false;
      question: PlacementQuestion;
      questionNumber: number;
      progress: number;
    };

export interface PlacementResult {
  level: string;
  theta: number;
  standardError: number;
  questionCount: number;
  breakdown: unknown;
}

export interface SpeakingStart {
  conversationId: string;
  level: string;
  prompt: string;
}

export interface SpeakingScore {
  assessmentId: string;
  bands: {
    fluency: number;
    lexical: number;
    grammar: number;
    pronunciation: number;
    overall: number;
  };
  writtenLevel: string;
  spokenLevel: string;
  finalLevel: string;
  strengthsEs: string[];
  weaknessesEs: string[];
  feedbackEs: string;
}

export interface PlanItem {
  weekNumber: number;
  kind: string;
  skill: string;
  titleEs: string;
  titleEn: string;
  descriptionEs: string;
  focusPoints: string[];
  estimatedMinutes: number;
}

export interface PlanPreview {
  startLevel: string;
  targetLevel: string;
  weeks: number;
  /** Hasta aquí hay clases concretas; más allá solo el tema de la semana. */
  detailedUntilWeek: number;
  hoursPerWeek: number;
  examTarget: string;
  targetBand: number | null;
  examDate: string | null;
  focusSkills: string[];
  summaryEs: string;
  weekThemes: Array<{ weekNumber: number; themeEs: string }>;
  weeksBreakdown: Array<{ weekNumber: number; items: PlanItem[] }>;
}

// -----------------------------------------------------------------------------
// Endpoints
// -----------------------------------------------------------------------------

export interface PublicUser {
  id: string;
  email: string;
  name: string | null;
  currentLevel: string;
  onboardingStep: string;
  totalXp: number;
}

export interface RegisterResult {
  user: PublicUser;
  /** El plan que vio antes de registrarse quedó guardado en su cuenta. */
  planSaved: boolean;
}

/** Estado completo para la pantalla principal. */
export interface Me {
  id: string;
  email: string;
  name: string | null;
  currentLevel: string;
  totalXp: number;
  plan: 'FREE' | 'PREMIUM';
  dailyMinutesGoal: number;
  /** Null si nunca eligió tutor: la app tiene que aguantar ese caso. */
  tutor: (TutorInfo & { id: string }) | null;
  streak: { current: number; longest: number };
  exam: {
    target: string;
    targetBand: number | null;
    date: string | null;
    weeksLeft: number | null;
  };
  motivationEs: string | null;
  interests: Array<{ id: string; slug: string; nameEs: string; emoji: string }>;
}

export interface ConversationStart {
  conversationId: string;
  tutor: { name: string; slug: string };
  topic: string | null;
}

export interface Correction {
  original: string;
  corrected: string;
  ruleEs: string;
  errorType: string;
}

export interface ConversationTurn {
  userMessageId: string;
  reply: string;
  corrections: Correction[];
}

export const api = {
  auth: {
    /**
     * "Guarda tu progreso", nunca "Regístrate". Manda el sessionId para que el
     * backend haga el merge de todo lo que hizo como anónimo.
     */
    async register(input: {
      email: string;
      password: string;
      name?: string;
      sessionId: string;
      /** Solo se manda si el usuario marcó la casilla Y puso un número válido. */
      whatsappPhone?: string;
      whatsappOptIn?: boolean;
    }): Promise<RegisterResult> {
      const res = await post<{
        user: PublicUser;
        tokens: { accessToken: string; refreshToken: string };
        planSaved: boolean;
      }>('/auth/register', {
        ...input,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });

      storeTokens(res.tokens);
      return { user: res.user, planSaved: res.planSaved };
    },

    async login(email: string, password: string): Promise<PublicUser> {
      const res = await post<{
        user: PublicUser;
        tokens: { accessToken: string; refreshToken: string };
      }>('/auth/login', { email: email.trim(), password });

      storeTokens(res.tokens);
      return res.user;
    },

    async signOut(): Promise<void> {
      const refreshToken = window.localStorage.getItem(REFRESH_KEY);
      // Se revoca en el servidor, pero la sesión local se limpia pase lo que
      // pase: si falla la red, el usuario igual quiere salir.
      if (refreshToken) {
        await post('/auth/logout', { refreshToken }).catch(() => undefined);
      }
      logout();
    },

    me: () => request<PublicUser>('/auth/me', undefined, true),
  },
  users: {
    me: () => request<Me>('/users/me', undefined, true),
  },
  tutors: {
    /** El catálogo. Sin sesión devuelve el estado de bloqueo por defecto. */
    list: () => request<TutorOption[]>('/tutors', undefined, isLoggedIn()),
    select: (tutorId: string) =>
      request<{ tutorId: string; name: string }>(
        '/users/me/tutor',
        { method: 'PATCH', body: JSON.stringify({ tutorId }) },
        true,
      ),
  },
  conversations: {
    start: (lessonId?: string) =>
      post<ConversationStart>('/conversations', lessonId ? { lessonId } : {}, true),
    send: (id: string, content: string) =>
      post<ConversationTurn>(`/conversations/${id}/messages`, { content }, true),
    errorStats: () =>
      request<Array<{ errorType: string; count: number }>>(
        '/conversations/stats/errors',
        undefined,
        true,
      ),
  },
  interview: {
    start: (sessionId: string, tutorSlug?: string) =>
      post<InterviewStart>('/interview/start', { sessionId, tutorSlug }),
    send: (conversationId: string, content: string) =>
      post<InterviewTurn>(`/interview/${conversationId}/message`, { content }),
    finish: (conversationId: string) =>
      post<InterviewProfile>(`/interview/${conversationId}/finish`),
  },
  placement: {
    start: (sessionId: string) => post<PlacementStart>('/placement/start', { sessionId }),
    answer: (testId: string, questionId: string, selectedOption: string, responseMs?: number) =>
      post<PlacementAnswer>(`/placement/${testId}/answer`, {
        questionId,
        selectedOption,
        responseMs,
      }),
    result: (testId: string) => request<PlacementResult>(`/placement/${testId}/result`),
    skip: (sessionId: string) =>
      post<{ testId: string; level: string }>('/placement/skip', { sessionId }),
  },
  speaking: {
    start: (sessionId: string, tutorSlug?: string) =>
      post<SpeakingStart>('/speaking/start', { sessionId, tutorSlug }),
    send: (conversationId: string, content: string) =>
      post<{ reply: string; completed: boolean }>(`/speaking/${conversationId}/message`, {
        content,
      }),
    score: (conversationId: string) =>
      post<SpeakingScore>(`/speaking/${conversationId}/score`),
  },
  studyPlan: {
    preview: (sessionId: string) => post<PlanPreview>('/study-plan/preview', { sessionId }),
    /** El plan ya guardado en la cuenta. Requiere estar autenticado. */
    active: () => request<SavedPlan | null>('/study-plan', undefined, true),
    setItemStatus: (itemId: string, status: 'PENDING' | 'IN_PROGRESS' | 'DONE' | 'SKIPPED') =>
      request(
        `/study-plan/items/${itemId}`,
        { method: 'PATCH', body: JSON.stringify({ status }) },
        true,
      ),
  },
  lessons: {
    get: (lessonId: string) => request<Lesson>(`/lessons/${lessonId}`, undefined, true),
    complete: (lessonId: string, results: ExerciseResult[]) =>
      post<LessonResult>(`/lessons/${lessonId}/complete`, { results }, true),
    path: () => request<PathUnit[]>('/users/me/path', undefined, true),
  },
  /** La expedición de Lucky: el mapa de mundos. */
  game: {
    map: () => request<GameMap>('/game/map', undefined, true),
    open: (sublevelId: string) =>
      request<SublevelOpen>(`/game/sublevel/${sublevelId}`, undefined, true),
    complete: (sublevelId: string, score: number) =>
      post<SublevelResult>(`/game/sublevel/${sublevelId}/complete`, { score }, true),
  },
  /** La clase del plan, conducida por el tutor. */
  lesson: {
    start: (itemId: string) =>
      post<LessonStart>(`/study-plan/items/${itemId}/start`, {}, true),
    send: (conversationId: string, content: string) =>
      post<LessonTurn>(`/study-plan/lessons/${conversationId}/message`, { content }, true),
    finish: (conversationId: string, markDone: boolean) =>
      post<{ status: string }>(
        `/study-plan/lessons/${conversationId}/finish`,
        { markDone },
        true,
      ),
  },
};

/** Una lección del curso, con sus ejercicios. */
export interface Lesson {
  id: string;
  title: string;
  skill: string;
  type: string;
  xpReward: number;
  estimatedMinutes: number;
  unit: { id: string; title: string; colorHex: string };
  exercises: Array<{
    id: string;
    type: string;
    promptEs: string;
    hintEs: string | null;
    audioUrl: string | null;
    content: unknown;
  }>;
}

export interface ExerciseResult {
  exerciseId: string;
  isCorrect: boolean;
  response?: unknown;
  accuracy?: number;
  responseMs?: number;
}

export interface LessonResult {
  stars: number;
  score: number;
  xpEarned: number;
  streak: number;
  totalXp: number;
  streakExtended: boolean;
  nextReviewAt: string | null;
}


// -----------------------------------------------------------------------------
// La expedición
// -----------------------------------------------------------------------------

export type MapStatus = 'LOCKED' | 'AVAILABLE' | 'COMPLETED';
export type SublevelKind = 'VOCAB' | 'GRAMMAR' | 'LISTENING' | 'SPEAKING' | 'REVIEW';

export interface MapSublevel {
  id: string;
  order: number;
  kind: SublevelKind;
  status: MapStatus;
  stars: number;
  /** Null = todavía no hay ejercicios sembrados. */
  lessonId: string | null;
  /** CONVERSATION abre el tutor en vez del reproductor. */
  lessonType: string | null;
  title: string | null;
  estimatedMinutes: number | null;
}

export interface MapLevel {
  id: string;
  order: number;
  title: string;
  topicEs: string;
  isBoss: boolean;
  status: MapStatus;
  stars: number;
  sublevels: MapSublevel[];
}

export interface MapWorld {
  id: string;
  slug: string;
  order: number;
  name: string;
  descriptionEs: string | null;
  cefr: string;
  colorHex: string;
  emoji: string;
  status: MapStatus;
  done: number;
  total: number;
  levels: MapLevel[];
}

export interface GameMap {
  worlds: MapWorld[];
  /** Dónde seguir. Null si no queda nada abierto con contenido. */
  next: { worldId: string; levelId: string; sublevelId: string } | null;
}

export interface SublevelOpen {
  sublevelId: string;
  kind: SublevelKind;
  lessonId: string;
  levelTitle: string;
  worldName: string;
  isBoss: boolean;
}

export interface SublevelResult {
  stars: number;
  score: number;
  xpEarned: number;
  firstTime: boolean;
  totalXp: number;
  streak: number;
  streakExtended: boolean;
}

/** La ruta de aprendizaje: unidades con sus lecciones. */
export interface PathUnit {
  unitId: string;
  title: string;
  descriptionEs: string | null;
  colorHex: string;
  status: string;
  lessons: Array<{
    lessonId: string;
    title: string;
    skill: string;
    type: string;
    estimatedMinutes: number;
    xpReward: number;
    status: string;
    stars: number;
  }>;
}

export interface LessonSegment {
  block: 'GRAMMAR' | 'READING' | 'SPEAKING';
  minutes: number;
}

export interface LessonItem {
  id: string;
  weekNumber: number;
  kind: string;
  skill: string;
  titleEs: string;
  descriptionEs: string;
  focusPoints: string[];
  estimatedMinutes: number;
  status: string;
  /** Los tres bloques de la clase. Vacío en los simulacros, que no se parten. */
  segments: LessonSegment[];
}

export interface LessonStart {
  conversationId: string;
  /** true si la clase se quedó a medias y se retoma donde estaba. */
  resumed: boolean;
  item: LessonItem;
  messages: Array<{ role: 'USER' | 'ASSISTANT'; content: string; seq: number }>;
}

export interface LessonTurn {
  reply: string;
  completed: boolean;
  corrections: Correction[];
}

/**
 * El plan ya guardado. Tiene la misma forma que `PlanPreview` más el progreso,
 * para que la pantalla del plan sirva antes y después de registrarse.
 */
export interface SavedPlan extends Omit<PlanPreview, 'weeksBreakdown'> {
  id: string;
  status: string;
  progress: { total: number; done: number; percent: number };
  weeksBreakdown: Array<{
    weekNumber: number;
    items: Array<PlanItem & { id: string; status: string }>;
  }>;
}
