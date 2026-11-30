import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function PawnShopScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Street-level pawn shop */}
      <rect x="250" y="105" width="140" height="87" fill={p.buildingDark} />
      <rect x="250" y="105" width="140" height="2" fill={p.neon1} opacity={0.3} />
      {/* Large storefront windows */}
      <rect x="258" y="130" width="50" height="35" fill={p.neon1} opacity={0.05} />
      <rect x="258" y="130" width="50" height="35" fill="none" stroke={p.neon1} strokeWidth="1" />
      <rect x="332" y="130" width="50" height="35" fill={p.neon2} opacity={0.05} />
      <rect x="332" y="130" width="50" height="35" fill="none" stroke={p.neon2} strokeWidth="1" />
      {/* Items in left window */}
      <rect x="264" y="140" width="8" height="14" fill={p.neon1} opacity={0.2} />
      <rect x="276" y="144" width="10" height="10" fill={p.neon2} opacity={0.18} />
      <rect x="290" y="142" width="6" height="12" fill={p.neon1} opacity={0.15} />
      <rect x="264" y="156" width="12" height="6" fill={p.neon2} opacity={0.12} />
      {/* Items in right window */}
      <rect x="338" y="138" width="12" height="8" fill={p.neon1} opacity={0.2} />
      <rect x="354" y="142" width="8" height="12" fill={p.neon2} opacity={0.18} />
      <rect x="366" y="140" width="10" height="8" fill={p.neon1} opacity={0.15} />
      <rect x="340" y="152" width="14" height="8" fill={p.neon2} opacity={0.12} />
      {/* Center door */}
      <rect x="310" y="140" width="20" height="32" fill={p.building} />
      <rect x="310" y="140" width="20" height="2" fill={p.neon1} opacity={0.25} />
      <rect x="326" y="152" width="3" height="3" fill={p.neon2} opacity={0.3} />
      {/* Massive neon sign */}
      <NeonSign x={262} y={107} w={116} h={14} text="PAWN SHOP" color={p.neon1} glow={0.16} />
      {/* Smaller signs */}
      <NeonSign x={258} y={122} w={40} h={8} text="BUY" color={p.neon2} />
      <NeonSign x={342} y={122} w={40} h={8} text="SELL" color={p.neon1} />
      {/* Awning */}
      <polygon points="248,130 250,124 390,124 392,130" fill={p.building} opacity={0.4} />
      {/* Hanging items outside */}
      <rect x="248" y="132" width="1" height="6" fill="#fff" opacity={0.06} />
      <rect x="246" y="138" width="5" height="5" fill={p.neon2} opacity={0.1} />
      <rect x="392" y="132" width="1" height="5" fill="#fff" opacity={0.06} />
      <rect x="390" y="137" width="5" height="5" fill={p.neon1} opacity={0.1} />
      {/* Customer */}
      <rect x="305" y="168" width="5" height="5" fill="#0a0804" opacity={0.5} />
      <rect x="304" y="173" width="7" height="10" fill="#0a0804" opacity={0.4} />
    </g>
  );
}
