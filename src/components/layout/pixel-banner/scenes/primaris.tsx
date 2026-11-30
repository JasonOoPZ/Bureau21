import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function PrimarisScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Grand central hub — imposing */}
      <rect x="235" y="80" width="170" height="112" fill={p.buildingDark} />
      <rect x="235" y="80" width="170" height="3" fill={p.neon1} opacity={0.4} />
      {/* Central dome */}
      <path d="M275 80 L320 48 L365 80" fill={p.building} stroke={p.neon1} strokeWidth="1.5" opacity={0.5} />
      <circle cx="320" cy="62" r="10" fill={p.neon1} opacity={0.1} shapeRendering="auto" />
      <circle cx="320" cy="62" r="10" fill="none" stroke={p.neon1} strokeWidth="1" shapeRendering="auto" />
      <rect x="318" y="40" width="4" height="8" fill={p.neon1} opacity={0.5} />
      {/* Tower spires */}
      <rect x="240" y="55" width="12" height="25" fill={p.building} />
      <rect x="244" y="48" width="4" height="7" fill={p.building} />
      <rect x="245" y="44" width="2" height="4" fill={p.neon1} opacity={0.5} />
      <rect x="388" y="58" width="12" height="22" fill={p.building} />
      <rect x="392" y="52" width="4" height="6" fill={p.building} />
      <rect x="393" y="48" width="2" height="4" fill={p.neon2} opacity={0.5} />
      {/* Holographic district map */}
      <rect x="275" y="96" width="90" height="50" fill={p.neon1} opacity={0.03} />
      <rect x="275" y="96" width="90" height="50" fill="none" stroke={p.neon1} strokeWidth="1" />
      {/* District blocks on map */}
      {[280,302,324,346].map((dx, i) => (
        [0,1].map((row) => (
          <g key={`dm${i}-${row}`}>
            <rect x={dx} y={102 + row * 22} width="16" height="16" fill={(i + row) % 2 === 0 ? p.neon1 : p.neon2} opacity={0.08 + (i % 2) * 0.04} />
            <rect x={dx} y={102 + row * 22} width="16" height="16" fill="none" stroke={(i + row) % 2 === 0 ? p.neon1 : p.neon2} strokeWidth="0.3" />
          </g>
        ))
      ))}
      {/* Pathways between */}
      <rect x="296" y="108" width="6" height="4" fill={p.neon1} opacity={0.1} />
      <rect x="340" y="108" width="6" height="4" fill={p.neon2} opacity={0.08} />
      <rect x="296" y="130" width="6" height="4" fill={p.neon2} opacity={0.08} />
      {/* People walking */}
      {[248,270,365,388].map((px, i) => (
        <g key={`pw${i}`}>
          <rect x={px} y={170} width="4" height="4" fill="#060e18" opacity={0.4} />
          <rect x={px - 1} y={174} width="6" height="8" fill="#060e18" opacity={0.35} />
        </g>
      ))}
      {/* District signs on sides */}
      <NeonSign x={210} y={130} w={22} h={20} text="N" color={p.neon1} />
      <NeonSign x={410} y={130} w={22} h={20} text="S" color={p.neon2} />
      <NeonSign x={270} y={78} w={100} h={10} text="PRIMARIS" color={p.neon1} />
      {/* Connecting bridge beams */}
      <rect x="208" y="155" width="27" height="3" fill={p.building} opacity={0.4} />
      <rect x="405" y="152" width="27" height="3" fill={p.building} opacity={0.4} />
    </g>
  );
}
