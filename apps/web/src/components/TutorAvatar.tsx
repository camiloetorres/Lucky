/**
 * Retratos de los tutores.
 *
 * Son ilustraciones vectoriales, no fotos: una foto de una persona que no
 * existe se presta a confusión sobre si el tutor es humano, y una foto de una
 * persona que sí existe necesita derechos de imagen. El dibujo deja claro que
 * es un personaje, escala sin pixelarse y no depende de ningún servidor.
 *
 * Cuando haya arte definitivo, `Tutor.imageUrl` lo sustituye sin tocar esto.
 */

import { Lucky } from './Lucky';

export type Accent = 'american' | 'british' | 'australian' | 'south_african';

/** El país que se le enseña al usuario junto al acento. */
export const ACCENT_LABEL: Record<Accent, string> = {
  american: 'Estados Unidos',
  british: 'Reino Unido',
  australian: 'Australia',
  south_african: 'Sudáfrica',
};

export const ACCENT_SHORT: Record<Accent, string> = {
  american: 'Americano',
  british: 'Británico',
  australian: 'Australiano',
  south_african: 'Sudafricano',
};

interface Palette {
  skin: string;
  skinShade: string;
  hair: string;
  shirt: string;
  bg: string;
}

/** Cada retrato: paleta y rasgos. Sin fotos, sin dependencias externas. */
const AVATARS: Record<string, Palette & { style: 'long' | 'short' | 'curly' | 'bun' | 'beard' }> = {
  sofia: { skin: '#E8B48C', skinShade: '#D19B70', hair: '#7C2D12', shirt: '#F97316', bg: '#FFEDD5', style: 'long' },
  james: { skin: '#F5D5B8', skinShade: '#E5BE9C', hair: '#A16207', shirt: '#1D4ED8', bg: '#DBEAFE', style: 'short' },
  marcus: { skin: '#8D5524', skinShade: '#74451D', hair: '#18181B', shirt: '#334155', bg: '#E2E8F0', style: 'beard' },
  ava: { skin: '#F7D7BE', skinShade: '#E8C0A0', hair: '#D97706', shirt: '#0EA5E9', bg: '#E0F2FE', style: 'curly' },
  nora: { skin: '#C68642', skinShade: '#A96F35', hair: '#292524', shirt: '#7C3AED', bg: '#EDE9FE', style: 'bun' },
  thandi: { skin: '#6B4226', skinShade: '#553219', hair: '#1C1917', shirt: '#EAB308', bg: '#FEF9C3', style: 'curly' },
  default: { skin: '#E8B48C', skinShade: '#D19B70', hair: '#3F3F46', shirt: '#64748B', bg: '#F1F5F9', style: 'short' },
};

