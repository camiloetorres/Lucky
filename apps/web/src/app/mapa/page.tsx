'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Lucky } from '../../components/Lucky';
import { PawPath } from '../../components/PawPath';
import {
  api,
  ApiError,
  isLoggedIn,
  type GameMap,
  type MapLevel,
  type MapSublevel,
  type MapWorld,
  type SublevelKind,
} from '../../lib/api';

/** El icono de cada tipo de subnivel (especificación §3.1). */
const KIND_ICON: Record<SublevelKind, string> = {
  VOCAB: '🦴',
  GRAMMAR: '🧩',
  LISTENING: '🎧',
  SPEAKING: '🎙',
  REVIEW: '❄',
};

const KIND_LABEL: Record<SublevelKind, string> = {
  VOCAB: 'Vocabulario',
  GRAMMAR: 'Gramática',
  LISTENING: 'Listening',
  SPEAKING: 'Habla con Lucky',
  REVIEW: 'Repaso',
};

/**
 * La Expedición de Lucky: el mapa de mundos.
 *
 * El estado de cada nivel lo decide el servidor y aquí solo se pinta. Un
 * candado dibujado por el cliente sería decorativo — la API rechaza abrir lo
 * que no toca.
 */
export default function MapaPage() {
  const router = useRouter();
  const [map, setMap] = useState<GameMap | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const datos = await api.game.map();
      setMap(datos);
      // Se despliega el nivel donde toca seguir, para no hacer buscar.
      setAbierto((previo) => previo ?? datos.next?.levelId ?? null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace('/entrar');
        return;
      }
      setError(err instanceof Error ? err.message : 'No pude cargar el mapa');
    }
  }, [router]);

  useEffect(() => {
    if (!isLoggedIn()) {
      router.replace('/entrar');
      return;
    }
    void cargar();
  }, [router, cargar]);

  if (error) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-5 text-center">
        <p className="text-red-600">{error}</p>
        <button
          type="button"
          onClick={() => void cargar()}
          className="btn-press rounded-full border-sled-dark bg-sled px-6 py-3 font-semibold text-white"
        >
          Reintentar
        </button>
      </main>
    );
  }

  if (!map) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="opacity-60">Desplegando el mapa…</p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col gap-4 px-5 py-6">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Lucky size={44} headOnly />
          <div>
            <h1 className="text-xl font-bold">La Expedición de Lucky</h1>
            <p className="text-sm opacity-60">De La Cabaña a La Aurora Boreal</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => router.push('/inicio')}
          className="text-sm opacity-50 underline"
        >
          Mi plan
        </button>
      </header>

      {map.next && (
        <button
          type="button"
          onClick={() => setAbierto(map.next!.levelId)}
          className="btn-press rounded-2xl border-sled-dark bg-sled px-5 py-4 text-left text-white"
        >
          <span className="block text-lg font-semibold">Continuar la expedición</span>
          <span className="block text-sm opacity-85">Te llevo donde te quedaste</span>
        </button>
      )}

      {map.worlds.map((world) => (
        <World
          key={world.id}
          world={world}
          abierto={abierto}
          onAbrir={(levelId) => setAbierto((p) => (p === levelId ? null : levelId))}
          onJugar={(sub) =>
            router.push(
              sub.lessonType === 'CONVERSATION'
                ? `/hablar?leccion=${sub.lessonId}`
                : `/leccion/${sub.lessonId}?sub=${sub.id}`,
            )
          }
        />
      ))}
    </main>
  );
}

function World({
  world,
  abierto,
  onAbrir,
  onJugar,
}: {
  world: MapWorld;
  abierto: string | null;
  onAbrir: (levelId: string) => void;
  onJugar: (sub: MapSublevel) => void;
}) {
  const cerrado = world.status === 'LOCKED';

  return (
    <section className="mt-4">
      <div
        className="flex items-center gap-3 rounded-2xl px-4 py-3"
        style={{ background: cerrado ? 'transparent' : `${world.colorHex}22` }}
      >
        <span className="text-3xl" aria-hidden>
          {cerrado ? '🔒' : world.emoji}
        </span>
        <div className="flex-1">
          <p className="font-bold" style={{ color: cerrado ? undefined : world.colorHex }}>
            Mundo {world.order} · {world.name}
          </p>
          <p className="text-sm opacity-70">{world.descriptionEs}</p>
        </div>
        <span className="shrink-0 rounded-full bg-white/70 px-2.5 py-1 text-xs font-semibold dark:bg-white/10">
          {world.cefr}
        </span>
      </div>

      <ol className={`mt-2 flex flex-col items-center ${cerrado ? 'opacity-45' : ''}`}>
        {world.levels.map((level, i) => (
          <li key={level.id} className="flex w-full flex-col items-center">
            {i > 0 && <PawPath done={world.levels[i - 1]!.status === 'COMPLETED'} />}
            <Level
              level={level}
              color={world.colorHex}
              expandido={abierto === level.id}
              onAbrir={() => onAbrir(level.id)}
              onJugar={onJugar}
            />
          </li>
        ))}
      </ol>
    </section>
  );
}

