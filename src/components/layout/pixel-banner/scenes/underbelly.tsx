import { Windows, NeonSign } from "../parts";
import type { Pal } from "../types";

export function UnderbellyScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Grimy underground district */}
      <rect x="200" y="100" width="240" height="92" fill={p.buildingDark} />
      {/* Overhead pipes and ducts */}
      <rect x="200" y="95" width="240" height="5" fill={p.building} />
      <rect x="210" y="85" width="8" height="10" fill={p.building} />
      <rect x="310" y="82" width="8" height="13" fill={p.building} />
      <rect x="420" y="86" width="8" height="9" fill={p.building} />
      {/* Dripping pipes */}
      <rect x="213" y="95" width="1" height="6" fill={p.neon1} opacity={0.2} />
      <rect x="313" y="95" width="1" height="8" fill={p.neon2} opacity={0.15} />
      <rect x="423" y="95" width="1" height="5" fill={p.neon1} opacity={0.18} />
      {/* Neon-lit storefronts */}
      <rect x="210" y="118" width="55" height="50" fill={p.building} />
      <NeonSign x={212} y={108} w={51} h={10} text="DANGER" color={p.neon1} />
      <Windows x={215} y={122} cols={4} rows={3} size={4} gap={5} c1={p.neon1} c2={p.neon2} />
      <rect x="275" y="115" width="55" height="53" fill={p.building} />
      <NeonSign x={277} y={105} w={51} h={10} text="NO LAW" color={p.neon2} />
      <Windows x={280} y={120} cols={4} rows={3} size={4} gap={5} c1={p.neon2} c2={p.neon1} />
      <rect x="340" y="118" width="55" height="50" fill={p.building} />
      <NeonSign x={342} y={108} w={51} h={10} text="VICE" color={p.neon1} />
      <Windows x={345} y={122} cols={4} rows={3} size={4} gap={5} c1={p.neon1} c2={p.neon2} />
      {/* Graffiti-like neon splashes */}
      <rect x="220" y="148" width="8" height="3" fill={p.neon1} opacity={0.15} />
      <rect x="290" y="145" width="6" height="6" fill={p.neon2} opacity={0.1} />
      <rect x="355" y="150" width="10" height="2" fill={p.neon1} opacity={0.12} />
      {/* Shady figures */}
      {[215,260,310,365,405].map((fx, i) => (
        <g key={`uf${i}`}>
          <rect x={fx} y={168} width="5" height="5" fill="#0a0418" opacity={0.5 + (i % 2) * 0.1} />
          <rect x={fx - 1} y={173} width="7" height="10" fill="#0a0418" opacity={0.4 + (i % 2) * 0.1} />
          <rect x={fx + 1} y={170} width="2" height="1" fill={i % 2 === 0 ? p.neon1 : p.neon2} opacity={0.45} />
        </g>
      ))}
      {/* Rats */}
      <rect x="250" y="186" width="4" height="2" fill="#0a0418" opacity={0.3} />
      <rect x="254" y="185" width="2" height="1" fill="#0a0418" opacity={0.2} />
      <rect x="380" y="188" width="3" height="2" fill="#0a0418" opacity={0.25} />
      {/* Smoke/steam */}
      <rect x="265" y="160" width="4" height="10" fill="#fff" opacity={0.03} />
      <rect x="335" y="158" width="4" height="12" fill="#fff" opacity={0.025} />
      {/* Broken sign */}
      <rect x="400" y="120" width="30" height="9" fill={p.neon2} opacity={0.06} />
      <rect x="400" y="120" width="30" height="9" fill="none" stroke={p.neon2} strokeWidth="0.5" strokeDasharray="3 2" />
      <text x="415" y="127" textAnchor="middle" fill={p.neon2} fontSize="5" fontFamily="monospace" opacity={0.35} shapeRendering="auto">BR?KEN</text>
    </g>
  );
}
