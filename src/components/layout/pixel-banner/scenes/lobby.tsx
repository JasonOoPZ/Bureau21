import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function LobbyScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Command centre */}
      <rect x="215" y="85" width="210" height="107" fill={p.buildingDark} />
      <rect x="215" y="85" width="210" height="2" fill={p.neon1} opacity={0.35} />
      {/* Massive central screen */}
      <rect x="255" y="95" width="130" height="60" fill={p.neon1} opacity={0.03} />
      <rect x="255" y="95" width="130" height="60" fill="none" stroke={p.neon1} strokeWidth="1" />
      {[102,110,118,126,134,142,148].map((ly, i) => (
        <rect key={`cs${i}`} x={260} y={ly} width={100 - (i % 3) * 15} height="2" fill={i % 2 === 0 ? p.neon1 : p.neon2} opacity={0.3 - i * 0.025} />
      ))}
      {/* Side screens */}
      <rect x="222" y="100" width="28" height="24" fill={p.neon2} opacity={0.03} />
      <rect x="222" y="100" width="28" height="24" fill="none" stroke={p.neon2} strokeWidth="0.5" />
      <rect x="226" y="106" width="20" height="2" fill={p.neon2} opacity={0.25} />
      <rect x="226" y="112" width="14" height="2" fill={p.neon2} opacity={0.18} />
      <rect x="390" y="100" width="28" height="24" fill={p.neon2} opacity={0.03} />
      <rect x="390" y="100" width="28" height="24" fill="none" stroke={p.neon2} strokeWidth="0.5" />
      <rect x="394" y="106" width="20" height="2" fill={p.neon2} opacity={0.25} />
      <rect x="394" y="112" width="14" height="2" fill={p.neon2} opacity={0.18} />
      {/* Console desk — curved */}
      <rect x="245" y="165" width="150" height="10" fill={p.building} />
      <rect x="245" y="163" width="150" height="2" fill={p.neon1} opacity={0.2} />
      {/* Operator stations */}
      {[255,285,315,345,375].map((ox, i) => (
        <g key={`op${i}`}>
          <rect x={ox} y={168} width="16" height="5" fill={i % 2 === 0 ? p.neon1 : p.neon2} opacity={0.04} />
          <rect x={ox} y={168} width="16" height="5" fill="none" stroke={i % 2 === 0 ? p.neon1 : p.neon2} strokeWidth="0.5" />
        </g>
      ))}
      {/* Seated operators */}
      {[260,320,380].map((sx, i) => (
        <g key={`so${i}`}>
          <rect x={sx} y={155} width="5" height="5" fill="#060e18" opacity={0.4} />
          <rect x={sx - 1} y={160} width="7" height="6" fill="#060e18" opacity={0.35} />
        </g>
      ))}
      <NeonSign x={278} y={87} w={84} h={10} text="COMMAND" color={p.neon1} />
    </g>
  );
}
