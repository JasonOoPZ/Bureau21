import { NeonSign, Antenna, SatDish } from "../parts";
import type { Pal } from "../types";

export function ChatScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Communications hub */}
      <rect x="240" y="95" width="160" height="97" fill={p.buildingDark} />
      <rect x="240" y="95" width="160" height="2" fill={p.neon1} opacity={0.3} />
      {/* Antenna arrays on roof */}
      <rect x="290" y="60" width="4" height="35" fill={p.building} />
      <rect x="346" y="65" width="4" height="30" fill={p.building} />
      {/* Satellite dishes */}
      <SatDish x={275} y={55} color={p.neon1} />
      <SatDish x={340} y={60} color={p.neon2} />
      <Antenna x={310} y={52} color={p.neon1} />
      {/* Signal waves */}
      <circle cx="292" cy="62" r="12" fill="none" stroke={p.neon1} strokeWidth="0.5" opacity={0.15} strokeDasharray="2 2" shapeRendering="auto" />
      <circle cx="292" cy="62" r="20" fill="none" stroke={p.neon1} strokeWidth="0.5" opacity={0.1} strokeDasharray="2 3" shapeRendering="auto" />
      <circle cx="292" cy="62" r="28" fill="none" stroke={p.neon1} strokeWidth="0.5" opacity={0.06} strokeDasharray="3 3" shapeRendering="auto" />
      {/* Radio/comm panels */}
      {[0,1,2].map((row) => (
        [0,1].map((col) => {
          const px = 252 + col * 72;
          const py = 108 + row * 22;
          const c = (row + col) % 2 === 0 ? p.neon1 : p.neon2;
          return (
            <g key={`cp${row}-${col}`}>
              <rect x={px} y={py} width="55" height="16" fill={c} opacity={0.04} />
              <rect x={px} y={py} width="55" height="16" fill="none" stroke={c} strokeWidth="0.5" />
              <rect x={px + 4} y={py + 4} width={35 - row * 5} height="2" fill={c} opacity={0.3 - row * 0.05} />
              <rect x={px + 4} y={py + 9} width={25 - col * 5} height="2" fill={c} opacity={0.2 - row * 0.03} />
            </g>
          );
        })
      ))}
      {/* Waveform display */}
      <rect x="268" y="175" width="104" height="12" fill={p.neon1} opacity={0.03} />
      <rect x="268" y="175" width="104" height="12" fill="none" stroke={p.neon1} strokeWidth="0.5" />
      {[272,280,288,296,304,312,320,328,336,344,352,360].map((wx, i) => (
        <rect key={`wf${i}`} x={wx} y={180 - (i % 4) * 2} width="3" height={2 + (i % 4) * 2} fill={p.neon1} opacity={0.2 + (i % 3) * 0.05} />
      ))}
      <NeonSign x={272} y={95} w={96} h={10} text="COMMS" color={p.neon1} />
    </g>
  );
}
