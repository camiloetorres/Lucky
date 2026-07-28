/**
 * Pantalla [0] del onboarding — Landing / Splash.
 *
 * Placeholder del scaffold: el flujo real de 10 pantallas está definido en
 * docs/flujo-onboarding.md y todavía no está implementado.
 */
export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-8 px-6 text-center">
      <div className="text-6xl" aria-hidden>
        🐦
      </div>

      <div className="space-y-3">
        <h1 className="text-5xl font-bold tracking-tight">Robin</h1>
        <p className="text-xl text-balance opacity-80">
          Aprende inglés de verdad. Hecho para hispanohablantes.
        </p>
      </div>

      <button
        type="button"
        className="rounded-full bg-robin-500 px-8 py-4 text-lg font-semibold text-white transition hover:bg-robin-600"
      >
        Empezar
      </button>

      <p className="text-sm opacity-50">
        Sin registro para empezar. Primero descubres tu nivel, luego guardas tu progreso.
      </p>
    </main>
  );
}
