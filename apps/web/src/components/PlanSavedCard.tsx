'use client';

import Link from 'next/link';
import { Lucky } from './Lucky';
import type { PlanPreview, RegisterResult } from '../lib/api';

interface Props {
  result: RegisterResult;
  plan: PlanPreview;
  tutorName: string;
}

/**
 * Confirmación del registro. No es una pantalla de "gracias": es el arranque
 * de la semana 1, porque el momento de máxima intención es justo ahora.
 */
export function PlanSavedCard({ result, plan, tutorName }: Props) {
  const firstWeek = plan.weeksBreakdown[0];
  const firstClass = firstWeek?.items[0];
  const greeting = result.user.name ? `Listo, ${result.user.name}` : 'Listo';

  return (
    <section className="flex flex-col gap-5 rounded-2xl border-2 border-ice bg-sky-top/50 p-6 dark:bg-white/5">
      <div className="text-center">
        <Lucky size={72} className="mx-auto" />
        <h2 className="mt-2 text-2xl font-bold">{greeting}</h2>
        <p className="mt-1 opacity-70">
          {result.planSaved
            ? 'Tu plan está guardado. Puedes cerrar y volver cuando quieras.'
            : 'Tu cuenta está creada, pero el plan no se pudo guardar. Vuelve a generarlo desde tu perfil.'}
        </p>
      </div>

      <dl className="grid grid-cols-3 gap-4 border-y border-black/10 py-4 text-center text-sm dark:border-white/10">
        <div>
          <dt className="opacity-50">Tu nivel</dt>
          <dd className="text-xl font-bold text-sled">{result.user.currentLevel}</dd>
        </div>
        <div>
          <dt className="opacity-50">Meta</dt>
          <dd className="text-xl font-bold text-sled">{plan.targetLevel}</dd>
        </div>
        <div>
          <dt className="opacity-50">Plan</dt>
          <dd className="text-xl font-bold text-sled">{plan.weeks} sem</dd>
        </div>
      </dl>

      {firstClass && (
        <div>
          <p className="text-sm font-semibold opacity-60">Tu primera clase</p>
          <p className="mt-1 text-lg font-semibold">{firstClass.titleEs}</p>
          <p className="mt-1 text-sm opacity-70">{firstClass.descriptionEs}</p>
          <p className="mt-2 text-sm opacity-50">{firstClass.estimatedMinutes} minutos</p>
        </div>
      )}

      {/* El contenido de las lecciones todavía no existe para todos los
          niveles, así que se ofrece lo que sí funciona hoy: hablar con el
          tutor. Prometer un botón que no lleva a nada es peor que no ponerlo. */}
      <Link
        href="/hablar"
        className="rounded-full bg-sled px-6 py-4 text-center text-lg font-semibold text-white transition hover:bg-sled-dark"
      >
        Hablar con {tutorName}
      </Link>

      <Link href="/inicio" className="text-center text-sm opacity-60 underline">
        Ver mi plan completo
      </Link>
    </section>
  );
}
