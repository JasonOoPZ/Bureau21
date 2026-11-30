import { Windows, NeonSign, Searchlight, Antenna, SatDish } from "../parts";
import type { Pal } from "../types";

export function StationScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Massive central command tower */}
      <rect x="260" y="70" width="120" height="122" fill={p.buildingDark} />
      <rect x="260" y="70" width="120" height="2" fill={p.neon1} opacity={0.4} />
      <rect x="275" y="50" width="90" height="20" fill={p.building} />
      <rect x="295" y="35" width="50" height="15" fill={p.building} />
      <rect x="310" y="22" width="20" height="13" fill={p.building} />
      <rect x="317" y="14" width="6" height="8" fill={p.building} />
      <rect x="318" y="10" width="4" height="4" fill={p.neon1} opacity={0.8} />
      {/* Antenna array */}
      <Antenna x={285} y={38} color={p.neon1} />
      <Antenna x={350} y={38} color={p.neon2} />
      <SatDish x={300} y={28} color={p.neon1} />
      {/* Window grid on tower */}
      <Windows x={270} y={78} cols={10} rows={10} size={3} gap={6} c1={p.neon1} c2={p.neon2} />
      {/* Main screen */}
      <rect x="286" y="82" width="68" height="32" fill={p.neon1} opacity={0.04} />
      <rect x="286" y="82" width="68" height="32" fill="none" stroke={p.neon1} strokeWidth="1" opacity={0.5} />
      <rect x="290" y="88" width="60" height="2" fill={p.neon1} opacity={0.4} />
      <rect x="290" y="94" width="45" height="2" fill={p.neon2} opacity={0.3} />
      <rect x="290" y="100" width="55" height="2" fill={p.neon1} opacity={0.35} />
      <rect x="290" y="106" width="38" height="2" fill={p.neon2} opacity={0.25} />
      {/* Landing pads on sides */}
      <rect x="215" y="160" width="40" height="8" fill={p.building} />
      <rect x="215" y="158" width="40" height="2" fill={p.neon1} opacity={0.3} />
      <rect x="230" y="155" width="10" height="3" fill={p.neon1} opacity={0.15} />
      <rect x="385" y="158" width="40" height="10" fill={p.building} />
      <rect x="385" y="156" width="40" height="2" fill={p.neon2} opacity={0.3} />
      <rect x="400" y="153" width="10" height="3" fill={p.neon2} opacity={0.15} />
      {/* Neon signs */}
      <NeonSign x={268} y={125} w={48} h={10} text="NULL STN" color={p.neon1} />
      <NeonSign x={328} y={140} w={40} h={9} text="DOCKING" color={p.neon2} />
      {/* Searchlights */}
      <Searchlight x={320} y={14} angle={-20} color={p.neon1} length={90} />
      <Searchlight x={320} y={14} angle={25} color={p.neon2} length={85} />
      {/* Ship silhouettes */}
      <polygon points="220,145 230,140 240,145 238,148 222,148" fill={p.neon1} opacity={0.08} />
      <polygon points="395,142 405,137 415,142 413,146 397,146" fill={p.neon2} opacity={0.08} />
      {/* Connecting walkways */}
      <rect x="215" y="130" width="45" height="3" fill={p.building} opacity={0.6} />
      <rect x="380" y="128" width="45" height="3" fill={p.building} opacity={0.6} />
    </g>
  );
}
