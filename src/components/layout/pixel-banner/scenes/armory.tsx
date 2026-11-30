import { NeonSign, Searchlight } from "../parts";
import type { Pal } from "../types";

export function ArmoryScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Weapon factory complex */}
      <rect x="230" y="95" width="180" height="97" fill={p.buildingDark} />
      <rect x="230" y="95" width="180" height="2" fill={p.neon1} opacity={0.5} />
      {/* Smokestacks */}
      <rect x="240" y="60" width="16" height="35" fill={p.building} />
      <rect x="246" y="52" width="4" height="8" fill={p.neon1} opacity={0.4} />
      <rect x="390" y="65" width="14" height="30" fill={p.building} />
      <rect x="395" y="58" width="4" height="7" fill={p.neon1} opacity={0.35} />
      {/* Smoke particles */}
      <rect x="244" y="48" width="6" height="4" fill="#fff" opacity={0.05} />
      <rect x="248" y="40" width="4" height="4" fill="#fff" opacity={0.03} />
      <rect x="246" y="32" width="5" height="3" fill="#fff" opacity={0.02} />
      <rect x="393" y="54" width="5" height="3" fill="#fff" opacity={0.04} />
      <rect x="395" y="46" width="4" height="3" fill="#fff" opacity={0.025} />
      {/* Large weapon display */}
      <rect x="270" y="105" width="100" height="60" fill={p.building} />
      <rect x="270" y="105" width="100" height="60" fill="none" stroke={p.neon1} strokeWidth="1" opacity={0.6} />
      {/* Mounted rifles */}
      <rect x="280" y="115" width="28" height="3" fill={p.neon1} opacity={0.35} />
      <rect x="278" y="114" width="4" height="5" fill={p.neon1} opacity={0.25} />
      <rect x="280" y="125" width="32" height="3" fill={p.neon2} opacity={0.3} />
      <rect x="278" y="124" width="4" height="5" fill={p.neon2} opacity={0.2} />
      <rect x="280" y="135" width="25" height="3" fill={p.neon1} opacity={0.3} />
      <rect x="278" y="134" width="4" height="5" fill={p.neon1} opacity={0.2} />
      {/* Mech arm display */}
      <rect x="330" y="110" width="30" height="40" fill={p.neon1} opacity={0.04} />
      <rect x="330" y="110" width="30" height="40" fill="none" stroke={p.neon1} strokeWidth="0.5" />
      <rect x="340" y="115" width="10" height="10" fill={p.building} />
      <rect x="338" y="125" width="14" height="18" fill={p.building} />
      <rect x="344" y="117" width="2" height="2" fill={p.neon1} opacity={0.6} />
      {/* Ammo crates stacked */}
      <rect x="240" y="155" width="20" height="14" fill={p.building} />
      <rect x="240" y="155" width="20" height="14" fill="none" stroke={p.neon1} strokeWidth="0.5" opacity={0.5} />
      <rect x="244" y="157" width="4" height="4" fill={p.neon1} opacity={0.2} />
      <rect x="240" y="145" width="16" height="10" fill={p.building} />
      <rect x="240" y="145" width="16" height="10" fill="none" stroke={p.neon1} strokeWidth="0.5" opacity={0.4} />
      <rect x="380" y="158" width="18" height="12" fill={p.building} />
      <rect x="380" y="158" width="18" height="12" fill="none" stroke={p.neon2} strokeWidth="0.5" opacity={0.4} />
      <rect x="384" y="160" width="4" height="4" fill={p.neon2} opacity={0.2} />
      {/* Sparks from welding */}
      {[315,320,325,318,322,328].map((sx, i) => (
        <rect key={`sp${i}`} x={sx} y={145 + (i * 5) % 12} width="2" height="2" fill={i % 2 === 0 ? p.neon1 : p.neon2} opacity={0.3 + i * 0.08} />
      ))}
      {/* Neon signs */}
      <NeonSign x={245} y={97} w={60} h={10} text="ARMORY" color={p.neon1} />
      <NeonSign x={350} y={97} w={50} h={10} text="WEAPONS" color={p.neon2} />
      {/* Guard silhouette */}
      <rect x="420" y="155" width="6" height="6" fill="#0a0404" />
      <rect x="419" y="161" width="8" height="12" fill="#0a0404" />
      <rect x="419" y="173" width="3" height="6" fill="#0a0404" />
      <rect x="424" y="173" width="3" height="6" fill="#0a0404" />
      <rect x="427" y="158" width="8" height="2" fill={p.neon1} opacity={0.3} />
      <rect x="422" y="158" width="2" height="1" fill={p.neon1} opacity={0.5} />
      <Searchlight x={320} y={95} angle={-15} color={p.neon1} length={70} />
    </g>
  );
}
