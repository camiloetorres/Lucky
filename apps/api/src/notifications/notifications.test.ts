import { describe, expect, it } from 'vitest';
import { DAYS_BEFORE_FIRST_WHATSAPP, IDLE_DAYS_BEFORE_REMINDER, TEMPLATES } from './notifications.service';

/**
 * El número de WhatsApp que acepta el registro. La misma expresión que valida
 * el DTO: si se separan, el formulario y el servidor discrepan.
 */
const PHONE = /^\+[1-9]\d{7,14}$/;

describe('formato del número de WhatsApp', () => {
  it('acepta números internacionales reales', () => {
    expect(PHONE.test('+573001234567')).toBe(true); // Colombia
    expect(PHONE.test('+14165551234')).toBe(true); // Canadá
    expect(PHONE.test('+34611223344')).toBe(true); // España
  });

  it('rechaza lo que Meta no puede entregar', () => {
    expect(PHONE.test('3001234567')).toBe(false); // sin indicativo
    expect(PHONE.test('+0123456789')).toBe(false); // no empieza por 1-9
    expect(PHONE.test('+57 300 123 4567')).toBe(false); // con espacios
    expect(PHONE.test('+5730012')).toBe(false); // demasiado corto
    expect(PHONE.test('')).toBe(false);
  });
});

describe('reglas de cuándo molestar', () => {
  it('no escribe el mismo día del registro', () => {
    // Meta penaliza los opt-in masivos que nadie usa, y el usuario recién
    // registrado todavía no tiene nada que contar.
    expect(DAYS_BEFORE_FIRST_WHATSAPP).toBeGreaterThanOrEqual(1);
  });

  it('espera varios días antes del recordatorio, no uno', () => {
    expect(IDLE_DAYS_BEFORE_REMINDER).toBeGreaterThanOrEqual(2);
  });
});

describe('plantillas', () => {
  it('todas tienen nombre válido para Meta: minúsculas y guion bajo', () => {
    for (const template of Object.values(TEMPLATES)) {
      expect(template).toMatch(/^[a-z][a-z0-9_]*$/);
    }
  });

  it('cubre los dos casos que pidió el producto: avance y recordatorio', () => {
    expect(TEMPLATES.lessonDone).toBeTruthy();
    expect(TEMPLATES.comeBack).toBeTruthy();
  });
});
