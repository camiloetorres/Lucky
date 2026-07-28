import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Robin — Aprende inglés',
  description:
    'La plataforma para aprender inglés hecha para hispanohablantes. Tutor con IA, práctica real de conversación y explicaciones en español.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
