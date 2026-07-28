import type { CefrLevel } from './types.js';

/**
 * Mapeo θ → CEFR (flujo-onboarding.md).
 *
 *   θ < -1.5        A1
 *   -1.5 a -0.5     A2
 *   -0.5 a  0.7     B1
 *    0.7 a  1.8     B2
 *   > 1.8           C1
 *
 * C2 no se asigna por test: requiere evaluación de producción escrita y oral.
 */
const THRESHOLDS: ReadonlyArray<{ max: number; level: CefrLevel }> = [
  { max: -1.5, level: 'A1' },
  { max: -0.5, level: 'A2' },
  { max: 0.7, level: 'B1' },
  { max: 1.8, level: 'B2' },
  { max: Infinity, level: 'C1' },
];

export function thetaToCefr(theta: number): CefrLevel {
  for (const { max, level } of THRESHOLDS) {
    if (theta < max) return level;
  }
  return 'C1';
}

/** Rango de θ que corresponde a un nivel. Útil para elegir contenido. */
export function cefrToThetaRange(level: CefrLevel): [number, number] {
  switch (level) {
    case 'A1':
      return [-Infinity, -1.5];
    case 'A2':
      return [-1.5, -0.5];
    case 'B1':
      return [-0.5, 0.7];
    case 'B2':
      return [0.7, 1.8];
    default:
      return [1.8, Infinity];
  }
}
