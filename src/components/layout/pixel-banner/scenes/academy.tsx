import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function AcademyScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Grand academy building */}
      <rect x="230" y="85" width="180" height="107" fill={p.buildingDark} />
      <rect x="230" y="85" width="180" height="2" fill={p.neon1} opacity={0.4} />
      {/* Central dome */}
      <path d="M280 85 L320 55 L360 85" fill={p.building} stroke={p.neon1} strokeWidth="1" opacity={0.6} />
      <circle cx="320" cy="68" r="8" fill={p.neon1} opacity={0.12} shapeRendering="auto" />
      <circle cx="320" cy="68" r="8" fill="none" stroke={p.neon1} strokeWidth="1" shapeRendering="auto" />
      <rect x="318" y="48" width="4" height="7" fill={p.neon1} opacity={0.5} />
      {/* Columns */}
      {[245,265,285,345,365,385].map((cx, i) => (
        <rect key={`col${i}`} x={cx} y={85} width="6" height="107" fill={p.building} opacity={0.35} />
      ))}
      {/* Knowledge screens — three large panels */}
      <rect x="248" y="100" width="42" height="28" fill={p.neon1} opacity={0.04} />
      <rect x="248" y="100" width="42" height="28" fill="none" stroke={p.neon1} strokeWidth="1" />
      {[104,110,116,122].map((ly, i) => (
        <rect key={`t1${i}`} x={252} y={ly} width={35 - i * 4} height="2" fill={p.neon1} opacity={0.35 - i * 0.06} />
      ))}
      <rect x="300" y="100" width="42" height="28" fill={p.neon2} opacity={0.04} />
      <rect x="300" y="100" width="42" height="28" fill="none" stroke={p.neon2} strokeWidth="1" />
      {[104,110,116,122].map((ly, i) => (
        <rect key={`t2${i}`} x={304} y={ly} width={35 - i * 3} height="2" fill={p.neon2} opacity={0.3 - i * 0.05} />
      ))}
      <rect x="350" y="100" width="42" height="28" fill={p.neon1} opacity={0.04} />
      <rect x="350" y="100" width="42" height="28" fill="none" stroke={p.neon1} strokeWidth="1" />
      {/* Holographic globe */}
      <circle cx="320" cy="155" r="16" fill="none" stroke={p.neon1} strokeWidth="1" opacity={0.25} shapeRendering="auto" />
      <ellipse cx="320" cy="155" rx="16" ry="6" fill="none" stroke={p.neon2} strokeWidth="0.5" opacity={0.2} shapeRendering="auto" />
      <ellipse cx="320" cy="155" rx="6" ry="16" fill="none" stroke={p.neon2} strokeWidth="0.5" opacity={0.2} shapeRendering="auto" />
      <rect x="319" y="154" width="2" height="2" fill={p.neon1} opacity={0.5} />
      {/* Student silhouettes */}
      {[260,280,350,370].map((sx, i) => (
        <g key={`st${i}`}>
          <rect x={sx} y={162} width="5" height="5" fill="#040c18" opacity={0.5} />
          <rect x={sx - 1} y={167} width="7" height="10" fill="#040c18" opacity={0.4} />
        </g>
      ))}
      {/* Floating symbols */}
      <text x="258" y="96" fill={p.neon1} fontSize="6" fontFamily="monospace" opacity={0.25} shapeRendering="auto">∑</text>
      <text x="380" y="94" fill={p.neon2} fontSize="6" fontFamily="monospace" opacity={0.2} shapeRendering="auto">Ω</text>
      <NeonSign x={275} y={78} w={90} h={10} text="ACADEMY" color={p.neon1} />
    </g>
  );
}
