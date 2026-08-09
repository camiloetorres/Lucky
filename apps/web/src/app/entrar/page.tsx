'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Guacamaya } from '../../components/Guacamaya';
import { api, ApiError, isLoggedIn } from '../../lib/api';

/** Pantalla de entrar. Para quien ya hizo el onboarding y vuelve al día siguiente. */
export default function EntrarPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Si ya hay sesión, entrar no tiene sentido.
  useEffect(() => {
    if (isLoggedIn()) router.replace('/inicio');
  }, [router]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    setError(null);

    try {
      await api.auth.login(email, password);
      router.replace('/inicio');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'No pude entrar. Inténtalo otra vez.',
      );
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-8 px-5 py-10">
      <div className="text-center">
        <Guacamaya size={72} className="mx-auto" />
        <h1 className="mt-3 text-3xl font-bold">Bienvenido de vuelta</h1>
        <p className="mt-1 opacity-60">Tu plan te está esperando.</p>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Tu correo</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
            autoFocus
            className="rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-robin-500 dark:border-white/15 dark:bg-white/5"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Tu contraseña</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
            className="rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-robin-500 dark:border-white/15 dark:bg-white/5"
          />
        </label>

        {error && (
          <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm text-red-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || !email || !password}
          className="mt-1 rounded-full bg-robin-500 px-6 py-4 text-lg font-semibold text-white transition hover:bg-robin-600 disabled:opacity-40"
        >
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
      </form>

      <p className="text-center text-sm opacity-60">
        ¿Todavía no tienes plan?{' '}
        <Link href="/tutor" className="font-semibold text-robin-600 underline">
          Habla con Robin
        </Link>{' '}
        y te hace uno en 10 minutos.
      </p>
    </main>
  );
}
