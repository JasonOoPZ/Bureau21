import { NeonSign, Searchlight } from "../parts";
import type { Pal } from "../types";

export function OuterRingScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* War-torn ruins */}
      <rect x="210" y="105" width="60" height="87" fill={p.buildingDark} />
      <rect x="210" y="105" width="20" height="50" fill={p.buildingDark} />
      {/* Destroyed top — jagged */}
      <polygon points="210,105 215,95 225,100 235,90 245,98 255,92 270,105" fill={p.buildingDark} />
      <rect x="340" y="100" width="70" height="92" fill={p.buildingDark} />
      <polygon points="340,100 350,88 365,95 375,85 390,92 400,88 410,100" fill={p.buildingDark} />
      {/* Damage cracks */}
      <line x1="220" y1="115" x2="240" y2="135" stroke={p.neon1} strokeWidth="0.5" opacity={0.25} shapeRendering="auto" />
      <line x1="225" y1="140" x2="250" y2="155" stroke={p.neon1} strokeWidth="0.5" opacity={0.2} shapeRendering="auto" />
      <line x1="350" y1="108" x2="375" y2="130" stroke={p.neon1} strokeWidth="0.5" opacity={0.25} shapeRendering="auto" />
      <line x1="380" y1="120" x2="395" y2="145" stroke={p.neon2} strokeWidth="0.5" opacity={0.2} shapeRendering="auto" />
      {/* Scattered broken windows */}
      <rect x="220" y="120" width="3" height="3" fill={p.neon1} opacity={0.2} />
      <rect x="235" y="130" width="3" height="3" fill={p.neon2} opacity={0.15} />
      <rect x="225" y="145" width="3" height="3" fill={p.neon1} opacity={0.12} />
      <rect x="355" y="110" width="3" height="3" fill={p.neon2} opacity={0.2} />
      <rect x="370" y="125" width="3" height="3" fill={p.neon1} opacity={0.15} />
      <rect x="390" y="115" width="3" height="3" fill={p.neon2} opacity={0.12} />
      {/* War machine in center */}
      <rect x="280" y="140" width="24" height="28" fill="#0a0404" />
      <rect x="274" y="136" width="36" height="6" fill="#0a0404" />
      <rect x="290" y="128" width="10" height="8" fill="#0a0404" />
      <rect x="268" y="142" width="8" height="4" fill={p.neon1} opacity={0.4} />
      <rect x="308" y="142" width="8" height="4" fill={p.neon1} opacity={0.4} />
      <rect x="292" y="132" width="2" height="2" fill={p.neon1} opacity={0.8} />
      <rect x="296" y="132" width="2" height="2" fill={p.neon1} opacity={0.8} />
      {/* Tank treads */}
      <rect x="275" y="168" width="14" height="8" fill="#0a0404" />
      <rect x="295" y="168" width="14" height="8" fill="#0a0404" />
      {/* Rubble */}
      {[215,235,255,290,310,330,360,385].map((rx, i) => (
        <rect key={`rb${i}`} x={rx} y={178 + (i % 3) * 3} width={4 + i % 3 * 2} height={3 + i % 2 * 2} fill={p.building} opacity={0.3 + i * 0.03} />
      ))}
      {/* Warning signs */}
      <NeonSign x={215} y={160} w={40} h={9} text="DANGER" color={p.neon1} />
      <NeonSign x={360} y={155} w={46} h={9} text="KEEP OUT" color={p.neon2} />
      {/* Distant explosions */}
      <rect x="440" y="120" width="6" height="6" fill={p.neon1} opacity={0.15} />
      <rect x="444" y="115" width="4" height="4" fill={p.neon2} opacity={0.1} />
      <rect x="438" y="118" width="3" height="3" fill={p.neon1} opacity={0.08} />
      <Searchlight x={297} y={128} angle={0} color={p.neon1} length={60} />
    </g>
  );
}
