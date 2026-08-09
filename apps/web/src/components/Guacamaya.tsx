/**
 * La guacamaya bandera (Ara macao) de la Amazonía colombiana.
 *
 * Va en SVG y no como imagen: escala sin pixelarse, pesa nada, no depende de
 * ningún servidor de assets y se puede recolorear. Los colores son los del ave
 * real —rojo escarlata, amarillo y azul— que además son los de la bandera de
 * Colombia, que es exactamente la señal que la marca quiere dar.
 */
export function Guacamaya({
  size = 48,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Robin, la guacamaya"
      className={className}
    >
      {/* Cola larga: es lo que distingue a una guacamaya de un loro. */}
      <path
        d="M26 40c-2 6-6 12-12 18 8-2 14-7 18-13z"
        fill="#1D4ED8"
      />
      <path
        d="M28 41c-1 5-4 10-8 15 6-2 10-6 13-11z"
        fill="#2563EB"
      />

      {/* Ala, con las tres franjas del ave: azul, amarillo y rojo. */}
      <path
        d="M22 24c-6 3-9 9-8 16 4 4 10 4 15 1z"
        fill="#1D4ED8"
      />
      <path
        d="M24 26c-4 3-6 8-5 13 3 2 7 2 10 0z"
        fill="#FACC15"
      />

      {/* Cuerpo. */}
      <path
        d="M32 12c9 0 16 7 16 16 0 8-5 14-12 16-6 2-12-1-15-6-3-6-2-13 3-18 2-5 5-8 8-8z"
        fill="#DC2626"
      />

      {/* Cabeza. */}
      <circle cx="38" cy="21" r="11" fill="#EF4444" />

      {/* Cara blanca desnuda, la marca de la especie. */}
      <ellipse cx="43" cy="20" rx="6" ry="6.5" fill="#FEF2F2" />

      {/* Pico curvo: arriba negro, abajo claro. */}
      <path
        d="M48 17c5 0 8 3 8 7 0 5-4 8-8 8-1-3-1-5 0-7 2-1 3-3 2-5-1-2-2-3-2-3z"
        fill="#1F2937"
      />
      <path d="M48 25c3 1 5 3 5 5-3 1-5 0-6-2z" fill="#F3F4F6" />

      {/* Ojo. */}
      <circle cx="43" cy="19" r="2.4" fill="#111827" />
      <circle cx="43.8" cy="18.2" r="0.9" fill="#FFFFFF" />

      {/* Patas agarradas a la rama. */}
      <path
        d="M30 44v5M36 44v5"
        stroke="#78716C"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <rect x="22" y="48" width="22" height="3.5" rx="1.75" fill="#57534E" />
    </svg>
  );
}
