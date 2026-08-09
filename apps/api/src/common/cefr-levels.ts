import { CefrLevel } from '@prisma/client';

/** Los niveles en orden, para poder compararlos y combinarlos. */
export const LEVELS: readonly CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/**
 * Combina el nivel del test escrito con el de la prueba oral.
 *
 * Se redondea hacia abajo a propósito: alguien que reconoce gramática B2 pero
 * no logra hablar por encima de A2 no es B2 en la práctica, y ponerle contenido
 * B2 desde el día uno es la forma más rápida de que abandone. Subirlo después
 * es barato; perderlo en la primera semana no.
 */
export function combineLevels(written: CefrLevel, spoken: CefrLevel): CefrLevel {
  const avg = (LEVELS.indexOf(written) + LEVELS.indexOf(spoken)) / 2;
  return LEVELS[Math.floor(avg)]!;
}

/** Siguiente nivel. C2 no sube más. */
export function nextLevel(level: CefrLevel): CefrLevel {
  return LEVELS[Math.min(LEVELS.length - 1, LEVELS.indexOf(level) + 1)]!;
}
