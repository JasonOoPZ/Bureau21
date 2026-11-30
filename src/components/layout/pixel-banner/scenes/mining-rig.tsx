import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function MiningRigScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Massive drill rig */}
      <rect x="255" y="80" width="130" height="112" fill={p.buildingDark} />
      {/* Drill tower */}
      <rect x="305" y="40" width="30" height="40" fill={p.building} />
      <rect x="315" y="20" width="10" height="20" fill={p.building} />
      <rect x="318" y="12" width="4" height="8" fill={p.neon1} opacity={0.6} />
      {/* Drill bit */}
      <polygon points="316,16 320,4 324,16" fill={p.neon1} opacity={0.3} />
      {/* Support beams — cross-braced */}
      <line x1="260" y1="80" x2="305" y2="50" stroke={p.building} strokeWidth="2" shapeRendering="auto" />
      <line x1="380" y1="80" x2="335" y2="50" stroke={p.building} strokeWidth="2" shapeRendering="auto" />
      <line x1="280" y1="80" x2="320" y2="55" stroke={p.building} strokeWidth="1" opacity={0.5} shapeRendering="auto" />
      <line x1="360" y1="80" x2="320" y2="55" stroke={p.building} strokeWidth="1" opacity={0.5} shapeRendering="auto" />
      {/* Conveyor belts */}
      <rect x="255" y="165" width="130" height="6" fill={p.building} />
      {[260,278,296,314,332,350,368].map((cx, i) => (
        <rect key={`mc${i}`} x={cx} y={165} width="10" height="6" fill={i % 2 === 0 ? p.neon1 : p.neon2} opacity={0.1} />
      ))}
      {/* Ore chunks on conveyor */}
      <rect x="270" y="158" width="8" height="7" fill={p.neon2} opacity={0.25} />
      <rect x="305" y="156" width="10" height="9" fill={p.neon1} opacity={0.2} />
      <rect x="345" y="158" width="7" height="7" fill={p.neon2} opacity={0.22} />
      {/* Processing machines */}
      <rect x="260" y="115" width="30" height="30" fill={p.building} />
      <rect x="260" y="115" width="30" height="30" fill="none" stroke={p.neon1} strokeWidth="0.5" opacity={0.4} />
      <circle cx="275" cy="130" r="8" fill="none" stroke={p.neon1} strokeWidth="1" opacity={0.2} shapeRendering="auto" />
      <rect x="350" y="112" width="30" height="33" fill={p.building} />
      <rect x="350" y="112" width="30" height="33" fill="none" stroke={p.neon2} strokeWidth="0.5" opacity={0.4} />
      <circle cx="365" cy="128" r="8" fill="none" stroke={p.neon2} strokeWidth="1" opacity={0.2} shapeRendering="auto" />
      {/* Workers */}
      {[265,340,390].map((wx, i) => (
        <g key={`mw${i}`}>
          <rect x={wx} y={150} width="5" height="5" fill="#0a0804" opacity={0.5} />
          <rect x={wx - 1} y={155} width="7" height="10" fill="#0a0804" opacity={0.4} />
        </g>
      ))}
      {/* Depth indicator */}
      <rect x="250" y="88" width="4" height="80" fill={p.neon1} opacity={0.08} />
      {[92,108,124,140,156].map((dy, i) => (
        <rect key={`di${i}`} x={248} y={dy} width="8" height="1" fill={p.neon1} opacity={0.15} />
      ))}
      <NeonSign x={275} y={80} w={90} h={10} text="MINE" color={p.neon1} />
    </g>
  );
}
