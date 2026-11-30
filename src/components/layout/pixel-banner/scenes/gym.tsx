import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function GymScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Training facility */}
      <rect x="230" y="95" width="180" height="97" fill={p.buildingDark} />
      <rect x="230" y="95" width="180" height="2" fill={p.neon1} opacity={0.35} />
      {/* Heavy weight rack — left */}
      <rect x="242" y="105" width="4" height="60" fill={p.building} />
      <rect x="250" y="105" width="4" height="60" fill={p.building} />
      {[115,130,145].map((wy, i) => (
        <g key={`wr${i}`}>
          <rect x={236} y={wy} width="24" height="3" fill={p.building} />
          <rect x={234} y={wy - 1} width="8" height="5" fill={p.neon1} opacity={0.2 + i * 0.05} />
          <rect x={254} y={wy - 1} width="8" height="5" fill={p.neon1} opacity={0.2 + i * 0.05} />
        </g>
      ))}
      {/* Mecha training pod — center */}
      <rect x="290" y="108" width="60" height="55" fill={p.building} />
      <rect x="290" y="108" width="60" height="55" fill="none" stroke={p.neon1} strokeWidth="1" opacity={0.4} />
      <rect x="300" y="118" width="40" height="35" fill={p.neon1} opacity={0.04} />
      {/* Mecha silhouette in pod */}
      <rect x="314" y="122" width="12" height="12" fill={p.neon1} opacity={0.08} />
      <rect x="312" y="134" width="16" height="14" fill={p.neon1} opacity={0.06} />
      <rect x="316" y="124" width="3" height="2" fill={p.neon1} opacity={0.3} />
      <rect x="321" y="124" width="3" height="2" fill={p.neon1} opacity={0.25} />
      {/* Status displays on pod */}
      <rect x="292" y="110" width="16" height="6" fill={p.neon1} opacity={0.06} />
      <rect x="292" y="110" width="16" height="6" fill="none" stroke={p.neon1} strokeWidth="0.5" />
      <rect x="332" y="110" width="16" height="6" fill={p.neon2} opacity={0.06} />
      <rect x="332" y="110" width="16" height="6" fill="none" stroke={p.neon2} strokeWidth="0.5" />
      {/* Punching bags */}
      <rect x="370" y="110" width="2" height="8" fill={p.building} />
      <rect x="364" y="118" width="14" height="28" fill={p.building} />
      <rect x="364" y="118" width="14" height="28" fill="none" stroke={p.neon2} strokeWidth="0.5" opacity={0.5} />
      <rect x="368" y="124" width="6" height="6" fill={p.neon2} opacity={0.12} />
      <rect x="385" y="112" width="2" height="6" fill={p.building} />
      <rect x="380" y="118" width="12" height="24" fill={p.building} />
      <rect x="380" y="118" width="12" height="24" fill="none" stroke={p.neon2} strokeWidth="0.5" opacity={0.4} />
      {/* Bench press */}
      <rect x="260" y="168" width="30" height="4" fill={p.building} />
      <rect x="256" y="164" width="6" height="12" fill={p.neon2} opacity={0.15} />
      <rect x="286" y="164" width="6" height="12" fill={p.neon2} opacity={0.15} />
      <rect x="260" y="166" width="30" height="2" fill={p.building} />
      {/* Fighter training */}
      <rect x="330" y="160" width="6" height="6" fill="#0c0804" opacity={0.5} />
      <rect x="329" y="166" width="8" height="10" fill="#0c0804" opacity={0.4} />
      <rect x="355" y="158" width="6" height="6" fill="#0c0804" opacity={0.5} />
      <rect x="354" y="164" width="8" height="12" fill="#0c0804" opacity={0.4} />
      <NeonSign x={268} y={95} w={104} h={10} text="GYM" color={p.neon1} />
      {/* Energy drink vending machine */}
      <rect x="396" y="150" width="12" height="24" fill={p.building} />
      <rect x="396" y="150" width="12" height="24" fill="none" stroke={p.neon2} strokeWidth="0.5" opacity={0.4} />
      <rect x="398" y="152" width="8" height="4" fill={p.neon2} opacity={0.12} />
      <rect x="398" y="160" width="8" height="4" fill={p.neon1} opacity={0.1} />
    </g>
  );
}
