import { describe, expect, it } from 'vitest';
import {
  BOSS_PASS_SCORE,
  buildMap,
  nextSublevel,
  starsFor,
  type ProgressRow,
  type WorldInput,
} from './progression';

/**
 * El desbloqueo es lo que no se puede tener mal: un fallo deja a un usuario
 * mirando un candado que nunca se abre, o le regala la expedición entera.
 */

/** Un mundo de dos niveles normales y un jefe, con 2 subniveles cada uno. */
function mundo(order: number, id = `w${order}`): WorldInput {
  return {
    id,
    order,
    levels: [1, 2, 3].map((n) => ({
      id: `${id}l${n}`,
      order: n,
      isBoss: n === 3,
      sublevels: [1, 2].map((s) => ({
        id: `${id}l${n}s${s}`,
        order: s,
        kind: 'GRAMMAR',
        hasContent: true,
      })),
    })),
  };
}

/** Marca subniveles como hechos con una precisión dada. */
function hecho(score: number, ...ids: string[]): ProgressRow[] {
  return ids.map((sublevelId) => ({
    sublevelId,
    stars: starsFor(score),
    bestScore: score,
    completedAt: new Date('2026-08-10'),
  }));
}

describe('estrellas', () => {
  it('reparte 0 a 3 según la precisión', () => {
    expect(starsFor(1)).toBe(3);
    expect(starsFor(0.95)).toBe(3);
    expect(starsFor(0.94)).toBe(2);
    expect(starsFor(0.8)).toBe(2);
    expect(starsFor(0.79)).toBe(1);
    expect(starsFor(0.6)).toBe(1);
    expect(starsFor(0.59)).toBe(0);
    expect(starsFor(0)).toBe(0);
  });
});

describe('el arranque', () => {
  const mapa = buildMap([mundo(1), mundo(2)], []);

  it('abre el primer mundo y cierra el resto', () => {
    expect(mapa[0]!.status).toBe('AVAILABLE');
    expect(mapa[1]!.status).toBe('LOCKED');
  });

  it('abre el primer nivel y cierra los siguientes', () => {
    expect(mapa[0]!.levels.map((l) => l.status)).toEqual(['AVAILABLE', 'LOCKED', 'LOCKED']);
  });

  it('dentro del nivel abierto, solo el primer subnivel está disponible', () => {
    expect(mapa[0]!.levels[0]!.sublevels.map((s) => s.status)).toEqual(['AVAILABLE', 'LOCKED']);
  });

  it('no abre ningún nivel de un mundo cerrado', () => {
    expect(mapa[1]!.levels.every((l) => l.status === 'LOCKED')).toBe(true);
  });
});

describe('avanzar dentro de un nivel', () => {
  it('el segundo subnivel se abre al terminar el primero', () => {
    const mapa = buildMap([mundo(1)], hecho(1, 'w1l1s1'));
    expect(mapa[0]!.levels[0]!.sublevels.map((s) => s.status)).toEqual(['COMPLETED', 'AVAILABLE']);
  });

  it('el nivel siguiente sigue cerrado hasta terminar todos los subniveles', () => {
    const mapa = buildMap([mundo(1)], hecho(1, 'w1l1s1'));
    expect(mapa[0]!.levels[0]!.status).toBe('AVAILABLE');
    expect(mapa[0]!.levels[1]!.status).toBe('LOCKED');
  });

  it('al completar el nivel se abre el siguiente', () => {
    const mapa = buildMap([mundo(1)], hecho(1, 'w1l1s1', 'w1l1s2'));
    expect(mapa[0]!.levels[0]!.status).toBe('COMPLETED');
    expect(mapa[0]!.levels[1]!.status).toBe('AVAILABLE');
  });
});

describe('el jefe', () => {
  it('no se abre aunque el nivel justo anterior esté hecho', () => {
    // Se completa el nivel 2 pero no el 1: el jefe los quiere todos.
    const mapa = buildMap([mundo(1)], hecho(1, 'w1l2s1', 'w1l2s2'));
    expect(mapa[0]!.levels[2]!.status).toBe('LOCKED');
  });

  it('se abre cuando caen todos los niveles normales', () => {
    const mapa = buildMap([mundo(1)], hecho(1, 'w1l1s1', 'w1l1s2', 'w1l2s1', 'w1l2s2'));
    expect(mapa[0]!.levels[2]!.status).toBe('AVAILABLE');
  });

  it('aprobado con menos del 80% no abre el mundo siguiente', () => {
    const mapa = buildMap(
      [mundo(1), mundo(2)],
      [
        ...hecho(1, 'w1l1s1', 'w1l1s2', 'w1l2s1', 'w1l2s2'),
        ...hecho(0.7, 'w1l3s1', 'w1l3s2'),
      ],
    );
    expect(mapa[0]!.levels[2]!.status).toBe('COMPLETED');
    expect(mapa[0]!.levels[2]!.score).toBeLessThan(BOSS_PASS_SCORE);
    expect(mapa[1]!.status).toBe('LOCKED');
  });

  it('aprobado con 80% o más abre el mundo siguiente', () => {
    const mapa = buildMap(
      [mundo(1), mundo(2)],
      [
        ...hecho(1, 'w1l1s1', 'w1l1s2', 'w1l2s1', 'w1l2s2'),
        ...hecho(0.8, 'w1l3s1', 'w1l3s2'),
      ],
    );
    expect(mapa[1]!.status).toBe('AVAILABLE');
    expect(mapa[1]!.levels[0]!.status).toBe('AVAILABLE');
  });
});

