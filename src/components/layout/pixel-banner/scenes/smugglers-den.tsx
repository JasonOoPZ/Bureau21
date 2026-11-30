import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function SmugglersDenScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Hidden underground bay */}
      <rect x="220" y="100" width="200" height="92" fill={p.buildingDark} />
      {/* Low ceiling with hanging dim lights */}
      <rect x="220" y="100" width="200" height="4" fill={p.building} />
      {[240,280,320,360,400].map((lx, i) => (
        <g key={`hl${i}`}>
          <rect x={lx} y={104} width="1" height={4 + i % 3 * 2} fill="#fff" opacity={0.08} />
          <rect x={lx - 1} y={104 + 4 + i % 3 * 2} width="3" height="3" fill={i % 2 === 0 ? p.neon1 : p.neon2} opacity={0.2} />
        </g>
      ))}
      {/* Cargo stacks — irregular */}
      <rect x="230" y="140" width="24" height="22" fill={p.building} />
      <rect x="230" y="140" width="24" height="22" fill="none" stroke={p.neon1} strokeWidth="0.5" opacity={0.4} />
      <rect x="232" y="142" width="5" height="5" fill={p.neon1} opacity={0.2} />
      <rect x="230" y="128" width="20" height="12" fill={p.building} />
      <rect x="230" y="128" width="20" height="12" fill="none" stroke={p.neon1} strokeWidth="0.5" opacity={0.35} />
      <rect x="260" y="145" width="18" height="17" fill={p.building} />
      <rect x="260" y="145" width="18" height="17" fill="none" stroke={p.neon2} strokeWidth="0.5" opacity={0.4} />
      <rect x="260" y="136" width="14" height="9" fill={p.building} />
      <rect x="260" y="136" width="14" height="9" fill="none" stroke={p.neon2} strokeWidth="0.5" opacity={0.3} />
      <rect x="300" y="138" width="26" height="24" fill={p.building} />
      <rect x="300" y="138" width="26" height="24" fill="none" stroke={p.neon1} strokeWidth="0.5" opacity={0.4} />
      <rect x="304" y="142" width="6" height="6" fill={p.neon2} opacity={0.2} />
      <rect x="300" y="126" width="22" height="12" fill={p.building} />
      <rect x="300" y="126" width="22" height="12" fill="none" stroke={p.neon1} strokeWidth="0.5" opacity={0.35} />
      <rect x="340" y="142" width="20" height="20" fill={p.building} />
      <rect x="340" y="142" width="20" height="20" fill="none" stroke={p.neon2} strokeWidth="0.5" opacity={0.4} />
      <rect x="370" y="148" width="16" height="14" fill={p.building} />
      <rect x="370" y="148" width="16" height="14" fill="none" stroke={p.neon1} strokeWidth="0.5" opacity={0.35} />
      <rect x="393" y="145" width="20" height="17" fill={p.building} />
      <rect x="393" y="145" width="20" height="17" fill="none" stroke={p.neon2} strokeWidth="0.5" opacity={0.3} />
      {/* Smuggler figure */}
      <rect x="282" y="158" width="6" height="6" fill="#060410" opacity={0.5} />
      <rect x="281" y="164" width="8" height="12" fill="#060410" opacity={0.4} />
      <rect x="283" y="161" width="3" height="1" fill={p.neon2} opacity={0.4} />
      {/* Suspicious glowing crate (open) */}
      <rect x="350" y="162" width="20" height="14" fill={p.building} />
      <rect x="350" y="162" width="20" height="14" fill="none" stroke={p.neon1} strokeWidth="1" opacity={0.5} />
      <rect x="352" y="164" width="16" height="10" fill={p.neon1} opacity={0.06} />
      <rect x="354" y="166" width="4" height="4" fill={p.neon1} opacity={0.3} />
      <rect x="362" y="166" width="4" height="4" fill={p.neon2} opacity={0.25} />
      {/* Secret door */}
      <rect x="395" y="115" width="18" height="30" fill={p.building} opacity={0.5} />
      <rect x="395" y="115" width="18" height="30" fill="none" stroke={p.neon2} strokeWidth="0.5" strokeDasharray="2 2" />
      <NeonSign x={275} y={108} w={90} h={10} text="SMUGGLER" color={p.neon1} />
    </g>
  );
}
