import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function ExplorationBayScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Star chart command room */}
      <rect x="220" y="90" width="200" height="102" fill={p.buildingDark} />
      <rect x="220" y="90" width="200" height="2" fill={p.neon1} opacity={0.3} />
      {/* Massive holographic star map */}
      <rect x="245" y="100" width="150" height="70" fill={p.neon1} opacity={0.03} />
      <rect x="245" y="100" width="150" height="70" fill="none" stroke={p.neon1} strokeWidth="1" />
      {/* Star clusters */}
      {[260,280,300,320,340,360,380].map((sx, i) => (
        <g key={`sc${i}`}>
          <rect x={sx} y={108 + (i * 11) % 50} width="3" height="3" fill={i % 2 === 0 ? p.neon1 : p.neon2} opacity={0.3 + (i % 3) * 0.1} />
          <rect x={sx + 8} y={115 + (i * 13) % 45} width="2" height="2" fill={i % 2 === 0 ? p.neon2 : p.neon1} opacity={0.2 + (i % 3) * 0.08} />
        </g>
      ))}
      {/* Route lines connecting stars */}
      <line x1="263" y1="120" x2="283" y2="130" stroke={p.neon1} strokeWidth="0.7" opacity={0.3} strokeDasharray="3 2" shapeRendering="auto" />
      <line x1="283" y1="130" x2="323" y2="118" stroke={p.neon1} strokeWidth="0.7" opacity={0.25} strokeDasharray="3 2" shapeRendering="auto" />
      <line x1="323" y1="118" x2="363" y2="132" stroke={p.neon2} strokeWidth="0.7" opacity={0.2} strokeDasharray="3 2" shapeRendering="auto" />
      <line x1="363" y1="132" x2="383" y2="115" stroke={p.neon1} strokeWidth="0.7" opacity={0.18} strokeDasharray="3 2" shapeRendering="auto" />
      {/* Planet markers */}
      <circle cx="265" cy="120" r="4" fill={p.neon1} opacity={0.15} shapeRendering="auto" />
      <circle cx="265" cy="120" r="4" fill="none" stroke={p.neon1} strokeWidth="0.5" shapeRendering="auto" />
      <circle cx="323" cy="118" r="5" fill={p.neon2} opacity={0.12} shapeRendering="auto" />
      <circle cx="323" cy="118" r="5" fill="none" stroke={p.neon2} strokeWidth="0.5" shapeRendering="auto" />
      <circle cx="383" cy="115" r="3" fill={p.neon1} opacity={0.18} shapeRendering="auto" />
      <circle cx="383" cy="115" r="3" fill="none" stroke={p.neon1} strokeWidth="0.5" shapeRendering="auto" />
      {/* Nebula region */}
      <ellipse cx="310" cy="140" rx="25" ry="12" fill={p.neon2} opacity={0.04} shapeRendering="auto" />
      {/* Console desk */}
      <rect x="250" y="175" width="140" height="10" fill={p.building} />
      <rect x="250" y="173" width="140" height="2" fill={p.neon1} opacity={0.2} />
      {/* Console screens */}
      <rect x="260" y="176" width="18" height="6" fill={p.neon1} opacity={0.06} />
      <rect x="260" y="176" width="18" height="6" fill="none" stroke={p.neon1} strokeWidth="0.5" />
      <rect x="290" y="176" width="18" height="6" fill={p.neon2} opacity={0.06} />
      <rect x="290" y="176" width="18" height="6" fill="none" stroke={p.neon2} strokeWidth="0.5" />
      <rect x="330" y="176" width="18" height="6" fill={p.neon1} opacity={0.06} />
      <rect x="330" y="176" width="18" height="6" fill="none" stroke={p.neon1} strokeWidth="0.5" />
      <rect x="360" y="176" width="18" height="6" fill={p.neon2} opacity={0.06} />
      <rect x="360" y="176" width="18" height="6" fill="none" stroke={p.neon2} strokeWidth="0.5" />
      {/* Navigator silhouette */}
      <rect x="315" y="162" width="6" height="6" fill="#040a14" opacity={0.5} />
      <rect x="314" y="168" width="8" height="8" fill="#040a14" opacity={0.4} />
      <NeonSign x={268} y={92} w={104} h={10} text="DEEP SPACE" color={p.neon1} />
      {/* Scanning sweep line */}
      <line x1="250" y1="135" x2="390" y2="135" stroke={p.neon1} strokeWidth="0.5" opacity={0.1} shapeRendering="auto" />
    </g>
  );
}
