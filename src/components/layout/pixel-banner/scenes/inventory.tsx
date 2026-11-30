import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function InventoryScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Gear locker room */}
      <rect x="240" y="95" width="160" height="97" fill={p.buildingDark} />
      <rect x="240" y="95" width="160" height="2" fill={p.neon1} opacity={0.3} />
      {/* Tall weapon racks — left */}
      <rect x="248" y="102" width="4" height="65" fill={p.building} />
      <rect x="256" y="102" width="4" height="65" fill={p.building} />
      {[110,122,134,146,158].map((wy, i) => (
        <g key={`wr${i}`}>
          <rect x={245} y={wy} width="18" height="2" fill={p.building} />
          <rect x={247} y={wy - 4} width={12 - i} height={4} fill={i % 2 === 0 ? p.neon1 : p.neon2} opacity={0.12 + i * 0.02} />
        </g>
      ))}
      {/* Large shelving units */}
      {[0,1,2].map((row) => (
        <g key={`sh${row}`}>
          <rect x={272} y={108 + row * 20} width="120" height="3" fill={p.building} />
          {[0,1,2,3,4,5].map((col) => {
            const ix = 276 + col * 19;
            const iy = 108 + row * 20 - 8 - (col % 3) * 3;
            return (
              <rect key={`it${row}-${col}`} x={ix} y={iy} width={8 + col % 2 * 4} height={8 + (col % 3) * 3} fill={(row + col) % 2 === 0 ? p.neon1 : p.neon2} opacity={0.1 + (col % 3) * 0.05} />
            );
          })}
        </g>
      ))}
      {/* Armor stand */}
      <rect x="355" y="110" width="12" height="12" fill={p.building} opacity={0.5} />
      <rect x="353" y="122" width="16" height="18" fill={p.building} opacity={0.4} />
      <rect x="357" y="112" width="4" height="4" fill={p.neon1} opacity={0.15} />
      <rect x="363" y="112" width="4" height="4" fill={p.neon2} opacity={0.12} />
      {/* Scanner hologram */}
      <rect x="310" y="172" width="30" height="16" fill={p.neon1} opacity={0.03} />
      <rect x="310" y="172" width="30" height="16" fill="none" stroke={p.neon1} strokeWidth="0.5" />
      <rect x="314" y="176" width="22" height="2" fill={p.neon1} opacity={0.25} />
      <rect x="314" y="182" width="16" height="2" fill={p.neon2} opacity={0.18} />
      <NeonSign x={272} y={95} w={96} h={10} text="GEAR" color={p.neon1} />
    </g>
  );
}
