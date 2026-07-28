import type {
  AdministeredAnswer,
  PlacementConfig,
  PlacementItem,
  PlacementSkill,
  Rng,
} from './types.js';

const SKILLS: readonly PlacementSkill[] = ['GRAMMAR', 'VOCABULARY', 'LISTENING'];

/**
 * Elige la habilidad que va más atrasada respecto a su cuota (40/30/30).
 * Con el test vacío gana GRAMMAR, que es la de mayor cuota.
 */
export function pickSkill(
  answers: readonly AdministeredAnswer[],
  quota: Record<PlacementSkill, number>,
): PlacementSkill {
  const total = answers.length;
  let best: PlacementSkill = 'GRAMMAR';
  let bestDeficit = -Infinity;

  for (const skill of SKILLS) {
    const asked = answers.filter((a) => a.skill === skill).length;
    const expected = (total + 1) * (quota[skill] ?? 0);
    const deficit = expected - asked;
    if (deficit > bestDeficit) {
      bestDeficit = deficit;
      best = skill;
    }
  }

  return best;
}

/**
 * Siguiente pregunta: la de dificultad más cercana a θ dentro de la habilidad
 * que toca, entre las que no se han usado.
 *
 * Para no servirle el mismo test a todo el mundo se toman las `exposureWindow`
 * candidatas más cercanas y se elige una al azar. Con exposureWindow = 1 el
 * motor es determinista.
 *
 * Si la habilidad que tocaba se quedó sin preguntas, cae al banco completo
 * antes que abortar el test.
 */
export function selectNextItem(
  pool: readonly PlacementItem[],
  theta: number,
  answers: readonly AdministeredAnswer[],
  config: PlacementConfig,
  rng: Rng = Math.random,
): PlacementItem | null {
  const used = new Set(answers.map((a) => a.itemId));
  const available = pool.filter((item) => !used.has(item.id));
  if (available.length === 0) return null;

  const skill = pickSkill(answers, config.skillQuota);
  const preferred = available.filter((item) => item.skill === skill);
  const candidates = preferred.length > 0 ? preferred : available;

  const ranked = [...candidates].sort((a, b) => {
    const byDistance = Math.abs(a.difficulty - theta) - Math.abs(b.difficulty - theta);
    // Desempate estable por id: dos preguntas igual de cercanas no pueden
    // depender del orden en que vinieron de la base de datos.
    return byDistance !== 0 ? byDistance : a.id.localeCompare(b.id);
  });

  const windowSize = Math.max(1, Math.min(config.exposureWindow, ranked.length));
  const index = Math.floor(rng() * windowSize);
  return ranked[Math.min(index, windowSize - 1)] ?? null;
}
