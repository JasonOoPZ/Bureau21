import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function DockingBayScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Massive hangar structure */}
      <rect x="210" y="85" width="220" height="107" fill={p.buildingDark} />
      <rect x="210" y="85" width="220" height="3" fill={p.neon1} opacity={0.35} />
      {/* Hangar arch */}
      <path d="M240 192 L240 120 Q320 80 400 120 L400 192" fill="none" stroke={p.neon1} strokeWidth="2" opacity={0.25} shapeRendering="auto" />
      {/* Interior glow */}
      <rect x="245" y="125" width="150" height="67" fill={p.neon1} opacity={0.02} />
      {/* Docked ship — large */}
      <polygon points="280,155 320,130 360,155" fill={p.building} opacity={0.7} />
      <rect x="295" y="155" width="50" height="12" fill={p.building} opacity={0.6} />
      <rect x="305" y="148" width="30" height="7" fill={p.building} opacity={0.5} />
      <rect x="312" y="142" width="16" height="6" fill={p.building} opacity={0.4} />
      {/* Ship windows */}
      <rect x="310" y="150" width="3" height="3" fill={p.neon1} opacity={0.4} />
      <rect x="318" y="150" width="3" height="3" fill={p.neon1} opacity={0.35} />
      <rect x="326" y="150" width="3" height="3" fill={p.neon1} opacity={0.3} />
      {/* Engine glow */}
      <rect x="300" y="167" width="10" height="6" fill={p.neon1} opacity={0.15} />
      <rect x="330" y="167" width="10" height="6" fill={p.neon1} opacity={0.15} />
      {/* Gantry cranes */}
      <rect x="245" y="90" width="4" height="102" fill={p.building} opacity={0.5} />
      <rect x="391" y="88" width="4" height="104" fill={p.building} opacity={0.5} />
      <rect x="245" y="105" width="150" height="3" fill={p.building} opacity={0.3} />
      {/* Fuel lines */}
      <line x1="250" y1="140" x2="290" y2="155" stroke={p.neon2} strokeWidth="1" opacity={0.2} shapeRendering="auto" />
      <line x1="390" y1="138" x2="350" y2="155" stroke={p.neon2} strokeWidth="1" opacity={0.2} shapeRendering="auto" />
      {/* Cargo containers */}
      <rect x="215" y="162" width="20" height="14" fill={p.building} />
      <rect x="215" y="162" width="20" height="14" fill="none" stroke={p.neon2} strokeWidth="0.5" opacity={0.4} />
      <rect x="215" y="152" width="16" height="10" fill={p.building} />
      <rect x="215" y="152" width="16" height="10" fill="none" stroke={p.neon1} strokeWidth="0.5" opacity={0.3} />
      <rect x="405" y="160" width="18" height="16" fill={p.building} />
      <rect x="405" y="160" width="18" height="16" fill="none" stroke={p.neon2} strokeWidth="0.5" opacity={0.4} />
      {/* Workers */}
      {[255,268,370,385].map((wx, i) => (
        <g key={`wk${i}`}>
          <rect x={wx} y={174} width="4" height="4" fill="#060a14" opacity={0.5} />
          <rect x={wx - 1} y={178} width="6" height="8" fill="#060a14" opacity={0.4} />
        </g>
      ))}
      <NeonSign x={260} y={88} w={56} h={10} text="BAY 7" color={p.neon1} />
      <NeonSign x={340} y={88} w={52} h={10} text="DOCK" color={p.neon2} />
      {/* Landing lights */}
      {[260,280,300,320,340,360,380].map((lx, i) => (
        <rect key={`ll${i}`} x={lx} y={188} width="3" height="3" fill={p.neon1} opacity={0.2 + (i % 2) * 0.15} />
      ))}
    </g>
  );
}
