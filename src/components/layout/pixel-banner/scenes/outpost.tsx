import { Windows, NeonSign, Searchlight } from "../parts";
import type { Pal } from "../types";

export function OutpostScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Remote outpost building */}
      <rect x="270" y="110" width="100" height="82" fill={p.buildingDark} />
      <rect x="270" y="110" width="100" height="2" fill={p.neon1} opacity={0.25} />
      {/* Communications tower */}
      <rect x="312" y="50" width="16" height="60" fill={p.building} />
      <rect x="304" y="50" width="32" height="4" fill={p.building} />
      <rect x="308" y="60" width="24" height="3" fill={p.building} />
      <rect x="312" y="70" width="16" height="3" fill={p.building} />
      <rect x="318" y="42" width="4" height="8" fill={p.neon1} opacity={0.6} />
      {/* Blinking light */}
      <rect x="319" y="44" width="2" height="2" fill={p.neon1} opacity={0.8} />
      {/* Signal waves */}
      <circle cx="320" cy="46" r="10" fill="none" stroke={p.neon1} strokeWidth="0.5" opacity={0.12} strokeDasharray="2 2" shapeRendering="auto" />
      <circle cx="320" cy="46" r="18" fill="none" stroke={p.neon1} strokeWidth="0.5" opacity={0.08} strokeDasharray="2 3" shapeRendering="auto" />
      <circle cx="320" cy="46" r="26" fill="none" stroke={p.neon1} strokeWidth="0.5" opacity={0.05} strokeDasharray="3 3" shapeRendering="auto" />
      {/* Windows */}
      <Windows x={280} y={118} cols={6} rows={5} size={4} gap={6} c1={p.neon1} c2={p.neon2} />
      {/* Barricades / defenses */}
      <rect x="235" y="170" width="35" height="12" fill={p.building} />
      <rect x="235" y="168" width="35" height="2" fill={p.neon1} opacity={0.2} />
      <rect x="242" y="165" width="4" height="3" fill={p.neon1} opacity={0.15} />
      <rect x="370" y="172" width="35" height="10" fill={p.building} />
      <rect x="370" y="170" width="35" height="2" fill={p.neon2} opacity={0.2} />
      <rect x="390" y="167" width="4" height="3" fill={p.neon2} opacity={0.15} />
      {/* Guard towers */}
      <rect x="240" y="135" width="16" height="33" fill={p.building} opacity={0.5} />
      <rect x="240" y="135" width="16" height="2" fill={p.neon1} opacity={0.2} />
      <rect x="384" y="138" width="16" height="30" fill={p.building} opacity={0.5} />
      <rect x="384" y="138" width="16" height="2" fill={p.neon2} opacity={0.2} />
      <Searchlight x={248} y={135} angle={15} color={p.neon1} length={50} />
      <Searchlight x={392} y={138} angle={-12} color={p.neon2} length={50} />
      <NeonSign x={280} y={104} w={80} h={10} text="OUTPOST" color={p.neon1} />
      {/* Fence */}
      {[250,260,380,390,400].map((fx, i) => (
        <rect key={`fn${i}`} x={fx} y={175} width="1" height="10" fill={p.neon1} opacity={0.1} />
      ))}
    </g>
  );
}
