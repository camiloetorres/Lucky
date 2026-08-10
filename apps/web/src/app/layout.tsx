import type { Metadata } from 'next';
import { Baloo_2, Nunito } from 'next/font/google';
import './globals.css';

/*
 * Baloo 2 para títulos y botones, Nunito para el cuerpo (especificación §2.2).
 * next/font las descarga en el build y las sirve desde nuestro dominio: no hay
 * petición a Google en tiempo de ejecución.
 */
const baloo = Baloo_2({
  subsets: ['latin'],
  variable: '--font-baloo',
  weight: ['500', '600', '700', '800'],
});

const nunito = Nunito({
  subsets: ['latin'],
  variable: '--font-nunito',
});

export const metadata: Metadata = {
  title: 'Lucky — Aprende inglés',
  description:
    'La expedición de Lucky: aprende inglés jugando, con un tutor de voz que te corrige y te habla en español cuando te trabas. Hecha para hispanohablantes.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${baloo.variable} ${nunito.variable}`}>
      <body>{children}</body>
    </html>
  );
}
