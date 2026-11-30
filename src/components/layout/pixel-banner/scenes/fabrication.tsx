import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function FabricationScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Industrial forge complex */}
      <rect x="220" y="90" width="200" height="102" fill={p.buildingDark} />
      <rect x="220" y="90" width="200" height="2" fill={p.neon1} opacity={0.4} />
      {/* Smokestacks — large */}
      <rect x="230" y="50" width="20" height="40" fill={p.building} />
      <rect x="238" y="42" width="4" height="8" fill={p.neon1} opacity={0.45} />
      <rect x="390" y="55" width="18" height="35" fill={p.building} />
      <rect x="397" y="48" width="4" height="7" fill={p.neon1} opacity={0.4} />
      <rect x="410" y="60" width="14" height="30" fill={p.building} />
      {/* Heavy smoke */}
      {[234,238,242,394,398].map((sx, i) => (
        <g key={`sm${i}`}>
          <rect x={sx} y={38 - i * 8} width={6 + i * 2} height={4 + i} fill="#fff" opacity={0.04 - i * 0.005} />
        </g>
      ))}
      {/* Conveyor system */}
      <rect x="250" y="165" width="140" height="6" fill={p.building} />
      {[260,280,300,320,340,360,380].map((cx, i) => (
        <rect key={`cv${i}`} x={cx} y={165} width="8" height="6" fill={i % 2 === 0 ? p.neon1 : p.neon2} opacity={0.1} />
      ))}
      {/* Forge / molten area */}
      <rect x="275" y="140" width="90" height="20" fill={p.neon1} opacity={0.06} />
      <rect x="285" y="148" width="14" height="8" fill={p.neon1} opacity={0.3} />
      <rect x="310" y="146" width="10" height="10" fill={p.neon1} opacity={0.35} />
      <rect x="335" y="149" width="16" height="7" fill={p.neon2} opacity={0.25} />
      {/* Anvil + hammer bot */}
      <rect x="305" y="120" width="30" height="16" fill={p.building} />
      <rect x="300" y="132" width="40" height="6" fill={p.building} />
      <rect x="310" y="112" width="4" height="8" fill={p.neon2} opacity={0.3} />
      <rect x="326" y="114" width="4" height="6" fill={p.neon1} opacity={0.35} />
      {/* Flying sparks */}
      {[298,308,315,322,328,338,342].map((sx, i) => (
        <rect key={`fsp${i}`} x={sx} y={128 + (i * 7) % 18} width="2" height="2" fill={i % 2 === 0 ? p.neon1 : p.neon2} opacity={0.3 + i * 0.06} />
      ))}
      {/* Gear / cog shape */}
      <circle cx="260" cy="115" r="10" fill="none" stroke={p.neon1} strokeWidth="1" opacity={0.2} shapeRendering="auto" />
      <circle cx="260" cy="115" r="5" fill={p.neon1} opacity={0.08} shapeRendering="auto" />
      <NeonSign x={260} y={92} w={60} h={10} text="FORGE" color={p.neon1} />
      <NeonSign x={340} y={92} w={60} h={10} text="CRAFT" color={p.neon2} />
    </g>
  );
}
