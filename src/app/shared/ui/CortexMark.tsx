/** Draws the Cortex logo at each display size used across the site. */
const dimensions = {
  12: { radius: 4.75, stroke: 1.25, halfX: 2.25, cross: 1 },
  24: { radius: 9.75, stroke: 2.5, halfX: 4.5, cross: 2 },
  26: { radius: 10.5, stroke: 3, halfX: 4.75, cross: 2 },
};

export function CortexMark({ size }: { size: keyof typeof dimensions }) {
  const { radius, stroke, halfX, cross } = dimensions[size];
  const end = radius * Math.SQRT1_2;

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="shrink-0"
      fill="none"
      stroke="var(--cortex-mark, #12172A)"
      strokeLinecap="round"
    >
      <g transform={`translate(${size / 2} ${size / 2})`}>
        <path
          d={`M${end} ${-end} A${radius} ${radius} 0 1 0 ${end} ${end}`}
          strokeWidth={stroke}
        />
        <path
          d={`M${-halfX} ${-halfX} L${halfX} ${halfX} M${-halfX} ${halfX} L${halfX} ${-halfX}`}
          strokeWidth={cross}
        />
        <circle r={size * 0.045} fill="#00AB8F" stroke="none" />
      </g>
    </svg>
  );
}
