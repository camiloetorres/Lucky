import type { Correction } from './api';

/**
 * Acumula las correcciones de una conversación sin repetir.
 *
 * El tutor a veces vuelve a emitir errores de turnos anteriores. El servidor ya
 * deduplica dentro de un turno, pero el panel acumula todos los turnos: sin
 * esto, el usuario ve el mismo error cinco veces y deja de leerlo.
 *
 * Las nuevas van delante: lo último que falló es lo que más le importa ahora.
 */
export function mergeCorrections(
  previous: Correction[],
  incoming: Correction[],
): Correction[] {
  const seen = new Set(previous.map(key));
  const fresh = incoming.filter((c) => !seen.has(key(c)));

  return fresh.length === 0 ? previous : [...fresh, ...previous];
}

/** El tutor cita el error con puntuación y mayúsculas variables. */
function key(correction: Correction): string {
  const normalize = (text: string) =>
    text.toLowerCase().replace(/[.,;:!?…]+$/g, '').trim();

  return `${normalize(correction.original)}→${normalize(correction.corrected)}`;
}
