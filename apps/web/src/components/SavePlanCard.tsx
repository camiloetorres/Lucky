'use client';

import { useState } from 'react';
import { api, ApiError, type PlanPreview, type RegisterResult } from '../lib/api';

interface Props {
  sessionId: string;
  plan: PlanPreview;
  /** Nombre que el tutor recogió en la entrevista, para no volver a pedirlo. */
  suggestedName: string | null;
  onSaved: (result: RegisterResult) => void;
}

const MIN_PASSWORD = 8;

/**
 * Guardar el plan, no "registrarse".
 *
 * Aparece al final del onboarding, cuando el usuario ya tiene delante su nivel
 * medido y su programa: es el único momento en que dar el correo tiene una
 * contrapartida clara. Por eso el copy habla de lo que conserva, no de crear
 * una cuenta.
 */
export function SavePlanCard({ sessionId, plan, suggestedName, onSaved }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState(suggestedName ?? '');
  const [showPassword, setShowPassword] = useState(false);
  const [wantsWhatsapp, setWantsWhatsapp] = useState(false);
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const passwordTooShort = password.length > 0 && password.length < MIN_PASSWORD;

  // Se normaliza aquí porque el usuario escribe con espacios y guiones y el
  // servidor solo acepta el formato internacional compacto.
  const normalizedPhone = phone.replace(/[\s().-]/g, '');
  const phoneValid = /^\+[1-9]\d{7,14}$/.test(normalizedPhone);
  const phoneInvalid = wantsWhatsapp && phone.length > 0 && !phoneValid;

  // Marcar la casilla y no poner número no bloquea el registro: se guarda la
  // cuenta sin WhatsApp y ya lo activará desde su perfil.
  const canSubmit =
    email.includes('@') && password.length >= MIN_PASSWORD && !phoneInvalid && !busy;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;

    setBusy(true);
    setError(null);

    try {
      const result = await api.auth.register({
        email: email.trim(),
        password,
        name: name.trim() || undefined,
        sessionId,
        ...(wantsWhatsapp && phoneValid
          ? { whatsappPhone: normalizedPhone, whatsappOptIn: true }
          : {}),
      });
      onSaved(result);
    } catch (err) {
      // El 409 del backend ya viene con un mensaje útil en español.
      setError(
        err instanceof ApiError
          ? err.message
          : 'No pude guardar tu plan. Inténtalo otra vez.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border-2 border-robin-500 p-6">
      <h2 className="text-xl font-bold">Guarda tu plan</h2>
      <p className="mt-2 text-sm leading-relaxed opacity-70">
        Ahora mismo esto vive solo en este navegador. Si cierras la pestaña, se pierde.
      </p>

      <ul className="mt-4 flex flex-col gap-1.5 text-sm">
        <Kept>
          Tu nivel {plan.startLevel} y las bandas de tu prueba oral
        </Kept>
        <Kept>Tu programa de {plan.weeks} semanas, con las clases de las 4 primeras</Kept>
        <Kept>Todo lo que le contaste al tutor, para que no empiece de cero mañana</Kept>
      </ul>

      <form onSubmit={submit} className="mt-6 flex flex-col gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Tu nombre</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="given-name"
            placeholder="Cómo quieres que te llame el tutor"
            className="rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-robin-500 dark:border-white/15 dark:bg-white/5"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Tu correo</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
            placeholder="tucorreo@ejemplo.com"
            className="rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-robin-500 dark:border-white/15 dark:bg-white/5"
          />
        </label>

        {/* WhatsApp va con casilla desmarcada y separada del resto del
            formulario: Meta suspende cuentas por opt-in ambiguo, y meterlo
            dentro de "acepto los términos" es exactamente eso. */}
        <div className="rounded-xl border border-black/10 p-4 dark:border-white/15">
          <label className="flex cursor-pointer gap-3">
            <input
              type="checkbox"
              checked={wantsWhatsapp}
              onChange={(event) => setWantsWhatsapp(event.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-robin-500"
            />
            <span>
              <span className="block text-sm font-medium">
                Avísame por WhatsApp
              </span>
              <span className="mt-0.5 block text-xs opacity-60">
                Tu avance después de cada clase, y un recordatorio si llevas días
                sin practicar. Nada más.
              </span>
            </span>
          </label>

          {wantsWhatsapp && (
            <div className="mt-3">
              <input
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                autoComplete="tel"
                inputMode="tel"
                placeholder="+57 300 123 4567"
                aria-label="Tu número de WhatsApp"
                aria-describedby="phone-hint"
                className="w-full rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-robin-500 dark:border-white/15 dark:bg-white/5"
              />
              <span
                id="phone-hint"
                className={`mt-1 block text-xs ${phoneInvalid ? 'text-amber-600' : 'opacity-50'}`}
              >
                Con el indicativo del país. Puedes darte de baja cuando quieras.
              </span>
            </div>
          )}
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Una contraseña</span>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              required
              minLength={MIN_PASSWORD}
              aria-describedby="password-hint"
              className="w-full rounded-xl border border-black/10 px-4 py-3 pr-20 outline-none focus:border-robin-500 dark:border-white/15 dark:bg-white/5"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute top-1/2 right-3 -translate-y-1/2 text-sm font-medium text-robin-600"
            >
              {showPassword ? 'Ocultar' : 'Ver'}
            </button>
          </div>
          <span
            id="password-hint"
            className={`text-xs ${passwordTooShort ? 'text-amber-600' : 'opacity-50'}`}
          >
            Mínimo {MIN_PASSWORD} caracteres.
          </span>
        </label>

        {error && (
          <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm text-red-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={!canSubmit}
          className="mt-1 rounded-full bg-robin-500 px-6 py-4 text-lg font-semibold text-white transition hover:bg-robin-600 disabled:opacity-40"
        >
          {busy ? 'Guardando…' : 'Guardar mi plan'}
        </button>
      </form>

      <p className="mt-4 text-center text-xs opacity-50">
        Gratis. Sin tarjeta. Puedes borrar tu cuenta cuando quieras.
      </p>
    </section>
  );
}

function Kept({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2">
      <span className="text-robin-500" aria-hidden>
        ✓
      </span>
      <span className="opacity-80">{children}</span>
    </li>
  );
}
