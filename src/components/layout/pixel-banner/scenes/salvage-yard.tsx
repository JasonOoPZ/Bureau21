import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function SalvageYardScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Scrap landscape */}
      <polygon points="200,192 215,150 235,162 255,140 275,158 295,142 320,160 345,138 365,155 385,145 405,165 425,148 440,192" fill={p.buildingDark} />
      {/* Wrecked ship hulls */}
      <polygon points="260,130 305,110 350,130 345,150 265,150" fill={p.building} opacity={0.6} />
      <rect x="285" y="118" width="24" height="4" fill={p.neon1} opacity={0.15} />
      <rect x="275" y="125" width="8" height="3" fill={p.neon1} opacity={0.1} />
      {/* Ship damage */}
      <line x1="270" y1="125" x2="290" y2="142" stroke={p.neon2} strokeWidth="0.5" opacity={0.2} shapeRendering="auto" />
      <line x1="330" y1="122" x2="310" y2="140" stroke={p.neon2} strokeWidth="0.5" opacity={0.2} shapeRendering="auto" />
      {/* Second wreck (smaller) */}
      <polygon points="375,148 395,135 415,148 412,158 378,158" fill={p.building} opacity={0.4} />
      <rect x="388" y="140" width="10" height="3" fill={p.neon2} opacity={0.1} />
      {/* Crane — large */}
      <rect x="430" y="80" width="8" height="112" fill={p.building} />
      <rect x="380" y="80" width="60" height="5" fill={p.building} />
      <rect x="395" y="85" width="4" height="4" fill={p.neon1} opacity={0.3} />
      <line x1="398" y1="85" x2="398" y2="130" stroke={p.neon1} strokeWidth="0.7" opacity={0.3} shapeRendering="auto" />
      <rect x="394" y="130" width="8" height="5" fill={p.neon1} opacity={0.2} />
      {/* Scrap piles detail */}
      {[210,225,240,260,280,310,340,360,385,410].map((sx, i) => (
        <g key={`sd${i}`}>
          <rect x={sx} y={165 + (i % 3) * 5} width={8 + i % 4 * 3} height={6 + i % 3 * 2} fill={p.building} opacity={0.25 + i * 0.02} />
          {i % 3 === 0 && <rect x={sx + 2} y={167 + (i % 3) * 5} width="3" height="2" fill={i % 2 === 0 ? p.neon1 : p.neon2} opacity={0.15} />}
        </g>
      ))}
      {/* Sparking wires */}
      <rect x="285" y="148" width="2" height="2" fill={p.neon1} opacity={0.4} />
      <rect x="330" y="152" width="2" height="2" fill={p.neon2} opacity={0.3} />
      {/* Workers with cutting tools */}
      <rect x="300" y="152" width="5" height="5" fill="#0a0a04" opacity={0.5} />
      <rect x="299" y="157" width="7" height="10" fill="#0a0a04" opacity={0.4} />
      <rect x="306" y="155" width="6" height="2" fill={p.neon1} opacity={0.3} />
      <NeonSign x={260} y={105} w={90} h={10} text="SALVAGE" color={p.neon2} />
    </g>
  );
}
