import { probabilityCorrect } from './rasch.js';
import type { PlacementItem, PlacementSkill, Rng } from './types.js';

/**
 * Utilidades para simular tests. Sirven para dos cosas:
 *  - los tests automáticos del motor;
 *  - validar el banco de preguntas antes de tener usuarios reales (¿recupera
 *    el motor la habilidad verdadera? ¿hay huecos de dificultad?).
 */

const SKILLS: readonly PlacementSkill[] = ['GRAMMAR', 'VOCABULARY', 'LISTENING'];

/**
 * Banco sintético con dificultades repartidas uniformemente entre -2.5 y +2.5
 * y la composición objetivo 40/30/30.
 */
export function buildSyntheticBank(size = 150): PlacementItem[] {
  const quotas: Array<[PlacementSkill, number]> = [
    ['GRAMMAR', 0.4],
    ['VOCABULARY', 0.3],
    ['LISTENING', 0.3],
  ];

  const items: PlacementItem[] = [];
  for (const [skill, share] of quotas) {
    const count = Math.round(size * share);
    for (let i = 0; i < count; i++) {
      // Reparto uniforme en [-2.5, 2.5]; con count = 1 cae en el centro.
      const t = count === 1 ? 0.5 : i / (count - 1);
      items.push({
        id: `${skill.toLowerCase()}-${String(i).padStart(3, '0')}`,
        skill,
        difficulty: Number((-2.5 + t * 5).toFixed(3)),
      });
    }
  }
  return items;
}

/**
 * Usuario simulado con una habilidad verdadera: acierta cada pregunta con la
 * probabilidad que predice el modelo de Rasch.
 */
export function simulatedLearner(trueTheta: number, rng: Rng = Math.random) {
  return (item: PlacementItem): boolean => rng() < probabilityCorrect(trueTheta, item.difficulty);
}

/**
 * Usuario simulado con una habilidad distinta por destreza. Reproduce el caso
 * que menciona el documento: listening 40 frente a gramática 75.
 */
export function unevenLearner(thetaBySkill: Record<PlacementSkill, number>, rng: Rng = Math.random) {
  return (item: PlacementItem): boolean =>
    rng() < probabilityCorrect(thetaBySkill[item.skill], item.difficulty);
}

/**
 * Usuario determinista: acierta todo lo que esté por debajo de su habilidad y
 * falla lo demás. Hace los tests reproducibles sin depender del azar.
 */
export function deterministicLearner(trueTheta: number) {
  return (item: PlacementItem): boolean => item.difficulty <= trueTheta;
}

/** PRNG determinista (mulberry32) para tests reproducibles. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export { SKILLS as PLACEMENT_SKILLS };
