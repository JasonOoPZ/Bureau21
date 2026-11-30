import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function HeroesScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Hero deployment barracks */}
      <rect x="225" y="90" width="190" height="102" fill={p.buildingDark} />
      <rect x="225" y="90" width="190" height="2" fill={p.neon1} opacity={0.35} />
      {/* Cryo/deployment pods — detailed */}
      {[0,1,2,3,4].map((i) => {
        const px = 240 + i * 34;
        const c = i % 2 === 0 ? p.neon1 : p.neon2;
        const active = i < 3;
        return (
          <g key={`hp${i}`}>
            <rect x={px} y={100} width={26} height={52} fill={p.building} />
            <rect x={px} y={100} width={26} height={52} fill="none" stroke={c} strokeWidth={active ? 1 : 0.5} opacity={active ? 0.5 : 0.25} />
            <rect x={px + 3} y={108} width={20} height={32} fill={c} opacity={active ? 0.06 : 0.02} />
            {active && (
              <>
                <rect x={px + 8} y={114} width={8} height={8} fill={c} opacity={0.1} />
                <rect x={px + 6} y={122} width={12} height={14} fill={c} opacity={0.08} />
              </>
            )}
            <rect x={px + 10} y={102} width={6} height="3" fill={c} opacity={active ? 0.6 : 0.15} />
            <rect x={px} y={150} width={26} height="4" fill={p.building} opacity={0.5} />
          </g>
        );
      })}
      {/* Hero stats display */}
      <rect x="232" y="160" width="60" height="22" fill={p.neon1} opacity={0.04} />
      <rect x="232" y="160" width="60" height="22" fill="none" stroke={p.neon1} strokeWidth="0.5" />
      <rect x="236" y="164" width="40" height="2" fill={p.neon1} opacity={0.3} />
      <rect x="236" y="170" width="30" height="2" fill={p.neon2} opacity={0.2} />
      <rect x="236" y="176" width="45" height="2" fill={p.neon1} opacity={0.25} />
      {/* Equipment rack */}
      <rect x="350" y="158" width="50" height="26" fill={p.building} opacity={0.4} />
      <rect x="354" y="162" width="8" height="16" fill={p.neon1} opacity={0.12} />
      <rect x="366" y="162" width="6" height="16" fill={p.neon2} opacity={0.1} />
      <rect x="376" y="162" width="10" height="16" fill={p.neon1} opacity={0.08} />
      <rect x="390" y="162" width="6" height="16" fill={p.neon2} opacity={0.1} />
      <NeonSign x={270} y={88} w={100} h={10} text="HERO BAY" color={p.neon1} />
    </g>
  );
}
