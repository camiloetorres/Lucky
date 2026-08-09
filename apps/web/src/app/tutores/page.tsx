'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import {
  ACCENT_LABEL,
  ACCENT_SHORT,
  AccentFlag,
  TutorAvatar,
  type Accent,
} from '../../components/TutorAvatar';
import { useVoice } from '../../hooks/useVoice';
import { api, ApiError, isLoggedIn, type Me, type TutorOption } from '../../lib/api';

/**
 * Elegir tutor. Cada uno tiene su cara, su acento y su forma de enseñar.
 *
 * El botón de escuchar es lo que de verdad decide: un acento no se elige
 * leyendo "británico", se elige oyéndolo.
 */
export default function TutoresPage() {
  const router = useRouter();
  const voice = useVoice();

  const [tutors, setTutors] = useState<TutorOption[]>([]);
  const [me, setMe] = useState<Me | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [list, profile] = await Promise.all([
        api.tutors.list(),
        api.users.me().catch(() => null),
      ]);
      setTutors(list);
      setMe(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pude cargar los tutores');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isLoggedIn()) {
      router.replace('/entrar');
      return;
    }
    void load();
  }, [router, load]);

  /** Una frase de muestra en el acento del tutor, para poder compararlos. */
  function preview(tutor: TutorOption) {
    void voice.speak(
      `Hi, I'm ${tutor.name}. Let's practise your English together — you'll do great.`,
      'en',
      tutor.accent,
    );
  }

  async function choose(tutor: TutorOption) {
    if (tutor.locked || saving) return;
    setSaving(tutor.id);
    setError(null);

    try {
      await api.tutors.select(tutor.id);
      voice.stop();
      router.push('/inicio');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No pude cambiar tu tutor');
      setSaving(null);
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="opacity-60">Cargando tutores…</p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-5 py-8">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Elige tu tutor</h1>
          <p className="mt-1 text-sm opacity-60">
            Cada uno tiene su acento y su forma de enseñar. Escúchalos antes de decidir.
          </p>
        </div>
        <Link href="/inicio" className="text-sm opacity-50 underline">
          Volver
        </Link>
      </header>

      {error && (
        <p role="alert" className="rounded-xl bg-red-500/10 p-4 text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {tutors.map((tutor) => {
          const current = me?.tutor?.id === tutor.id;

          return (
            <article
              key={tutor.id}
              className={`flex flex-col gap-3 rounded-2xl border p-5 transition ${
                current
                  ? 'border-robin-500 bg-robin-50/50 dark:bg-white/5'
                  : tutor.locked
                    ? 'border-black/10 opacity-60 dark:border-white/15'
                    : 'border-black/10 hover:border-robin-500 dark:border-white/15'
              }`}
            >
              <div className="flex items-start gap-4">
                <TutorAvatar
                  avatarKey={tutor.avatarKey}
                  name={tutor.name}
                  size={72}
                  className="shrink-0"
                />

                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold">{tutor.name}</h2>
                    {current && (
                      <span className="rounded-full bg-robin-500 px-2 py-0.5 text-xs font-semibold text-white">
                        Tu tutor
                      </span>
                    )}
                  </div>

                  <p className="mt-0.5 flex items-center gap-1.5 text-sm opacity-70">
                    <AccentFlag accent={tutor.accent as Accent} />
                    Acento {ACCENT_SHORT[tutor.accent as Accent]?.toLowerCase()} ·{' '}
                    {ACCENT_LABEL[tutor.accent as Accent]}
                  </p>
                </div>
              </div>

              <p className="text-sm leading-relaxed opacity-80">{tutor.personaEs}</p>

              {tutor.locked && (
                <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-700">
                  {tutor.lockReason === 'PREMIUM'
                    ? 'Solo para Premium'
                    : `Se desbloquea en nivel ${tutor.minLevel}`}
                </p>
              )}

              <div className="mt-auto flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => preview(tutor)}
                  disabled={!voice.supported.speak}
                  className="rounded-full border border-black/10 px-4 py-2 text-sm font-medium transition hover:border-robin-500 disabled:opacity-40 dark:border-white/15"
                >
                  🔊 Escuchar
                </button>

                <button
                  type="button"
                  onClick={() => void choose(tutor)}
                  disabled={tutor.locked || current || saving !== null}
                  className="flex-1 rounded-full bg-robin-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-robin-600 disabled:opacity-40"
                >
                  {current ? 'Ya es tu tutor' : saving === tutor.id ? 'Cambiando…' : 'Elegir'}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {!voice.supported.speak && (
        <p className="text-center text-sm opacity-50">
          Tu navegador no puede reproducir voz. Usa Chrome o Edge para oír los acentos.
        </p>
      )}
    </main>
  );
}