export function TutorAvatar({
  avatarKey,
  name,
  size = 96,
  className,
}: {
  avatarKey: string;
  name: string;
  size?: number;
  className?: string;
}) {
  // Lucky no es un retrato humano: es la mascota, y es el tutor por defecto.
  if (avatarKey === 'lucky') {
    return (
      <span
        className={className}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: size,
          height: size,
          borderRadius: '50%',
          background: '#DCEEF9',
        }}
      >
        <Lucky size={Math.round(size * 0.86)} headOnly />
      </span>
    );
  }

  const a = AVATARS[avatarKey] ?? AVATARS.default!;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`Retrato de ${name}`}
      className={className}
    >
      <circle cx="48" cy="48" r="48" fill={a.bg} />

      {/* Hombros: dan el corte de retrato y separan la cara del fondo. */}
      <path d="M14 96c0-16 15-26 34-26s34 10 34 26z" fill={a.shirt} />
      <path d="M40 66h16v10a8 8 0 0 1-16 0z" fill={a.skinShade} />

      {/* Pelo de atrás, para los estilos que asoman por los hombros. */}
      {a.style === 'long' && <path d="M22 46c0-16 12-26 26-26s26 10 26 26v30c-6-6-10-14-10-24H32c0 10-4 18-10 24z" fill={a.hair} />}
      {a.style === 'curly' && (
        <>
          <circle cx="26" cy="44" r="11" fill={a.hair} />
          <circle cx="70" cy="44" r="11" fill={a.hair} />
        </>
      )}

      {/* Cara. */}
      <ellipse cx="48" cy="44" rx="21" ry="24" fill={a.skin} />
      <ellipse cx="27" cy="46" rx="4" ry="6" fill={a.skin} />
      <ellipse cx="69" cy="46" rx="4" ry="6" fill={a.skin} />

      {/* Pelo de delante, distinto por estilo. */}
      {a.style === 'short' && <path d="M27 40c0-14 9-22 21-22s21 8 21 22c-4-6-9-9-21-9s-17 3-21 9z" fill={a.hair} />}
      {a.style === 'long' && <path d="M27 40c0-14 9-22 21-22s21 8 21 22c-3-7-10-10-21-10s-18 3-21 10z" fill={a.hair} />}
      {a.style === 'beard' && (
        <>
          <path d="M27 40c0-14 9-22 21-22s21 8 21 22c-4-6-9-9-21-9s-17 3-21 9z" fill={a.hair} />
          <path d="M30 50c0 13 8 22 18 22s18-9 18-22c-3 8-9 12-18 12s-15-4-18-12z" fill={a.hair} opacity="0.9" />
        </>
      )}
      {a.style === 'curly' && (
        <>
          <circle cx="34" cy="26" r="10" fill={a.hair} />
          <circle cx="48" cy="21" r="11" fill={a.hair} />
          <circle cx="62" cy="26" r="10" fill={a.hair} />
        </>
      )}
      {a.style === 'bun' && (
        <>
          <path d="M27 40c0-14 9-22 21-22s21 8 21 22c-4-6-9-9-21-9s-17 3-21 9z" fill={a.hair} />
          <circle cx="48" cy="14" r="8" fill={a.hair} />
        </>
      )}

      {/* Ojos y sonrisa. Mirada al frente: el tutor te está hablando a ti. */}
      <circle cx="40" cy="44" r="2.6" fill="#1F2937" />
      <circle cx="56" cy="44" r="2.6" fill="#1F2937" />
      <circle cx="40.8" cy="43.2" r="0.9" fill="#FFFFFF" />
      <circle cx="56.8" cy="43.2" r="0.9" fill="#FFFFFF" />
      <path d="M41 54c2 2.5 4.5 3.5 7 3.5s5-1 7-3.5" stroke="#9A3412" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/** La banderita del acento. Va junto al retrato, nunca sola. */
export function AccentFlag({ accent, size = 20 }: { accent: Accent; size?: number }) {
  const flags: Record<Accent, React.ReactNode> = {
    american: (
      <>
        <rect width="24" height="16" fill="#B22234" />
        <path d="M0 2h24M0 6h24M0 10h24M0 14h24" stroke="#FFFFFF" strokeWidth="1.6" />
        <rect width="11" height="9" fill="#3C3B6E" />
      </>
    ),
    british: (
      <>
        <rect width="24" height="16" fill="#012169" />
        <path d="M0 0l24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="3" />
        <path d="M0 0l24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.6" />
        <path d="M12 0v16M0 8h24" stroke="#FFFFFF" strokeWidth="5" />
        <path d="M12 0v16M0 8h24" stroke="#C8102E" strokeWidth="3" />
      </>
    ),
    australian: (
      <>
        <rect width="24" height="16" fill="#00247D" />
        <path d="M0 0l12 8M12 0L0 8" stroke="#FFFFFF" strokeWidth="2" />
        <path d="M6 0v8M0 4h12" stroke="#FFFFFF" strokeWidth="3" />
        <path d="M6 0v8M0 4h12" stroke="#C8102E" strokeWidth="1.6" />
        <circle cx="17" cy="10" r="1.6" fill="#FFFFFF" />
        <circle cx="6" cy="12.5" r="1.4" fill="#FFFFFF" />
      </>
    ),
    south_african: (
      <>
        <rect width="24" height="16" fill="#002395" />
        <path d="M0 0h24v6H0z" fill="#DE3831" />
        <path d="M0 10h24v6H0z" fill="#002395" />
        <path d="M0 5h24v6H0z" fill="#FFFFFF" />
        <path d="M0 6.5h24v3H0z" fill="#007A4D" />
        <path d="M0 0l10 8L0 16z" fill="#000000" />
        <path d="M0 2l7.5 6L0 14z" fill="#FFB612" />
      </>
    ),
  };

  return (
    <svg
      width={size}
      height={(size * 2) / 3}
      viewBox="0 0 24 16"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={ACCENT_LABEL[accent]}
      className="shrink-0 rounded-[2px] ring-1 ring-black/10"
    >
      {flags[accent]}
    </svg>
  );
}
