import { Guacamaya } from '../components/Guacamaya';
import { StartLinks } from '../components/StartLinks';

/**
 * Pantalla [0] — Landing.
 *
 * "Empezar" abre directamente la conversación con el tutor: la entrevista es
 * lo primero que pasa, antes de cualquier formulario.
 */
export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-8 px-6 text-center">
      <Guacamaya size={96} />

      <div className="space-y-3">
        <h1 className="text-5xl font-bold tracking-tight">Robin</h1>
        <p className="text-xl text-balance opacity-80">
          Aprende inglés de verdad. Hecho para hispanohablantes.
        </p>
        <p className="text-balance opacity-60">
          Habla con tu tutor, descubre tu nivel real y llévate un programa hecho para ti.
        </p>
      </div>

      <StartLinks />

      <p className="text-sm opacity-50">
        Sin registro para empezar. Primero descubres tu nivel, luego guardas tu progreso.
      </p>
    </main>
  );
}
