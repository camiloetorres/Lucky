/**
 * Las huellas de pata en la nieve que unen un nivel con el siguiente.
 *
 * Es la firma visual de la expedición (especificación §2.1). Van en SVG y no
 * como imagen repetida: así se recolorean según si el tramo está recorrido o
 * todavía por recorrer, sin cargar dos archivos.
 */
export function PawPath({
  done,
  className,
}: {
  /** El tramo ya recorrido se pinta en hielo; el que falta, apagado. */
  done: boolean;
  className?: string;
}) {
  const color = done ? '#6FB7E8' : '#C7D4DE';

  return (
    <svg
      width="44"
      height="46"
      viewBox="0 0 44 46"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
      className={className}
    >
      {/* Dos huellas alternadas, como quien camina. */}
      <Paw x={14} y={12} rotate={-16} color={color} scale={1.5} />
      <Paw x={30} y={31} rotate={14} color={color} scale={1.5} />
    </svg>
  );
}

function Paw({
  x,
  y,
  rotate,
  color,
  scale,
}: {
  x: number;
  y: number;
  rotate: number;
  color: string;
  scale: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`} fill={color}>
      {/* Almohadilla central. */}
      <ellipse cx="0" cy="3" rx="3.4" ry="3" />
      {/* Los cuatro dedos. */}
      <ellipse cx="-3.4" cy="-1.6" rx="1.3" ry="1.7" />
      <ellipse cx="-1.2" cy="-3.2" rx="1.3" ry="1.7" />
      <ellipse cx="1.2" cy="-3.2" rx="1.3" ry="1.7" />
      <ellipse cx="3.4" cy="-1.6" rx="1.3" ry="1.7" />
    </g>
  );
}
