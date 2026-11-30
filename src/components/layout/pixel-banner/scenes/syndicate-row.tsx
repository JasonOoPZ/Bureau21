import { Windows, NeonSign, Searchlight } from "../parts";
import type { Pal } from "../types";

export function SyndicateRowScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Dark alley with towering buildings */}
      <rect x="210" y="90" width="80" height="102" fill={p.buildingDark} />
      <rect x="350" y="85" width="80" height="107" fill={p.buildingDark} />
      <Windows x={218} y={98} cols={6} rows={8} size={3} gap={5} c1={p.neon1} c2={p.neon2} />
      <Windows x={358} y={93} cols={6} rows={8} size={3} gap={5} c1={p.neon2} c2={p.neon1} />
      {/* Narrow alley between buildings */}
      <rect x="290" y="100" width="60" height="92" fill={p.building} opacity={0.15} />
      {/* Neon galore on buildings */}
      <NeonSign x={215} y={100} w={70} h={10} text="SYNDICATE" color={p.neon1} />
      <NeonSign x={215} y={125} w={50} h={9} text="DEALS" color={p.neon2} />
      <NeonSign x={355} y={95} w={68} h={10} text="BLACK MKT" color={p.neon2} />
      <NeonSign x={355} y={120} w={55} h={9} text="NO RULES" color={p.neon1} />
      <NeonSign x={355} y={145} w={48} h={9} text="OPEN" color={p.neon2} />
      {/* Vertical neon strips */}
      <rect x="290" y="100" width="2" height="92" fill={p.neon1} opacity={0.15} />
      <rect x="348" y="85" width="2" height="107" fill={p.neon2} opacity={0.12} />
      {/* Shady figures in alley */}
      {[300,318,335].map((fx, i) => (
        <g key={`sf${i}`}>
          <rect x={fx} y={162 - i * 4} width="5" height="5" fill="#0a0418" opacity={0.6} />
          <rect x={fx - 1} y={167 - i * 4} width="7" height="12" fill="#0a0418" opacity={0.5} />
          <rect x={fx + 1} y={164 - i * 4} width="2" height="1" fill={p.neon1} opacity={0.4} />
        </g>
      ))}
      {/* Hanging cables */}
      <path d="M288 110 Q310 125 350 112" fill="none" stroke={p.neon2} strokeWidth="0.5" opacity={0.2} shapeRendering="auto" />
      <path d="M290 135 Q315 148 348 136" fill="none" stroke={p.neon1} strokeWidth="0.5" opacity={0.15} shapeRendering="auto" />
      {/* Dripping neon */}
      <rect x="287" y="145" width="1" height="8" fill={p.neon1} opacity={0.2} />
      <rect x="287" y="155" width="1" height="3" fill={p.neon1} opacity={0.1} />
      <rect x="349" y="160" width="1" height="6" fill={p.neon2} opacity={0.15} />
      {/* Contraband crates */}
      <rect x="295" y="175" width="12" height="10" fill={p.building} />
      <rect x="295" y="175" width="12" height="10" fill="none" stroke={p.neon1} strokeWidth="0.5" opacity={0.4} />
      <rect x="312" y="172" width="14" height="13" fill={p.building} />
      <rect x="312" y="172" width="14" height="13" fill="none" stroke={p.neon2} strokeWidth="0.5" opacity={0.4} />
      <rect x="330" y="177" width="10" height="8" fill={p.building} />
      <rect x="330" y="177" width="10" height="8" fill="none" stroke={p.neon1} strokeWidth="0.5" opacity={0.35} />
      <Searchlight x={250} y={90} angle={10} color={p.neon1} length={65} />
    </g>
  );
}
