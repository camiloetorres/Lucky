'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { isLoggedIn } from '../lib/api';

/**
 * Los enlaces de la portada. Cambian según si ya hay sesión, así que se
 * resuelven en el cliente: la portada es estática y no puede saberlo.
 *
 * Mientras no se sabe, se muestra el camino de usuario nuevo: es el mayoritario
 * y no hace parpadear la pantalla a quien llega por primera vez.
 */
export function StartLinks() {
  const [logged, setLogged] = useState(false);

  useEffect(() => setLogged(isLoggedIn()), []);

  if (logged) {
    return (
      <div className="flex flex-col items-center gap-4">
        <Link
          href="/inicio"
          className="rounded-full bg-robin-500 px-8 py-4 text-lg font-semibold text-white transition hover:bg-robin-600"
        >
          Ir a mi plan
        </Link>
        <Link href="/hablar" className="text-sm opacity-60 underline">
          O hablar con mi tutor
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <Link
        href="/tutor"
        className="rounded-full bg-robin-500 px-8 py-4 text-lg font-semibold text-white transition hover:bg-robin-600"
      >
        Hablar con Robin
      </Link>
      <Link href="/entrar" className="text-sm opacity-60 underline">
        Ya tengo cuenta
      </Link>
    </div>
  );
}
