import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function RefineryScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Industrial refinery complex */}
      <rect x="220" y="90" width="200" height="102" fill={p.buildingDark} />
      {/* Distillation towers */}
      <rect x="235" y="55" width="18" height="35" fill={p.building} />
      <rect x="240" y="48" width="8" height="7" fill={p.building} />
      <rect x="242" y="42" width="4" height="6" fill={p.neon1} opacity={0.4} />
      <rect x="265" y="62" width="14" height="28" fill={p.building} />
      <rect x="269" y="56" width="6" height="6" fill={p.building} />
      <rect x="400" y="52" width="16" height="38" fill={p.building} />
      <rect x="404" y="45" width="8" height="7" fill={p.building} />
      <rect x="406" y="40" width="4" height="5" fill={p.neon1} opacity={0.35} />
      {/* Complex pipe network */}
      <rect x="252" y="75" width="158" height="3" fill={p.building} opacity={0.6} />
      <rect x="235" y="95" width="180" height="3" fill={p.building} opacity={0.5} />
      <rect x="240" y="112" width="170" height="3" fill={p.building} opacity={0.45} />
      {/* Vertical pipe connections */}
      {[255,290,320,355,390].map((px, i) => (
        <rect key={`vp${i}`} x={px} y={75 + (i % 2) * 8} width="3" height={20 + i * 3} fill={p.building} opacity={0.4} />
      ))}
      {/* Pipe joints — glowing */}
      {[258,293,358,393].map((jx, i) => (
        <g key={`pj${i}`}>
          <rect x={jx} y={93 + (i % 2) * 18} width="6" height="6" fill={p.building} />
          <rect x={jx} y={93 + (i % 2) * 18} width="6" height="6" fill="none" stroke={i % 2 === 0 ? p.neon1 : p.neon2} strokeWidth="0.5" opacity={0.4} />
        </g>
      ))}
      {/* Furnace with flame */}
      <rect x="300" y="130" width="40" height="30" fill={p.building} />
      <rect x="300" y="130" width="40" height="30" fill="none" stroke={p.neon1} strokeWidth="1" opacity={0.5} />
      <rect x="308" y="138" width="24" height="16" fill={p.neon1} opacity={0.12} />
      <rect x="314" y="140" width="12" height="10" fill={p.neon1} opacity={0.2} />
      <rect x="318" y="136" width="4" height="6" fill={p.neon2} opacity={0.3} />
      {/* Flame flickers */}
      <rect x="316" y="132" width="3" height="4" fill={p.neon1} opacity={0.15} />
      <rect x="322" y="130" width="2" height="4" fill={p.neon2} opacity={0.1} />
      {/* Storage tanks */}
      <rect x="230" y="135" width="25" height="30" fill={p.building} opacity={0.5} />
      <ellipse cx="242" cy="135" rx="12" ry="4" fill={p.building} opacity={0.6} shapeRendering="auto" />
      <rect x="385" y="130" width="25" height="35" fill={p.building} opacity={0.5} />
      <ellipse cx="397" cy="130" rx="12" ry="4" fill={p.building} opacity={0.6} shapeRendering="auto" />
      {/* Steam vents */}
      {[248,345,395].map((vx, i) => (
        <rect key={`sv${i}`} x={vx} y={80 - i * 5} width="3" height={8 + i * 2} fill="#fff" opacity={0.03 + i * 0.005} />
      ))}
      <NeonSign x={270} y={88} w={100} h={10} text="REFINERY" color={p.neon1} />
    </g>
  );
}
