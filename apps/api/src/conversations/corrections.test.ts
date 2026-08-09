import { describe, expect, it } from 'vitest';
import { extractCorrections } from './claude.service';

describe('extractCorrections', () => {
  it('separa el bloque del texto que ve el usuario', () => {
    const raw = `Nice try!\n<corrections>[{"original":"I go","corrected":"I went","ruleEs":"Pasado simple."}]</corrections>`;
    const { text, corrections } = extractCorrections(raw);

    expect(text).toBe('Nice try!');
    expect(text).not.toContain('corrections');
    expect(corrections).toHaveLength(1);
    expect(corrections[0]?.corrected).toBe('I went');
  });

  it('quita repetidas dentro del mismo turno', () => {
    // El tutor a veces reincide y vuelve a listar errores anteriores.
    const raw = `Ok.<corrections>[
      {"original":"Is very useful","corrected":"It is very useful","ruleEs":"Falta el sujeto."},
      {"original":"is very useful.","corrected":"It is very useful.","ruleEs":"Falta el sujeto."},
      {"original":"He like it","corrected":"He likes it","ruleEs":"Tercera persona lleva -s."}
    ]</corrections>`;

    const { corrections } = extractCorrections(raw);

    expect(corrections).toHaveLength(2);
    expect(corrections.map((c) => c.corrected)).toEqual([
      'It is very useful',
      'He likes it',
    ]);
  });

  it('un bloque roto no tumba el turno: se pierden las correcciones, no la charla', () => {
    const raw = 'Good!\n<corrections>{esto no es json}</corrections>';
    const { text, corrections } = extractCorrections(raw);

    expect(text).toBe('Good!');
    expect(corrections).toEqual([]);
  });

  it('sin bloque devuelve el texto intacto', () => {
    const { text, corrections } = extractCorrections('What did you do yesterday?');

    expect(text).toBe('What did you do yesterday?');
    expect(corrections).toEqual([]);
  });

  it('descarta entradas con la forma equivocada', () => {
    const raw = `Ok.<corrections>[{"original":"a"},{"original":"b","corrected":"c","ruleEs":"d"}]</corrections>`;

    expect(extractCorrections(raw).corrections).toHaveLength(1);
  });
});
