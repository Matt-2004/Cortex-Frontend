/**
 * Draws the document illustration used in the knowledge base summary.
 */
import { useId } from "react";

/** Layered pages for the knowledge base summary. */
export function DocumentStack() {
  const id = useId();
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 420 212"
      className="document-stack"
      fill="none"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <defs>
        <pattern
          id={id}
          x="0"
          y="0"
          width="18"
          height="18"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="1" cy="1" r=".85" fill="#94babb" opacity=".34" />
        </pattern>
      </defs>
      <rect width="420" height="212" fill={`url(#${id})`} />
      <g stroke="#4f878b" strokeWidth="1.2">
        <path d="M-4 117H55L110 85H194 M282 117L330 145H430 M221 87L307 37H425 M34 213L152 145" />
        <path
          d="M77 0L394 184M130 209L414 44M220 0V212"
          strokeDasharray="3 6"
          opacity=".6"
        />
      </g>
      <g stroke="#7bf0d7" fill="#162437">
        {[
          [55, 117],
          [330, 145],
          [307, 37],
          [105, 172],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="3.4" />
        ))}
      </g>
      <g transform="translate(218 117)">
        {[22, 0, -22, -44].map((y, i) => (
          <g key={y} transform={`translate(0 ${y})`}>
            <g className="stack-page" style={{ animationDelay: `${i * 75}ms` }}>
              <path
                d="M-102 0L0 -57 102 0V6L0 64 -102 6Z"
                fill="#103939"
                stroke="#58b6aa"
              />
              <path
                d="M-102 0L0 -58 102 0 0 58Z"
                stroke={i === 3 ? "#bdfff2" : "#5fd6be"}
                fill={["#19514f", "#187467", "#1aa38b", "#a1efdc"][i]}
              />
              {i === 3 && (
                <g
                  transform="matrix(.82 .46 -.82 .46 0 0)"
                  stroke="#116253"
                  strokeWidth="2.4"
                >
                  <path d="M-43 -39H-14V-10H-43Z" fill="#178571" />
                  <path d="M-3 -36H42M-3 -24H27M-3 -12H38M-43 4H42M-43 16H42M-43 28H18" />
                  <path
                    d="M-37 -25L-31 -19 -20 -31"
                    stroke="white"
                    strokeWidth="3"
                  />
                </g>
              )}
            </g>
          </g>
        ))}
      </g>
    </svg>
  );
}
