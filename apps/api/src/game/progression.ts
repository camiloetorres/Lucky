/**
 * Las reglas de la expedición: qué está abierto, qué está cerrado y cuántas
 * estrellas lleva cada cosa.
 *
 * Vive aparte de Nest y de Prisma, sin dependencias, por dos razones. La
 * primera es que se puede probar entera con objetos planos, y el desbloqueo es
 * justo lo que no se puede tener mal: un fallo aquí deja a un usuario mirando
 * un candado que nunca se abre, o le regala el mundo entero. La segunda es que
 * la app de Android va a necesitar exactamente estas reglas para pintar el
 * mapa, y así se comparten en vez de reescribirse.
 *
 * El cliente NUNCA decide desbloqueos (especificación §3.3). Aquí se calculan
 * a partir del avance guardado, en cada petición del mapa. No se persisten: si
 * se guardaran, publicar un nivel nuevo en medio de un mundo obligaría a
 * recalcular el avance de todo el mundo y se desincronizaría en silencio.
 */

export type Status = 'LOCKED' | 'AVAILABLE' | 'COMPLETED';

/** Precisión mínima del jefe para abrir el mundo siguiente. */
export const BOSS_PASS_SCORE = 0.8;

/** Estrellas según la precisión de la mejor pasada. */
export function starsFor(score: number): number {
  if (score >= 0.95) return 3;
  if (score >= 0.8) return 2;
  if (score >= 0.6) return 1;
  return 0;
}

export interface SublevelInput {
  id: string;
  order: number;
  kind: string;
  /** Sin lección sembrada no se puede jugar todavía. */
  hasContent: boolean;
}

export interface LevelInput {
  id: string;
  order: number;
  isBoss: boolean;
  sublevels: SublevelInput[];
}

export interface WorldInput {
  id: string;
  order: number;
  levels: LevelInput[];
}

/** Lo guardado de un subnivel. Ausente = nunca se jugó. */
export interface ProgressRow {
  sublevelId: string;
  stars: number;
  bestScore: number;
  completedAt: Date | null;
}

export interface SublevelState extends SublevelInput {
  status: Status;
  stars: number;
  bestScore: number;
}

export interface LevelState {
  id: string;
  order: number;
  isBoss: boolean;
  status: Status;
  /** 0-3: el promedio de sus subniveles, redondeado hacia abajo. */
  stars: number;
  /** Precisión media, la que decide si el jefe se aprueba. */
  score: number;
  sublevels: SublevelState[];
}

export interface WorldState {
  id: string;
  order: number;
  status: Status;
  levels: LevelState[];
  /** Cuántos niveles del mundo están hechos, para la barra del mapa. */
  done: number;
  total: number;
}

/**
 * Calcula el estado de toda la expedición.
 *
 * Las reglas, en una frase cada una:
 *
 *  - Un subnivel está hecho cuando tiene fecha de completado. Se marca así
 *    tanto al jugarlo como al aterrizar del test de nivelación, porque para
 *    abrir camino cuentan igual; la diferencia queda en las estrellas.
 *  - Un subnivel sin contenido sembrado se salta para el desbloqueo: si
 *    contara, un hueco en el temario dejaría el mundo entero cerrado.
 *  - Un nivel está abierto si es el primero del mundo o si el anterior está
 *    hecho.
 *  - El jefe no se abre hasta que están hechos todos los niveles normales del
 *    mundo: es el examen, no un nivel más.
 *  - Un mundo se abre cuando el jefe del anterior se aprueba con ≥80%. Sin
 *    jefe sembrado todavía, basta con que el mundo anterior esté hecho — si no,
 *    publicar mundos sin su jefe dejaría la expedición cortada.
 */
