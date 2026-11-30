import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function BattleScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* War arena */}
      <rect x="210" y="90" width="220" height="102" fill={p.buildingDark} />
      <rect x="210" y="90" width="220" height="3" fill={p.neon1} opacity={0.4} />
      {/* Mecha 1 — large left */}
      <rect x="255" y="115" width="18" height="18" fill="#0c0410" />
      <rect x="249" y="107" width="30" height="8" fill="#0c0410" />
      <rect x="259" y="97" width="10" height="10" fill="#0c0410" />
      <rect x="249" y="133" width="8" height="20" fill="#0c0410" />
      <rect x="271" y="133" width="8" height="20" fill="#0c0410" />
      <rect x="240" y="118" width="9" height="4" fill={p.neon1} opacity={0.5} />
      <rect x="279" y="115" width="12" height="3" fill={p.neon1} opacity={0.3} />
      <rect x="261" y="100" width="3" height="2" fill={p.neon1} opacity={0.8} />
      <rect x="265" y="100" width="3" height="2" fill={p.neon1} opacity={0.7} />
      {/* Mecha 2 — large right */}
      <rect x="365" y="112" width="18" height="20" fill="#0c0410" />
      <rect x="359" y="104" width="30" height="8" fill="#0c0410" />
      <rect x="369" y="94" width="10" height="10" fill="#0c0410" />
      <rect x="359" y="132" width="8" height="22" fill="#0c0410" />
      <rect x="381" y="132" width="8" height="22" fill="#0c0410" />
      <rect x="389" y="115" width="9" height="4" fill={p.neon2} opacity={0.5} />
      <rect x="347" y="112" width="12" height="3" fill={p.neon2} opacity={0.3} />
      <rect x="371" y="97" width="3" height="2" fill={p.neon2} opacity={0.8} />
      <rect x="375" y="97" width="3" height="2" fill={p.neon2} opacity={0.7} />
      {/* Explosion between them */}
      <rect x="316" y="115" width="8" height="8" fill={p.neon1} opacity={0.4} />
      <rect x="310" y="108" width="6" height="6" fill={p.neon2} opacity={0.3} />
      <rect x="324" y="110" width="5" height="5" fill={p.neon1} opacity={0.25} />
      <rect x="312" y="122" width="5" height="5" fill={p.neon2} opacity={0.2} />
      <rect x="326" y="120" width="4" height="4" fill={p.neon1} opacity={0.2} />
      <rect x="308" y="118" width="3" height="3" fill={p.neon2} opacity={0.15} />
      {/* Laser beams */}
      <line x1="291" y1="118" x2="316" y2="118" stroke={p.neon1} strokeWidth="1.5" opacity={0.2} shapeRendering="auto" />
      <line x1="347" y1="115" x2="325" y2="118" stroke={p.neon2} strokeWidth="1.5" opacity={0.2} shapeRendering="auto" />
      {/* Arena crowd */}
      {[215,225,235,400,410,420].map((cx, i) => (
        <g key={`ac${i}`}>
          <rect x={cx} y={140 + (i % 3) * 10} width="5" height="5" fill="#0c0410" opacity={0.4 - i * 0.03} />
          <rect x={cx - 1} y={145 + (i % 3) * 10} width="7" height="8" fill="#0c0410" opacity={0.35 - i * 0.02} />
        </g>
      ))}
      {/* Scoreboard */}
      <rect x="290" y="92" width="60" height="14" fill={p.neon1} opacity={0.04} />
      <rect x="290" y="92" width="60" height="14" fill="none" stroke={p.neon1} strokeWidth="0.5" />
      <text x="320" y="101" textAnchor="middle" fill={p.neon1} fontSize="5" fontFamily="monospace" opacity={0.4} shapeRendering="auto">12 — 8</text>
      <NeonSign x={265} y={88} w={110} h={10} text="ARENA" color={p.neon1} glow={0.16} />
      {/* Debris */}
      {[300,315,328,340].map((dx, i) => (
        <rect key={`db${i}`} x={dx} y={155 + (i % 3) * 5} width={3 + i % 2 * 2} height={2 + i % 2} fill={p.building} opacity={0.2} />
      ))}
    </g>
  );
}
