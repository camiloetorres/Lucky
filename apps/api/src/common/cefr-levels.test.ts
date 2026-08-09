import { describe, expect, it } from 'vitest';
import { combineLevels, nextLevel } from './cefr-levels';

describe('combineLevels', () => {
  it('deja el nivel intacto cuando escrito y hablado coinciden', () => {
    expect(combineLevels('B1', 'B1')).toBe('B1');
    expect(combineLevels('A1', 'A1')).toBe('A1');
  });

  it('redondea hacia abajo: no se le pone contenido que no puede hablar', () => {
    // El caso típico del hispanohablante: reconoce gramática alta, habla poco.
    expect(combineLevels('B2', 'A2')).toBe('B1');
    expect(combineLevels('B1', 'A1')).toBe('A2');
    // Media impar: cae al de abajo, no al de arriba.
    expect(combineLevels('B1', 'B2')).toBe('B1');
  });

  it('también corrige al revés: hablar bien no compensa no reconocer nada', () => {
    expect(combineLevels('A1', 'B2')).toBe('A2');
  });
});

describe('nextLevel', () => {
  it('sube un nivel', () => {
    expect(nextLevel('A1')).toBe('A2');
    expect(nextLevel('B2')).toBe('C1');
  });

  it('C2 es el techo', () => {
    expect(nextLevel('C2')).toBe('C2');
  });
});
