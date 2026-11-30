import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function TattooParlorScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Neon-drenched parlor */}
      <rect x="250" y="100" width="140" height="92" fill={p.buildingDark} />
      <rect x="250" y="100" width="140" height="2" fill={p.neon1} opacity={0.4} />
      {/* Giant neon tattoo sign */}
      <NeonSign x={255} y={85} w={130} h={16} text="TATTOO INK" color={p.neon1} glow={0.2} />
      {/* Neon art outlines on building facade */}
      <path d="M258 108 Q268 102 278 108 Q288 114 298 108" fill="none" stroke={p.neon1} strokeWidth="1" opacity={0.25} shapeRendering="auto" />
      <path d="M342 108 Q352 102 362 108 Q372 114 382 108" fill="none" stroke={p.neon2} strokeWidth="1" opacity={0.2} shapeRendering="auto" />
      {/* Windows showing interior */}
      <rect x="260" y="120" width="30" height="22" fill={p.neon1} opacity={0.05} />
      <rect x="260" y="120" width="30" height="22" fill="none" stroke={p.neon1} strokeWidth="0.5" />
      <rect x="350" y="120" width="30" height="22" fill={p.neon2} opacity={0.05} />
      <rect x="350" y="120" width="30" height="22" fill="none" stroke={p.neon2} strokeWidth="0.5" />
      {/* Tattoo chair visible */}
      <rect x="300" y="142" width="28" height="8" fill={p.building} />
      <rect x="328" y="135" width="6" height="15" fill={p.building} />
      <rect x="298" y="150" width="4" height="10" fill={p.building} />
      <rect x="326" y="150" width="4" height="10" fill={p.building} />
      {/* Ink gun / machine */}
      <rect x="270" y="138" width="4" height="18" fill={p.neon2} opacity={0.35} />
      <rect x="268" y="136" width="8" height="4" fill={p.neon2} opacity={0.25} />
      <line x1="274" y1="142" x2="290" y2="148" stroke={p.neon2} strokeWidth="0.7" opacity={0.3} shapeRendering="auto" />
      {/* Flash art samples on walls */}
      {[262,275,288,352,365,378].map((ax, i) => (
        <g key={`fa${i}`}>
          <rect x={ax} y={122 + (i % 2) * 8} width="8" height="8" fill={i % 2 === 0 ? p.neon1 : p.neon2} opacity={0.06} />
          <rect x={ax} y={122 + (i % 2) * 8} width="8" height="8" fill="none" stroke={i % 2 === 0 ? p.neon1 : p.neon2} strokeWidth="0.5" />
        </g>
      ))}
      {/* Neon border strips */}
      <rect x="250" y="100" width="1" height="92" fill={p.neon1} opacity={0.15} />
      <rect x="389" y="100" width="1" height="92" fill={p.neon2} opacity={0.12} />
      {/* Door */}
      <rect x="310" y="155" width="18" height="28" fill={p.building} />
      <rect x="310" y="155" width="18" height="2" fill={p.neon1} opacity={0.2} />
      {/* Customer getting tattooed */}
      <rect x="302" y="135" width="5" height="5" fill="#0a0418" opacity={0.5} />
      <rect x="301" y="140" width="7" height="4" fill="#0a0418" opacity={0.4} />
      <NeonSign x={292} y={166} w={54} h={9} text="OPEN" color={p.neon2} />
    </g>
  );
}