describe('contenido sin sembrar', () => {
  /** Un mundo cuyo segundo subnivel todavía no tiene lección. */
  const conHueco: WorldInput = {
    id: 'w1',
    order: 1,
    levels: [
      {
        id: 'l1',
        order: 1,
        isBoss: false,
        sublevels: [
          { id: 's1', order: 1, kind: 'VOCAB', hasContent: true },
          { id: 's2', order: 2, kind: 'LISTENING', hasContent: false },
          { id: 's3', order: 3, kind: 'SPEAKING', hasContent: true },
        ],
      },
      { id: 'l2', order: 2, isBoss: false, sublevels: [{ id: 's4', order: 1, kind: 'REVIEW', hasContent: true }] },
    ],
  };

  it('un hueco no bloquea el resto del nivel', () => {
    const mapa = buildMap([conHueco], hecho(1, 's1'));
    // El de en medio no se puede jugar, pero el siguiente sí se abre.
    expect(mapa[0]!.levels[0]!.sublevels[2]!.status).toBe('AVAILABLE');
  });

  it('el nivel se completa sin contar el subnivel vacío', () => {
    const mapa = buildMap([conHueco], hecho(1, 's1', 's3'));
    expect(mapa[0]!.levels[0]!.status).toBe('COMPLETED');
    expect(mapa[0]!.levels[1]!.status).toBe('AVAILABLE');
  });

  it('un nivel entero sin contenido no se da por hecho', () => {
    const vacio: WorldInput = {
      id: 'w9',
      order: 1,
      levels: [
        { id: 'v1', order: 1, isBoss: false, sublevels: [{ id: 'x1', order: 1, kind: 'VOCAB', hasContent: false }] },
      ],
    };
    expect(buildMap([vacio], [])[0]!.levels[0]!.status).toBe('AVAILABLE');
  });

  /**
   * Un nivel vacío no puede completarse nunca. Si además exigiera
   * completarse, un hueco en el temario dejaría muerto el resto del mundo y
   * el jefe no se abriría jamás. Pasó de verdad con "Presente simple" en La
   * Cabaña, que se sembró sin lecciones.
   */
  const conNivelVacio: WorldInput = {
    id: 'w1',
    order: 1,
    levels: [
      { id: 'l1', order: 1, isBoss: false, sublevels: [{ id: 's1', order: 1, kind: 'VOCAB', hasContent: true }] },
      { id: 'l2', order: 2, isBoss: false, sublevels: [{ id: 's2', order: 1, kind: 'GRAMMAR', hasContent: false }] },
      { id: 'l3', order: 3, isBoss: false, sublevels: [{ id: 's3', order: 1, kind: 'SPEAKING', hasContent: true }] },
      { id: 'l4', order: 4, isBoss: true, sublevels: [{ id: 's4', order: 1, kind: 'REVIEW', hasContent: true }] },
    ],
  };

  it('un nivel vacío no bloquea el nivel siguiente', () => {
    const mapa = buildMap([conNivelVacio], hecho(1, 's1'));
    expect(mapa[0]!.levels[1]!.status).toBe('AVAILABLE');
    expect(mapa[0]!.levels[2]!.status).toBe('AVAILABLE');
  });

  it('un nivel vacío no impide que se abra el jefe', () => {
    const mapa = buildMap([conNivelVacio], hecho(1, 's1', 's3'));
    expect(mapa[0]!.levels[3]!.status).toBe('AVAILABLE');
  });

  it('el mundo se completa sin contar los niveles vacíos', () => {
    const mapa = buildMap([conNivelVacio, mundo(2)], hecho(1, 's1', 's3', 's4'));
    expect(mapa[0]!.status).toBe('COMPLETED');
    expect(mapa[1]!.status).toBe('AVAILABLE');
  });
});

