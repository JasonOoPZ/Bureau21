import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function UniversityScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Grand university campus */}
      <rect x="220" y="95" width="200" height="97" fill={p.buildingDark} />
      {/* Central dome */}
      <path d="M280 95 L320 62 L360 95" fill={p.building} stroke={p.neon1} strokeWidth="1" opacity={0.5} />
      <circle cx="320" cy="76" r="8" fill={p.neon1} opacity={0.1} shapeRendering="auto" />
      <circle cx="320" cy="76" r="8" fill="none" stroke={p.neon1} strokeWidth="1" shapeRendering="auto" />
      <rect x="318" y="55" width="4" height="7" fill={p.neon1} opacity={0.4} />
      {/* Wings */}
      <rect x="192" y="115" width="28" height="77" fill={p.buildingDark} />
      <rect x="420" y="115" width="28" height="77" fill={p.buildingDark} />
      {/* Columns — classical */}
      {[240,260,280,360,380,400].map((cx, i) => (
        <g key={`uc${i}`}>
          <rect x={cx} y={95} width="6" height="97" fill={p.building} opacity={0.3} />
          <rect x={cx - 1} y={95} width="8" height="3" fill={p.building} opacity={0.4} />
          <rect x={cx - 1} y={189} width="8" height="3" fill={p.building} opacity={0.4} />
        </g>
      ))}
      {/* Knowledge displays */}
      <rect x="290" y="105" width="60" height="35" fill={p.neon1} opacity={0.04} />
      <rect x="290" y="105" width="60" height="35" fill="none" stroke={p.neon1} strokeWidth="1" />
      {[110,118,126,134].map((ly, i) => (
        <rect key={`kd${i}`} x={294} y={ly} width={50 - i * 6} height="2" fill={i % 2 === 0 ? p.neon1 : p.neon2} opacity={0.3 - i * 0.04} />
      ))}
      {/* Library shelves */}
      {[0,1,2].map((row) => (
        <g key={`ls${row}`}>
          <rect x={230} y={148 + row * 12} width="80" height="2" fill={p.building} />
          {[232,242,252,262,272,282,292].map((bx, i) => (
            <rect key={`bk${row}-${i}`} x={bx} y={148 + row * 12 - 6 - (i % 3) * 2} width="4" height={6 + (i % 3) * 2} fill={i % 3 === 0 ? p.neon1 : i % 3 === 1 ? p.neon2 : p.neon1} opacity={0.1 + (i % 4) * 0.03} />
          ))}
        </g>
      ))}
      {/* Students */}
      {[250,270,365,385].map((sx, i) => (
        <g key={`su${i}`}>
          <rect x={sx} y={175} width="5" height="5" fill="#040810" opacity={0.4} />
          <rect x={sx - 1} y={180} width="7" height="8" fill="#040810" opacity={0.35} />
        </g>
      ))}
      <NeonSign x={275} y={85} w={90} h={10} text="UNIVERSITY" color={p.neon1} />
      {/* Floating holographic symbol */}
      <text x="320" y="152" fill={p.neon1} fontSize="8" fontFamily="monospace" opacity={0.15} shapeRendering="auto">Ω</text>
    </g>
  );
}
