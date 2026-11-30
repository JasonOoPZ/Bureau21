import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function FishingHutScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Deep water area */}
      <rect x="0" y="160" width="640" height="32" fill={p.neon1} opacity={0.04} />
      {/* Water surface reflections */}
      {[20,60,110,170,240,320,400,460,520,580].map((wx, i) => (
        <rect key={`wv${i}`} x={wx} y={162 + (i % 3) * 4} width={20 + i * 2} height="2" fill={p.neon1} opacity={0.06 + (i % 3) * 0.03} />
      ))}
      {/* Main pier */}
      <rect x="250" y="152" width="140" height="5" fill={p.building} />
      <rect x="260" y="157" width="4" height="18" fill={p.building} />
      <rect x="306" y="157" width="4" height="18" fill={p.building} />
      <rect x="376" y="157" width="4" height="18" fill={p.building} />
      {/* The hut */}
      <rect x="272" y="118" width="96" height="34" fill={p.buildingDark} />
      <path d="M268 118 L320 94 L372 118" fill={p.building} stroke={p.neon1} strokeWidth="0.5" opacity={0.4} />
      {/* Chimney with smoke */}
      <rect x="340" y="98" width="8" height="12" fill={p.building} />
      <rect x="342" y="92" width="4" height="4" fill="#fff" opacity={0.04} />
      <rect x="343" y="86" width="3" height="3" fill="#fff" opacity={0.025} />
      {/* Windows */}
      <rect x="280" y="126" width="12" height="10" fill={p.neon1} opacity={0.08} />
      <rect x="280" y="126" width="12" height="10" fill="none" stroke={p.neon1} strokeWidth="0.5" />
      <rect x="348" y="126" width="12" height="10" fill={p.neon1} opacity={0.08} />
      <rect x="348" y="126" width="12" height="10" fill="none" stroke={p.neon1} strokeWidth="0.5" />
      {/* Door */}
      <rect x="310" y="130" width="14" height="22" fill={p.building} />
      <rect x="310" y="130" width="14" height="2" fill={p.neon1} opacity={0.2} />
      {/* Fishing rods */}
      <line x1="255" y1="140" x2="220" y2="175" stroke={p.neon2} strokeWidth="0.7" opacity={0.35} shapeRendering="auto" />
      <rect x="218" y="173" width="4" height="4" fill={p.neon2} opacity={0.25} />
      <line x1="385" y1="145" x2="420" y2="178" stroke={p.neon2} strokeWidth="0.7" opacity={0.3} shapeRendering="auto" />
      <rect x="418" y="176" width="4" height="4" fill={p.neon2} opacity={0.2} />
      {/* Sitting figure with rod */}
      <rect x="390" y="142" width="5" height="5" fill="#040c18" opacity={0.5} />
      <rect x="389" y="147" width="7" height="8" fill="#040c18" opacity={0.4} />
      {/* Hanging lantern */}
      <rect x="318" y="92" width="1" height="4" fill="#fff" opacity={0.1} />
      <rect x="316" y="96" width="5" height="4" fill={p.neon1} opacity={0.25} />
      {/* Bioluminescent fish below surface */}
      <rect x="180" y="170" width="3" height="2" fill={p.neon1} opacity={0.2} />
      <rect x="340" y="174" width="3" height="2" fill={p.neon2} opacity={0.15} />
      <rect x="480" y="168" width="3" height="2" fill={p.neon1} opacity={0.18} />
      <NeonSign x={284} y={108} w={72} h={10} text="FISH HUT" color={p.neon1} />
    </g>
  );
}
