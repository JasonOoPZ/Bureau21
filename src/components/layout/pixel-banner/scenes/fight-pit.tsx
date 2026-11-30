import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function FightPitScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Underground cage arena */}
      <rect x="220" y="95" width="200" height="97" fill={p.buildingDark} />
      {/* Cage structure */}
      {[230,250,270,370,390,410].map((bx, i) => (
        <rect key={`cb${i}`} x={bx} y={95} width="2" height="97" fill={p.neon1} opacity={0.15 + (i % 2) * 0.05} />
      ))}
      <rect x="228" y="115" width="184" height="2" fill={p.neon1} opacity={0.15} />
      <rect x="228" y="150" width="184" height="2" fill={p.neon1} opacity={0.15} />
      {/* Ring ropes */}
      <rect x="260" y="130" width="120" height="2" fill={p.neon1} opacity={0.3} />
      <rect x="260" y="160" width="120" height="2" fill={p.neon1} opacity={0.3} />
      <rect x="260" y="130" width="2" height="30" fill={p.neon1} opacity={0.2} />
      <rect x="378" y="130" width="2" height="30" fill={p.neon1} opacity={0.2} />
      {/* Fighter 1 */}
      <rect x="288" y="138" width="8" height="8" fill="#0c0204" />
      <rect x="286" y="146" width="12" height="16" fill="#0c0204" />
      <rect x="282" y="148" width="6" height="4" fill="#0c0204" />
      <rect x="298" y="148" width="6" height="4" fill="#0c0204" />
      <rect x="286" y="162" width="5" height="10" fill="#0c0204" />
      <rect x="293" y="162" width="5" height="10" fill="#0c0204" />
      <rect x="290" y="140" width="3" height="2" fill={p.neon1} opacity={0.7} />
      {/* Fighter 2 */}
      <rect x="342" y="136" width="8" height="8" fill="#0c0204" />
      <rect x="340" y="144" width="12" height="18" fill="#0c0204" />
      <rect x="352" y="146" width="6" height="4" fill="#0c0204" />
      <rect x="334" y="148" width="6" height="4" fill="#0c0204" />
      <rect x="340" y="162" width="5" height="10" fill="#0c0204" />
      <rect x="347" y="162" width="5" height="10" fill="#0c0204" />
      <rect x="345" y="138" width="3" height="2" fill={p.neon2} opacity={0.7} />
      {/* Impact effect */}
      <rect x="316" y="145" width="6" height="6" fill={p.neon1} opacity={0.4} />
      <rect x="310" y="140" width="4" height="4" fill={p.neon2} opacity={0.3} />
      <rect x="322" y="138" width="4" height="4" fill={p.neon1} opacity={0.25} />
      <rect x="318" y="152" width="4" height="4" fill={p.neon2} opacity={0.2} />
      {/* Crowd silhouettes — tiered */}
      {[222,232,242,398,408,418].map((cx, i) => (
        <g key={`fc${i}`}>
          <rect x={cx} y={140 + (i % 3) * 8} width="5" height="5" fill="#0c0204" opacity={0.5 - i * 0.04} />
          <rect x={cx - 1} y={145 + (i % 3) * 8} width="7" height="8" fill="#0c0204" opacity={0.4 - i * 0.03} />
        </g>
      ))}
      {/* Blood splatter */}
      <rect x="312" y="168" width="3" height="2" fill={p.neon1} opacity={0.15} />
      <rect x="320" y="170" width="4" height="2" fill={p.neon1} opacity={0.1} />
      <rect x="328" y="167" width="2" height="3" fill={p.neon1} opacity={0.12} />
      <NeonSign x={265} y={97} w={110} h={12} text="FIGHT PIT" color={p.neon1} glow={0.18} />
      {/* Overhead spotlight */}
      <rect x="318" y="95" width="4" height="4" fill={p.neon1} opacity={0.5} />
      <polygon points="310,99 330,99 340,130 300,130" fill={p.neon1} opacity={0.03} />
    </g>
  );
}