function Level({
  level,
  color,
  expandido,
  onAbrir,
  onJugar,
}: {
  level: MapLevel;
  color: string;
  expandido: boolean;
  onAbrir: () => void;
  onJugar: (sub: MapSublevel) => void;
}) {
  const cerrado = level.status === 'LOCKED';
  const hecho = level.status === 'COMPLETED';
  const conContenido = level.sublevels.filter((s) => s.lessonId).length;

  return (
    <div className="w-full">
      <button
        type="button"
        disabled={cerrado}
        onClick={onAbrir}
        aria-expanded={expandido}
        className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${
          cerrado
            ? 'border-black/10 dark:border-white/15'
            : 'border-black/10 hover:border-sled dark:border-white/15'
        }`}
        style={hecho ? { borderColor: color, background: `${color}14` } : undefined}
      >
        {/* La ficha del nivel: el jefe lleva corona. */}
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white"
          style={{ background: cerrado ? '#C7D4DE' : hecho ? color : '#D9483B' }}
          aria-hidden
        >
          {cerrado ? '🔒' : level.isBoss ? '👑' : level.order}
        </span>

        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{level.title}</span>
          <span className="block truncate text-sm opacity-60">{level.topicEs}</span>
        </span>

        {level.stars > 0 && (
          <span className="shrink-0 text-sm" aria-label={`${level.stars} de 3 estrellas`}>
            {'⭐'.repeat(level.stars)}
          </span>
        )}
      </button>

      {expandido && !cerrado && (
        <ul className="mt-1 mb-1 flex flex-col gap-1 pl-6">
          {conContenido === 0 && (
            <li className="rounded-xl bg-black/5 px-4 py-3 text-sm opacity-70 dark:bg-white/5">
              Este nivel todavía está en preparación. Puedes seguir con el siguiente.
            </li>
          )}
          {level.sublevels.map((sub) => (
            <Sublevel key={sub.id} sub={sub} onJugar={() => onJugar(sub)} />
          ))}
        </ul>
      )}
    </div>
  );
}

function Sublevel({ sub, onJugar }: { sub: MapSublevel; onJugar: () => void }) {
  const jugable = sub.status === 'AVAILABLE' && sub.lessonId !== null;
  const hecho = sub.status === 'COMPLETED';
  const sinContenido = sub.lessonId === null;

  // Un subnivel sin ejercicios no es un botón: pulsarlo abriría un
  // reproductor vacío. Se deja a la vista para que el temario se entienda.
  if (sinContenido) {
    return (
      <li className="flex items-center gap-3 rounded-xl px-4 py-2 text-sm opacity-40">
        <span aria-hidden>{KIND_ICON[sub.kind]}</span>
        <span className="flex-1">{KIND_LABEL[sub.kind]}</span>
        <span className="text-xs">en preparación</span>
      </li>
    );
  }

  return (
    <li>
      <button
        type="button"
        disabled={!jugable && !hecho}
        onClick={onJugar}
        className={`flex w-full items-center gap-3 rounded-xl border px-4 py-2.5 text-left text-sm transition ${
          hecho
            ? 'border-ice bg-sky-top/60 dark:bg-ice/10'
            : jugable
              ? 'border-sled/40 hover:border-sled'
              : 'border-black/10 opacity-40 dark:border-white/15'
        }`}
      >
        <span aria-hidden>{KIND_ICON[sub.kind]}</span>
        <span className="flex-1">
          <span className="block font-medium">{sub.title ?? KIND_LABEL[sub.kind]}</span>
          <span className="block text-xs opacity-60">
            {KIND_LABEL[sub.kind]}
            {sub.estimatedMinutes ? ` · ${sub.estimatedMinutes} min` : ''}
          </span>
        </span>
        {hecho ? (
          <span aria-label={`${sub.stars} de 3 estrellas`}>{'⭐'.repeat(sub.stars) || '✓'}</span>
        ) : jugable ? (
          <span className="font-semibold text-sled">Jugar →</span>
        ) : (
          <span aria-hidden className="opacity-50">
            🔒
          </span>
        )}
      </button>
    </li>
  );
}
