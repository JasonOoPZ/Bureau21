import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function LoungeScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Upscale bar interior */}
      <rect x="230" y="100" width="180" height="92" fill={p.buildingDark} />
      {/* Back wall shelves */}
      <rect x="245" y="108" width="150" height="3" fill={p.building} />
      <rect x="245" y="120" width="150" height="3" fill={p.building} />
      {/* Bottles — diverse shapes */}
      {[250,260,270,280,290,300,310,320,330,340,350,360,370,380].map((bx, i) => (
        <rect key={`bt${i}`} x={bx} y={108 - 4 - (i % 3) * 4} width="4" height={4 + (i % 3) * 4} fill={i % 3 === 0 ? p.neon1 : i % 3 === 1 ? p.neon2 : p.neon1} opacity={0.15 + (i % 4) * 0.05} />
      ))}
      {[252,264,276,288,300,312,324,336,348,360,372].map((bx, i) => (
        <rect key={`bt2${i}`} x={bx} y={120 - 3 - (i % 2) * 3} width="3" height={3 + (i % 2) * 3} fill={i % 2 === 0 ? p.neon2 : p.neon1} opacity={0.12 + (i % 3) * 0.05} />
      ))}
      {/* Mirror/backlight */}
      <rect x="248" y="105" width="144" height="1" fill={p.neon1} opacity={0.15} />
      {/* Bar counter — polished */}
      <rect x="242" y="145" width="156" height="8" fill={p.building} />
      <rect x="242" y="143" width="156" height="2" fill={p.neon1} opacity={0.2} />
      <rect x="242" y="145" width="156" height="1" fill="#fff" opacity={0.04} />
      {/* Bar stools with people */}
      {[262,292,322,352,382].map((sx, i) => (
        <g key={`bs${i}`}>
          <rect x={sx} y={153} width="8" height="14" fill={p.building} opacity={0.6} />
          <rect x={sx} y={151} width="8" height="2" fill={i % 2 === 0 ? p.neon1 : p.neon2} opacity={0.2} />
          {i % 2 === 0 && (
            <g>
              <rect x={sx + 1} y={138} width="5" height="5" fill="#080410" opacity={0.5} />
              <rect x={sx} y={143} width="7" height="8" fill="#080410" opacity={0.4} />
            </g>
          )}
        </g>
      ))}
      {/* Drinks on counter */}
      <rect x="270" y="140" width="3" height="5" fill={p.neon1} opacity={0.25} />
      <rect x="300" y="141" width="4" height="4" fill={p.neon2} opacity={0.2} />
      <rect x="340" y="140" width="3" height="5" fill={p.neon1} opacity={0.22} />
      {/* Neon mood lighting */}
      <rect x="240" y="130" width="1" height="12" fill={p.neon1} opacity={0.15} />
      <rect x="399" y="130" width="1" height="12" fill={p.neon2} opacity={0.12} />
      {/* VIP booth */}
      <rect x="235" y="165" width="40" height="20" fill={p.building} opacity={0.5} />
      <rect x="237" y="167" width="36" height="2" fill={p.neon2} opacity={0.15} />
      <rect x="365" y="168" width="40" height="18" fill={p.building} opacity={0.5} />
      <rect x="367" y="170" width="36" height="2" fill={p.neon1} opacity={0.15} />
      <NeonSign x={272} y={96} w={96} h={10} text="LOUNGE" color={p.neon1} />
      {/* Smoke wisps */}
      <rect x="280" y="132" width="2" height="6" fill="#fff" opacity={0.025} />
      <rect x="350" y="130" width="2" height="8" fill="#fff" opacity={0.02} />
    </g>
  );
}