export function buildMap(worlds: WorldInput[], progress: ProgressRow[]): WorldState[] {
  const porSubnivel = new Map(progress.map((p) => [p.sublevelId, p]));
  const ordenados = [...worlds].sort((a, b) => a.order - b.order);

  const resultado: WorldState[] = [];
  let mundoAbierto = true; // el primero siempre

  for (const world of ordenados) {
    const niveles = [...world.levels].sort((a, b) => a.order - b.order);
    const normales = niveles.filter((l) => !l.isBoss);

    const estados: LevelState[] = [];
    let anteriorHecho = true; // el primer nivel del mundo arranca abierto
    let todosLosNormalesHechos = true;

    for (const level of niveles) {
      const sublevels = [...level.sublevels].sort((a, b) => a.order - b.order);

      const jugables = sublevels.filter((s) => s.hasContent);
      const hechos = jugables.filter((s) => porSubnivel.get(s.id)?.completedAt != null);
      const nivelHecho = jugables.length > 0 && hechos.length === jugables.length;

      // El jefe espera a que caigan todos los niveles normales.
      const requisito = level.isBoss ? todosLosNormalesHechos : anteriorHecho;
      const abierto = mundoAbierto && requisito;

      const estadoNivel: Status = nivelHecho ? 'COMPLETED' : abierto ? 'AVAILABLE' : 'LOCKED';

      // Dentro de un nivel abierto, el primer subnivel sin hacer es el que
      // toca; los siguientes esperan. Así la sesión tiene un orden claro.
      let anteriorSubnivelHecho = true;
      const estadosSub: SublevelState[] = sublevels.map((s) => {
        const p = porSubnivel.get(s.id);
        const hecho = p?.completedAt != null;
        const abiertoSub = abierto && anteriorSubnivelHecho;
        anteriorSubnivelHecho = hecho || !s.hasContent;

        return {
          ...s,
          status: hecho ? 'COMPLETED' : abiertoSub ? 'AVAILABLE' : 'LOCKED',
          stars: p?.stars ?? 0,
          bestScore: p?.bestScore ?? 0,
        };
      });

      const conNota = estadosSub.filter((s) => s.status === 'COMPLETED');
      const score =
        conNota.length === 0 ? 0 : conNota.reduce((a, s) => a + s.bestScore, 0) / conNota.length;
      const stars =
        conNota.length === 0
          ? 0
          : Math.floor(conNota.reduce((a, s) => a + s.stars, 0) / conNota.length);

      estados.push({
        id: level.id,
        order: level.order,
        isBoss: level.isBoss,
        status: estadoNivel,
        stars,
        score,
        sublevels: estadosSub,
      });

      if (!level.isBoss) {
        // Un nivel sin nada jugable no puede completarse nunca, así que no
        // puede exigirse. Si lo hiciera, un hueco en el temario mataría el
        // resto del mundo y el jefe no se abriría jamás: se vuelve
        // transparente para el desbloqueo y se enseña como en preparación.
        const bloquea = jugables.length > 0;
        anteriorHecho = nivelHecho || !bloquea;
        if (bloquea && !nivelHecho) todosLosNormalesHechos = false;
      }
    }

    const done = estados.filter((l) => l.status === 'COMPLETED').length;
    // Un mundo solo está completo si todo lo que tenía contenido está hecho.
    // Contar los niveles vacíos lo dejaría eternamente a medias.
    const conContenido = niveles.filter((l) => l.sublevels.some((s) => s.hasContent)).length;

    resultado.push({
      id: world.id,
      order: world.order,
      status: !mundoAbierto
        ? 'LOCKED'
        : conContenido > 0 && done === conContenido
          ? 'COMPLETED'
          : 'AVAILABLE',
      levels: estados,
      done,
      total: niveles.length,
    });

    // Qué hace falta para pasar al mundo siguiente.
    //
    // La regla es el jefe con ≥80%. Las dos excepciones existen porque el
    // contenido se publica por partes, y en ningún caso puede quedar un tramo
    // de la expedición cerrado para siempre:
    //
    //  - Jefe sin ejercicios todavía: no se puede aprobar, así que se exige
    //    solo haber terminado los niveles normales.
    //  - Mundo entero sin contenido: es un tramo de mapa que enseña el temario
    //    que viene. No exige nada, o dejaría inalcanzable todo lo de después.
    const jefe = estados.find((l) => l.isBoss);
    const jefeJugable = jefe?.sublevels.some((s) => s.hasContent) ?? false;
    const mundoConContenido = niveles.some((l) => l.sublevels.some((s) => s.hasContent));
    const normalesConContenido = normales.some((l) => l.sublevels.some((s) => s.hasContent));

    if (!mundoConContenido) {
      // Transparente: mundoAbierto se queda como estaba.
    } else if (jefe && jefeJugable) {
      mundoAbierto =
        mundoAbierto && jefe.status === 'COMPLETED' && jefe.score >= BOSS_PASS_SCORE;
    } else {
      mundoAbierto = mundoAbierto && normalesConContenido && todosLosNormalesHechos;
    }
  }

  return resultado;
}

/**
 * El primer subnivel jugable de toda la expedición: el botón "Continuar".
 *
 * Es lo que la pantalla de inicio necesita para no obligar al usuario a buscar
 * en el mapa dónde se quedó.
 */
export function nextSublevel(
  map: WorldState[],
): { worldId: string; levelId: string; sublevelId: string } | null {
  for (const world of map) {
    if (world.status === 'LOCKED') continue;
    for (const level of world.levels) {
      if (level.status === 'LOCKED') continue;
      for (const sub of level.sublevels) {
        if (sub.status === 'AVAILABLE' && sub.hasContent) {
          return { worldId: world.id, levelId: level.id, sublevelId: sub.id };
        }
      }
    }
  }
  return null;
}
