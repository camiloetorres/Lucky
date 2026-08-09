import Anthropic from '@anthropic-ai/sdk';
import { HttpStatus } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { toUserFacingError } from './claude.service';

/**
 * Construye el error tipado que devuelve la SDK para un status dado.
 * `generate` es la fábrica que usa la propia SDK, así que devuelve la misma
 * subclase que veríamos en producción (BadRequestError, RateLimitError…).
 */
function apiError(status: number, message: string) {
  return Anthropic.APIError.generate(
    status,
    { type: 'error', error: { type: 'invalid_request_error', message } },
    message,
    new Headers(),
  );
}

describe('toUserFacingError', () => {
  it('traduce el saldo agotado, que llega como 400 y no como 402', () => {
    const error = toUserFacingError(
      apiError(
        400,
        'Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.',
      ),
    );

    expect(error.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    expect(error.message).toContain('sin créditos');
  });

  it('distingue una clave inválida', () => {
    const error = toUserFacingError(apiError(401, 'invalid x-api-key'));

    expect(error.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    expect(error.message).toContain('ANTHROPIC_API_KEY');
  });

  it('el rate limit sale como 429 para que el cliente pueda reintentar', () => {
    const error = toUserFacingError(apiError(429, 'rate limit exceeded'));

    expect(error.getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(error.message).toContain('saturado');
  });

  it('un 500 de Anthropic no se confunde con un fallo nuestro', () => {
    const error = toUserFacingError(apiError(500, 'internal server error'));

    expect(error.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    expect(error.message).toContain('caído');
  });

  it('un 400 normal no se anuncia como problema de créditos', () => {
    const error = toUserFacingError(apiError(400, 'messages: roles must alternate'));

    expect(error.message).not.toContain('créditos');
    expect(error.message).toBe('El tutor no pudo responder.');
  });

  it('un error que no viene de la API tampoco se filtra al usuario', () => {
    const error = toUserFacingError(new Error('ECONNREFUSED 127.0.0.1:443'));

    expect(error.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    expect(error.message).not.toContain('ECONNREFUSED');
  });
});
