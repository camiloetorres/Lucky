/**
 * Lucky, el husky siberiano blanco que guía la expedición.
 *
 * Va en SVG y no como imagen: escala sin pixelarse, pesa nada, no depende de
 * ningún servidor de assets y se puede recolorear. Dibujado desde cero — la
 * foto que había en el repo tenía marca de agua de un tercero y no es nuestra.
 *
 * Un husky blanco sobre nieve blanca no se ve, y sin las señas de la raza
 * cualquier perro redondo parece un cachorro genérico. Así que el dibujo se
 * apoya en las tres cosas que sí dicen "husky" a tamaño pequeño: orejas
 * triangulares grandes y erguidas, melena marcada en el cuello, y la cola en
 * penacho curvada sobre el lomo. El contorno frío es lo que lo despega del
 * fondo nevado.
 */
export function Lucky({
  size = 48,
  className,
  /** La cara sola, para avatares pequeños donde el cuerpo no se distingue. */
  headOnly = false,
}: {
  size?: number;
  className?: string;
  headOnly?: boolean;
}) {
  const OUTLINE = '#A8C4D8';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Lucky, el husky"
      className={className}
    >
      {!headOnly && (
        <>
          {/* Cola en penacho, curvada sobre el lomo. Gruesa a propósito: fina
              parecía un alambre y es una de las señas de la raza. */}
          <path
            d="M43 52c8 1 15-4 16-12 .7-5.6-2-10.4-6-11-3.4-.5-5.6 2.4-5 5.6.5 2.8 2.6 3.4 2.2 6.4-.5 3.6-3.6 5.4-7.2 5z"
            fill="#FFFFFF"
            stroke={OUTLINE}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M52 47c2.6-2.4 3.8-6 3-9.6" stroke={OUTLINE} strokeWidth="1.1" strokeLinecap="round" />

          {/* Cuerpo sentado, más estrecho arriba que abajo. */}
          <path
            d="M32 33c8 0 13 7 13 15 0 4-1 7-2 8H21c-1-1-2-4-2-8 0-8 5-15 13-15z"
            fill="#FFFFFF"
            stroke={OUTLINE}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />

          {/* Patas delanteras. */}
          <path d="M23 50c2.2 0 4 1.8 4 4v2h-8v-2c0-2.2 1.8-4 4-4z" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M41 50c2.2 0 4 1.8 4 4v2h-8v-2c0-2.2 1.8-4 4-4z" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="1.3" strokeLinejoin="round" />

          {/* Melena: el borde de pelo largo que separa cabeza de cuerpo. */}
          <path
            d="M16 33c4 4 10 6 16 6s12-2 16-6c-1 5-3 8-6 10-3 1.6-6 2.4-10 2.4s-7-.8-10-2.4c-3-2-5-5-6-10z"
            fill="#EDF5FB"
          />
        </>
      )}

      {/* Orejas: triangulares, grandes y bien separadas. Son la seña que más
          lejos se lee, así que van por delante de la cabeza. */}
      <path d="M15 21L18 4l12 9z" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M49 21L46 4 34 13z" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M19 17l1.6-8.5L27 13z" fill="#F2B8C6" />
      <path d="M45 17l-1.6-8.5L37 13z" fill="#F2B8C6" />

      {/* Cabeza: ancha arriba, afilada hacia el hocico. */}
      <path
        d="M32 9c10 0 16 6 16 14 0 6-3 10-7 13-2.6 2-5.6 3-9 3s-6.4-1-9-3c-4-3-7-7-7-13 0-8 6-14 16-14z"
        fill="#FFFFFF"
        stroke={OUTLINE}
        strokeWidth="1.4"
      />

      {/* Antifaz: en un husky blanco se insinúa con una sombra fría, no con
          gris, que lo ensuciaría. */}
      <path d="M32 13c6.5 0 11 4 12 10-3.5-2.5-7.5-3.8-12-3.8s-8.5 1.3-12 3.8c1-6 5.5-10 12-10z" fill="#E4F0F9" />

      {/* Ojos azul hielo, almendrados e inclinados. */}
      <path d="M21.5 24c.6-2.4 2.6-3.8 4.8-3.8s3.6 1.4 3.7 3.6c-.6 2.4-2.2 3.8-4.4 3.8s-3.6-1.3-4.1-3.6z" fill="#6FB7E8" />
      <path d="M42.5 24c-.6-2.4-2.6-3.8-4.8-3.8s-3.6 1.4-3.7 3.6c.6 2.4 2.2 3.8 4.4 3.8s3.6-1.3 4.1-3.6z" fill="#6FB7E8" />
      <ellipse cx="25.9" cy="24.1" rx="1.9" ry="2.3" fill="#1E2F45" />
      <ellipse cx="38.1" cy="24.1" rx="1.9" ry="2.3" fill="#1E2F45" />
      <circle cx="27" cy="22.6" r="1" fill="#FFFFFF" />
      <circle cx="39.2" cy="22.6" r="1" fill="#FFFFFF" />

      {/* Hocico: alargado, no redondo. Un hocico redondo lo vuelve gato. */}
      <path d="M32 29c5 0 8.5 2.4 8.5 5.6S36.6 40 32 40s-8.5-2.2-8.5-5.4S27 29 32 29z" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="1" />
      <path d="M32 30.4c1.9 0 3.2 1 3.2 2.2s-1.4 2-3.2 2-3.2-.9-3.2-2 1.3-2.2 3.2-2.2z" fill="#4A6178" />
      <path d="M32 34.6v2.2" stroke="#4A6178" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M32 36.8c-1 1-2.4 1-3.2.2M32 36.8c1 1 2.4 1 3.2.2" stroke="#4A6178" strokeWidth="1.1" strokeLinecap="round" />

      {/* Lengua fuera: el gesto amistoso de la especificación. */}
      <path d="M29.6 38.4c0-.9 1-1.5 2.4-1.5s2.4.6 2.4 1.5v2.5c0 1.3-1.1 2.3-2.4 2.3s-2.4-1-2.4-2.3z" fill="#F08098" />
      <path d="M32 39v3.2" stroke="#D9576F" strokeWidth="0.9" strokeLinecap="round" />
    </svg>
  );
}
