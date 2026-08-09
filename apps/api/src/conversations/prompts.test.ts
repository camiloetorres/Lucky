import { describe, expect, it } from 'vitest';
import { COMPLETION_MARKERS, composeSystemPrompt, extractMarker } from './prompts';

describe('extractMarker', () => {
  it('detecta la marca y la quita del texto', () => {
    const raw = `Perfecto, ya te conozco.\n\n${COMPLETION_MARKERS.interview}`;
    const result = extractMarker(raw, COMPLETION_MARKERS.interview);

    expect(result.found).toBe(true);
    expect(result.text).toBe('Perfecto, ya te conozco.');
    expect(result.text).not.toContain('[');
  });

  it('deja el texto intacto cuando no hay marca', () => {
    const result = extractMarker('¿A qué te dedicas?', COMPLETION_MARKERS.interview);

    expect(result.found).toBe(false);
    expect(result.text).toBe('¿A qué te dedicas?');
  });

  it('quita la marca aunque venga en medio del mensaje', () => {
    const raw = `Listo. ${COMPLETION_MARKERS.speaking} Gracias.`;
    const result = extractMarker(raw, COMPLETION_MARKERS.speaking);

    expect(result.found).toBe(true);
    expect(result.text).toBe('Listo.  Gracias.');
  });

  it('colapsa los saltos de línea que deja la marca', () => {
    const raw = `Ya está.\n\n\n\n${COMPLETION_MARKERS.speaking}\n\n\n\nfin`;
    expect(extractMarker(raw, COMPLETION_MARKERS.speaking).text).toBe('Ya está.\n\nfin');
  });
});

describe('composeSystemPrompt', () => {
  it('mantiene la personalidad del tutor delante del modo', () => {
    const composed = composeSystemPrompt('Eres Robin.', 'MODO: ENTREVISTA');

    expect(composed.indexOf('Eres Robin.')).toBeLessThan(composed.indexOf('MODO: ENTREVISTA'));
  });
});
