import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function InfoBrokerScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Dark surveillance room */}
      <rect x="230" y="95" width="180" height="97" fill={p.buildingDark} />
      {/* Wall of monitors — 3x4 grid */}
      {[0,1,2,3].map((col) => (
        [0,1,2].map((row) => {
          const mx = 245 + col * 38;
          const my = 102 + row * 24;
          const c = (col + row) % 2 === 0 ? p.neon1 : p.neon2;
          return (
            <g key={`mon${col}-${row}`}>
              <rect x={mx} y={my} width="30" height="18" fill={c} opacity={0.04} />
              <rect x={mx} y={my} width="30" height="18" fill="none" stroke={c} strokeWidth="0.5" />
              <rect x={mx + 2} y={my + 3} width={20 - row * 3} height="2" fill={c} opacity={0.35 - row * 0.06} />
              <rect x={mx + 2} y={my + 8} width={16 - col * 2} height="2" fill={c} opacity={0.25 - row * 0.04} />
              <rect x={mx + 2} y={my + 13} width={22 - (col + row) * 2} height="2" fill={c} opacity={0.2} />
            </g>
          );
        })
      ))}
      {/* Broker figure — hooded */}
      <rect x="316" y="168" width="8" height="8" fill="#06040c" />
      <rect x="314" y="176" width="12" height="14" fill="#06040c" />
      <path d="M312 168 L320 160 L328 168" fill="#06040c" />
      <rect x="318" y="171" width="3" height="2" fill={p.neon1} opacity={0.6} />
      {/* Holographic data streams */}
      {[250,270,290,350,370,390].map((dx, i) => (
        <g key={`ds${i}`}>
          <rect x={dx} y={170 + (i % 3) * 2} width="1" height={6 + i * 2} fill={i % 2 === 0 ? p.neon1 : p.neon2} opacity={0.15} />
        </g>
      ))}
      {/* Encrypted symbols */}
      <text x="250" y="98" fill={p.neon1} fontSize="4" fontFamily="monospace" opacity={0.2} shapeRendering="auto">01101001</text>
      <text x="350" y="98" fill={p.neon2} fontSize="4" fontFamily="monospace" opacity={0.15} shapeRendering="auto">DECRYPT</text>
      <NeonSign x={270} y={92} w={100} h={10} text="INFO BROKER" color={p.neon1} />
    </g>
  );
}