describe('mundo sin jefe jugable', () => {
  it('sin jefe en absoluto, deja pasar al terminar los niveles normales', () => {
    const sinJefe: WorldInput = {
      id: 'w1',
      order: 1,
      levels: [
        { id: 'l1', order: 1, isBoss: false, sublevels: [{ id: 's1', order: 1, kind: 'VOCAB', hasContent: true }] },
      ],
    };
    const mapa = buildMap([sinJefe, mundo(2)], hecho(1, 's1'));
    expect(mapa[1]!.status).toBe('AVAILABLE');
  });

  it('con jefe sembrado pero sin ejercicios, tampoco corta el paso', () => {
    // Es el caso real de La Cabaña: el jefe existe en el mapa pero su examen
    // todavía no está escrito. Exigirlo dejaría la expedición muerta ahí.
    const jefeVacio: WorldInput = {
      id: 'w1',
      order: 1,
      levels: [
        { id: 'l1', order: 1, isBoss: false, sublevels: [{ id: 's1', order: 1, kind: 'VOCAB', hasContent: true }] },
        { id: 'l2', order: 2, isBoss: true, sublevels: [{ id: 's2', order: 1, kind: 'REVIEW', hasContent: false }] },
      ],
    };
    const mapa = buildMap([jefeVacio, mundo(2)], hecho(1, 's1'));
    expect(mapa[1]!.status).toBe('AVAILABLE');
  });

  it('un mundo entero sin contenido no corta la expedición', () => {
    // Es el caso real de El Valle Nevado: está en el mapa para enseñar el
    // temario que viene, pero aún no tiene ejercicios. Si exigiera algo,
    // dejaría inalcanzable todo el contenido B1 y B2 que sí existe.
    const vacio: WorldInput = {
      id: 'w2',
      order: 2,
      levels: [
        { id: 'v1', order: 1, isBoss: false, sublevels: [{ id: 'x1', order: 1, kind: 'VOCAB', hasContent: false }] },
        { id: 'v2', order: 2, isBoss: true, sublevels: [{ id: 'x2', order: 1, kind: 'REVIEW', hasContent: false }] },
      ],
    };
    const primero: WorldInput = {
      id: 'w1',
      order: 1,
      levels: [
        { id: 'l1', order: 1, isBoss: false, sublevels: [{ id: 's1', order: 1, kind: 'VOCAB', hasContent: true }] },
      ],
    };

    const mapa = buildMap([primero, vacio, { ...mundo(3), order: 3 }], hecho(1, 's1'));
    expect(mapa[1]!.status).toBe('AVAILABLE');
    expect(mapa[2]!.status, 'el mundo con contenido de después tiene que abrirse').toBe(
      'AVAILABLE',
    );
  });

  it('con jefe jugable, sigue exigiendo el 80%', () => {
    const mapa = buildMap(
      [mundo(1), mundo(2)],
      [...hecho(1, 'w1l1s1', 'w1l1s2', 'w1l2s1', 'w1l2s2'), ...hecho(0.7, 'w1l3s1', 'w1l3s2')],
    );
    expect(mapa[1]!.status).toBe('LOCKED');
  });
});

describe('aterrizaje desde el test de nivelación', () => {
  it('dar por hechos los mundos anteriores abre el mundo del nivel real', () => {
    // El test coloca a un B1 en el mundo 3: los dos primeros se marcan como
    // hechos sin jugarlos, con 0 estrellas.
    const previos = ['w1', 'w2'].flatMap((w) =>
      [1, 2, 3].flatMap((n) => [1, 2].map((s) => `${w}l${n}s${s}`)),
    );
    const filas: ProgressRow[] = previos.map((id) => ({
      sublevelId: id,
      stars: 0,
      bestScore: 1,
      completedAt: new Date('2026-08-10'),
    }));

    const mapa = buildMap([mundo(1), mundo(2), mundo(3)], filas);
    expect(mapa[0]!.status).toBe('COMPLETED');
    expect(mapa[1]!.status).toBe('COMPLETED');
    expect(mapa[2]!.status).toBe('AVAILABLE');
    expect(mapa[2]!.levels[0]!.status).toBe('AVAILABLE');
  });
});

describe('dónde seguir', () => {
  it('apunta al primer subnivel jugable', () => {
    const mapa = buildMap([mundo(1), mundo(2)], hecho(1, 'w1l1s1'));
    expect(nextSublevel(mapa)).toEqual({
      worldId: 'w1',
      levelId: 'w1l1',
      sublevelId: 'w1l1s2',
    });
  });

  it('salta los subniveles sin contenido', () => {
    const conHueco: WorldInput = {
      id: 'w1',
      order: 1,
      levels: [
        {
          id: 'l1',
          order: 1,
          isBoss: false,
          sublevels: [
            { id: 's1', order: 1, kind: 'VOCAB', hasContent: false },
            { id: 's2', order: 2, kind: 'GRAMMAR', hasContent: true },
          ],
        },
      ],
    };
    expect(nextSublevel(buildMap([conHueco], []))?.sublevelId).toBe('s2');
  });

  it('devuelve null cuando no queda nada abierto', () => {
    const mapa = buildMap([mundo(1)], hecho(1, 'w1l1s1', 'w1l1s2', 'w1l2s1', 'w1l2s2', 'w1l3s1', 'w1l3s2'));
    expect(nextSublevel(mapa)).toBeNull();
  });
});
