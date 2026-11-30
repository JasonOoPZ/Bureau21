import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function BankScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Fortified bank building */}
      <rect x="245" y="90" width="150" height="102" fill={p.buildingDark} />
      <rect x="245" y="90" width="150" height="3" fill={p.neon1} opacity={0.35} />
      {/* Imposing columns */}
      {[255,285,345,375].map((cx, i) => (
        <g key={`bc${i}`}>
          <rect x={cx} y={93} width="8" height="99" fill={p.building} opacity={0.35} />
          <rect x={cx - 1} y={93} width="10" height="4" fill={p.building} opacity={0.4} />
        </g>
      ))}
      {/* Giant vault door */}
      <circle cx="320" cy="148" r="28" fill={p.building} shapeRendering="auto" />
      <circle cx="320" cy="148" r="28" fill="none" stroke={p.neon1} strokeWidth="2" opacity={0.5} shapeRendering="auto" />
      <circle cx="320" cy="148" r="20" fill="none" stroke={p.neon1} strokeWidth="1" strokeDasharray="5 3" opacity={0.25} shapeRendering="auto" />
      <circle cx="320" cy="148" r="10" fill={p.neon1} opacity={0.1} shapeRendering="auto" />
      <circle cx="320" cy="148" r="10" fill="none" stroke={p.neon1} strokeWidth="1.5" shapeRendering="auto" />
      <circle cx="320" cy="148" r="4" fill={p.neon1} opacity={0.2} shapeRendering="auto" />
      {/* Handle spokes */}
      <rect x="335" y="143" width="18" height="3" fill={p.neon2} opacity={0.35} />
      <rect x="319" y="125" width="3" height="18" fill={p.neon2} opacity={0.25} />
      {/* Gold / credit stacks through windows */}
      <rect x="252" y="115" width="22" height="18" fill={p.neon2} opacity={0.06} />
      <rect x="252" y="115" width="22" height="18" fill="none" stroke={p.neon2} strokeWidth="0.5" />
      <rect x="256" y="122" width="14" height="4" fill={p.neon2} opacity={0.2} />
      <rect x="258" y="118" width="10" height="4" fill={p.neon2} opacity={0.15} />
      <rect x="366" y="115" width="22" height="18" fill={p.neon2} opacity={0.06} />
      <rect x="366" y="115" width="22" height="18" fill="none" stroke={p.neon2} strokeWidth="0.5" />
      <rect x="370" y="120" width="14" height="4" fill={p.neon2} opacity={0.18} />
      <rect x="372" y="126" width="10" height="4" fill={p.neon2} opacity={0.12} />
      {/* Security cameras */}
      <rect x="248" y="95" width="6" height="4" fill={p.building} />
      <rect x="250" y="99" width="2" height="4" fill={p.neon1} opacity={0.3} />
      <rect x="386" y="95" width="6" height="4" fill={p.building} />
      <rect x="388" y="99" width="2" height="4" fill={p.neon1} opacity={0.3} />
      {/* Laser grid */}
      <line x1="250" y1="135" x2="390" y2="135" stroke={p.neon1} strokeWidth="0.5" opacity={0.06} shapeRendering="auto" />
      <line x1="250" y1="160" x2="390" y2="160" stroke={p.neon1} strokeWidth="0.5" opacity={0.06} shapeRendering="auto" />
      <NeonSign x={268} y={92} w={104} h={12} text="BANK" color={p.neon1} glow={0.14} />
      {/* Armored guards */}
      {[248,385].map((gx, i) => (
        <g key={`bg${i}`}>
          <rect x={gx} y={168} width="6" height="6" fill="#060c10" opacity={0.5} />
          <rect x={gx - 1} y={174} width="8" height="12" fill="#060c10" opacity={0.4} />
        </g>
      ))}
    </g>
  );
}
