import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function HouseScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Personal quarters */}
      <rect x="250" y="100" width="140" height="92" fill={p.buildingDark} />
      <rect x="250" y="100" width="140" height="2" fill={p.neon1} opacity={0.25} />
      {/* Command desk */}
      <rect x="265" y="155" width="110" height="8" fill={p.building} />
      <rect x="265" y="153" width="110" height="2" fill={p.neon1} opacity={0.2} />
      {/* Holographic portrait */}
      <rect x="295" y="108" width="36" height="32" fill={p.neon1} opacity={0.04} />
      <rect x="295" y="108" width="36" height="32" fill="none" stroke={p.neon1} strokeWidth="1" />
      <rect x="305" y="114" width="16" height="16" fill={p.neon1} opacity={0.08} />
      <rect x="309" y="116" width="8" height="8" fill={p.neon1} opacity={0.15} />
      <rect x="307" y="126" width="12" height="8" fill={p.neon1} opacity={0.1} />
      {/* Medals / achievements */}
      {[258,270,282].map((mx, i) => (
        <g key={`md${i}`}>
          <rect x={mx} y={112} width="8" height="8" fill={i % 2 === 0 ? p.neon2 : p.neon1} opacity={0.1} />
          <rect x={mx} y={112} width="8" height="8" fill="none" stroke={i % 2 === 0 ? p.neon2 : p.neon1} strokeWidth="0.5" />
        </g>
      ))}
      {/* Personal screens */}
      <rect x="270" y="157" width="20" height="12" fill={p.neon1} opacity={0.04} />
      <rect x="270" y="157" width="20" height="12" fill="none" stroke={p.neon1} strokeWidth="0.5" />
      <rect x="274" y="161" width="12" height="2" fill={p.neon1} opacity={0.25} />
      <rect x="350" y="157" width="20" height="12" fill={p.neon2} opacity={0.04} />
      <rect x="350" y="157" width="20" height="12" fill="none" stroke={p.neon2} strokeWidth="0.5" />
      <rect x="354" y="161" width="12" height="2" fill={p.neon2} opacity={0.2} />
      {/* Bookshelf */}
      <rect x="342" y="108" width="40" height="3" fill={p.building} />
      <rect x="342" y="120" width="40" height="3" fill={p.building} />
      <rect x="342" y="132" width="40" height="3" fill={p.building} />
      {[344,352,360,368,374].map((bx, i) => (
        <rect key={`bk${i}`} x={bx} y={108 - 4 - (i % 2) * 2} width="4" height={4 + (i % 2) * 2} fill={i % 2 === 0 ? p.neon1 : p.neon2} opacity={0.1} />
      ))}
      {[344,354,364,374].map((bx, i) => (
        <rect key={`bk2${i}`} x={bx} y={120 - 3 - (i % 2) * 2} width="5" height={3 + (i % 2) * 2} fill={i % 2 === 0 ? p.neon2 : p.neon1} opacity={0.08} />
      ))}
      {/* Weapon rack */}
      <rect x="255" y="130" width="4" height="20" fill={p.building} />
      <rect x="252" y="134" width="10" height="2" fill={p.neon1} opacity={0.15} />
      <rect x="252" y="142" width="10" height="2" fill={p.neon2} opacity={0.12} />
      {/* Chair */}
      <rect x="305" y="168" width="16" height="6" fill={p.building} opacity={0.5} />
      <rect x="320" y="162" width="4" height="12" fill={p.building} opacity={0.4} />
      <NeonSign x={278} y={98} w={84} h={10} text="QUARTERS" color={p.neon1} />
    </g>
  );
}
