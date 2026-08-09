import { describe, expect, it } from 'vitest';
import { DAYS_BETWEEN_REMINDERS, localHour } from './reminders.service';

describe('localHour', () => {
  // 2026-08-09 18:00 UTC. Bogotá va 5 horas por detrás.
  const noonUtc = new Date('2026-08-09T18:00:00Z');

  it('devuelve la hora que es donde vive el usuario, no la del servidor', () => {
    expect(localHour('UTC', noonUtc)).toBe(18);
    expect(localHour('America/Bogota', noonUtc)).toBe(13);
    expect(localHour('Europe/Madrid', noonUtc)).toBe(20);
    expect(localHour('America/Toronto', noonUtc)).toBe(14);
    expect(localHour('Australia/Sydney', noonUtc)).toBe(4);
  });

  it('media noche sale como 0, no como 24', () => {
    // 05:00 UTC son las 00:00 en Bogotá.
    expect(localHour('America/Bogota', new Date('2026-08-09T05:00:00Z'))).toBe(0);
  });

  it('una zona horaria inválida no tumba el job: cae a UTC', () => {
    expect(localHour('Marte/Olympus', noonUtc)).toBe(18);
    expect(localHour('', noonUtc)).toBe(18);
  });

  it('respeta el horario de verano', () => {
    // Toronto: UTC-4 en agosto (EDT), UTC-5 en enero (EST).
    expect(localHour('America/Toronto', new Date('2026-08-09T18:00:00Z'))).toBe(14);
    expect(localHour('America/Toronto', new Date('2026-01-09T18:00:00Z'))).toBe(13);
  });
});

describe('cadencia de los recordatorios', () => {
  it('no insiste a diario: la app recuerda, no acosa', () => {
    expect(DAYS_BETWEEN_REMINDERS).toBeGreaterThanOrEqual(2);
  });
});
