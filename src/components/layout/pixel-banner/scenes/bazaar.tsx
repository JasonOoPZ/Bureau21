import { Windows, NeonSign } from "../parts";
import type { Pal } from "../types";

export function BazaarScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Crowded market street */}
      <rect x="210" y="110" width="220" height="82" fill={p.buildingDark} />
      {/* Awnings / stall roofs */}
      <polygon points="215,130 240,118 265,130" fill={p.neon1} opacity={0.15} />
      <polygon points="270,128 300,116 330,128" fill={p.neon2} opacity={0.12} />
      <polygon points="335,130 360,118 385,130" fill={p.neon1} opacity={0.13} />
      <polygon points="390,128 415,118 440,128" fill={p.neon2} opacity={0.11} />
      {/* Stall 1 — Food vendor */}
      <rect x="218" y="130" width="44" height="42" fill={p.building} />
      <Windows x={222} y={134} cols={3} rows={2} size={4} gap={6} c1={p.neon1} c2={p.neon2} />
      <NeonSign x={220} y={118} w={42} h={9} text="FOOD" color={p.neon1} />
      <rect x="225" y="155" width="8" height="8" fill={p.neon1} opacity={0.15} />
      <rect x="238" y="157" width="6" height="6" fill={p.neon2} opacity={0.12} />
      <rect x="248" y="156" width="8" height="7" fill={p.neon1} opacity={0.1} />
      {/* Stall 2 — Tech parts */}
      <rect x="272" y="128" width="56" height="44" fill={p.building} />
      <Windows x={278} y={134} cols={4} rows={2} size={4} gap={5} c1={p.neon2} c2={p.neon1} />
      <NeonSign x={276} y={116} w={48} h={9} text="TECH" color={p.neon2} />
      <rect x="280" y="155" width="10" height="6" fill={p.neon2} opacity={0.2} />
      <rect x="295" y="153" width="8" height="8" fill={p.neon1} opacity={0.15} />
      <rect x="308" y="155" width="12" height="6" fill={p.neon2} opacity={0.12} />
      {/* Stall 3 — Mods */}
      <rect x="338" y="130" width="48" height="42" fill={p.building} />
      <NeonSign x={340} y={118} w={44} h={9} text="MODS" color={p.neon1} />
      <rect x="345" y="142" width="6" height="18" fill={p.neon1} opacity={0.1} />
      <rect x="345" y="142" width="6" height="18" fill="none" stroke={p.neon1} strokeWidth="0.5" />
      <rect x="358" y="140" width="6" height="20" fill={p.neon2} opacity={0.08} />
      <rect x="358" y="140" width="6" height="20" fill="none" stroke={p.neon2} strokeWidth="0.5" />
      <rect x="370" y="144" width="6" height="16" fill={p.neon1} opacity={0.1} />
      <rect x="370" y="144" width="6" height="16" fill="none" stroke={p.neon1} strokeWidth="0.5" />
      {/* Hanging lanterns */}
      {[230,260,290,320,350,380,410].map((lx, i) => (
        <g key={`la${i}`}>
          <rect x={lx} y={108} width="1" height={6 + i % 3} fill="#fff" opacity={0.1} />
          <rect x={lx - 1} y={108 + 6 + i % 3} width="3" height="3" fill={i % 2 === 0 ? p.neon1 : p.neon2} opacity={0.3} />
        </g>
      ))}
      {/* Crowd silhouettes */}
      {[220,240,265,285,305,330,355,375,400,420].map((cx, i) => (
        <g key={`cr${i}`}>
          <rect x={cx} y={168 - (i % 3) * 2} width="5" height="5" fill="#0a0804" opacity={0.4 + (i % 2) * 0.15} />
          <rect x={cx - 1} y={173 - (i % 3) * 2} width="7" height="10" fill="#0a0804" opacity={0.35 + (i % 2) * 0.1} />
        </g>
      ))}
      {/* Steam vents */}
      <rect x="265" y="170" width="3" height="8" fill="#fff" opacity={0.04} />
      <rect x="360" y="172" width="3" height="6" fill="#fff" opacity={0.03} />
      {/* Floating holo-price */}
      <rect x="300" y="105" width="40" height="8" fill={p.neon1} opacity={0.06} />
      <rect x="300" y="105" width="40" height="8" fill="none" stroke={p.neon1} strokeWidth="0.5" />
      <text x="320" y="112" textAnchor="middle" fill={p.neon1} fontSize="5" fontFamily="monospace" opacity={0.5} shapeRendering="auto">¢ 2,450</text>
    </g>
  );
}
