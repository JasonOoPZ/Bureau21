import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function HydroponicsScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Bio-dome greenhouse */}
      <rect x="220" y="100" width="200" height="92" fill={p.buildingDark} />
      <path d="M220 100 Q320 55 420 100" fill={p.building} opacity={0.3} stroke={p.neon1} strokeWidth="1.5" shapeRendering="auto" />
      {/* Internal structure beams */}
      <line x1="270" y1="100" x2="270" y2="85" stroke={p.neon1} strokeWidth="0.5" opacity={0.15} shapeRendering="auto" />
      <line x1="320" y1="100" x2="320" y2="65" stroke={p.neon1} strokeWidth="0.5" opacity={0.15} shapeRendering="auto" />
      <line x1="370" y1="100" x2="370" y2="85" stroke={p.neon1} strokeWidth="0.5" opacity={0.15} shapeRendering="auto" />
      {/* Grow racks — tiered */}
      {[235,275,315,355,395].map((gx, i) => (
        <g key={`gr${i}`}>
          <rect x={gx} y={110} width={28} height={60} fill={p.building} opacity={0.4} />
          <rect x={gx + 2} y={108} width={24} height="3" fill={p.neon1} opacity={0.4} />
          <rect x={gx + 4} y={120} width={6} height={14 + i * 3} fill={p.neon1} opacity={0.15 + i * 0.02} />
          <rect x={gx + 14} y={118} width={6} height={16 + i * 2} fill={p.neon1} opacity={0.12 + i * 0.02} />
          <rect x={gx + 8} y={124} width={4} height={10 + i * 2} fill={p.neon2} opacity={0.1 + i * 0.01} />
          <rect x={gx + 18} y={122} width={5} height={12 + i * 2} fill={p.neon1} opacity={0.13 + i * 0.02} />
          <rect x={gx + 2} y={148} width={24} height="2" fill={p.neon2} opacity={0.15} />
          <rect x={gx} y={165} width={28} height="5" fill={p.building} opacity={0.5} />
        </g>
      ))}
      {/* Water droplets / mist */}
      {[248,282,328,368,408].map((dx, i) => (
        <rect key={`dr${i}`} x={dx} y={155 + i * 3} width="1" height="3" fill={p.neon1} opacity={0.12 + i * 0.02} />
      ))}
      {/* Monitoring screen */}
      <rect x="222" y="172" width="30" height="16" fill={p.neon1} opacity={0.04} />
      <rect x="222" y="172" width="30" height="16" fill="none" stroke={p.neon1} strokeWidth="0.5" />
      <rect x="226" y="176" width="22" height="2" fill={p.neon1} opacity={0.3} />
      <rect x="226" y="181" width="16" height="2" fill={p.neon2} opacity={0.2} />
      {/* Bio-hazard / DNA symbol */}
      <circle cx="320" cy="75" r="6" fill="none" stroke={p.neon1} strokeWidth="0.5" opacity={0.2} shapeRendering="auto" />
      <NeonSign x={270} y={90} w={100} h={10} text="HYDRO BAY" color={p.neon1} />
    </g>
  );
}
