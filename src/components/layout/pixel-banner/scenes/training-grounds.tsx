import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function TrainingGroundsScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Open arena with walls */}
      <rect x="220" y="100" width="200" height="92" fill={p.buildingDark} />
      <rect x="220" y="100" width="200" height="3" fill={p.neon1} opacity={0.4} />
      {/* Arena floor markings */}
      <rect x="240" y="165" width="160" height="27" fill={p.building} opacity={0.3} />
      <circle cx="320" cy="175" r="20" fill="none" stroke={p.neon1} strokeWidth="1" opacity={0.15} shapeRendering="auto" />
      <circle cx="320" cy="175" r="10" fill="none" stroke={p.neon1} strokeWidth="0.5" opacity={0.1} shapeRendering="auto" />
      {/* Training dummies — detailed */}
      {[260,290,345,375].map((dx, i) => (
        <g key={`td${i}`}>
          <rect x={dx} y={145} width="8" height="8" fill={p.building} />
          <rect x={dx - 1} y={153} width="10" height="14" fill={p.building} />
          <rect x={dx - 4} y={155} width="6" height="3" fill={p.building} />
          <rect x={dx + 6} y={155} width="6" height="3" fill={p.building} />
          <rect x={dx - 1} y={167} width="4" height="8" fill={p.building} />
          <rect x={dx + 5} y={167} width="4" height="8" fill={p.building} />
          <rect x={dx + 2} y={156} width="4" height="4" fill={p.neon1} opacity={0.3} />
        </g>
      ))}
      {/* Combat target rings */}
      <circle cx="320" cy="140" r="14" fill="none" stroke={p.neon1} strokeWidth="1.5" opacity={0.3} shapeRendering="auto" />
      <circle cx="320" cy="140" r="8" fill="none" stroke={p.neon1} strokeWidth="1" opacity={0.4} shapeRendering="auto" />
      <circle cx="320" cy="140" r="3" fill={p.neon1} opacity={0.5} shapeRendering="auto" />
      {/* Weapon rack */}
      <rect x="225" y="108" width="4" height="50" fill={p.building} />
      <rect x="222" y="115" width="10" height="3" fill={p.neon1} opacity={0.2} />
      <rect x="222" y="125" width="10" height="3" fill={p.neon2} opacity={0.2} />
      <rect x="222" y="135" width="10" height="3" fill={p.neon1} opacity={0.2} />
      <rect x="222" y="145" width="10" height="3" fill={p.neon2} opacity={0.2} />
      {/* Score display */}
      <rect x="400" y="108" width="16" height="24" fill={p.neon1} opacity={0.04} />
      <rect x="400" y="108" width="16" height="24" fill="none" stroke={p.neon1} strokeWidth="0.5" />
      <text x="408" y="118" textAnchor="middle" fill={p.neon1} fontSize="5" fontFamily="monospace" opacity={0.5} shapeRendering="auto">HIT</text>
      <text x="408" y="127" textAnchor="middle" fill={p.neon1} fontSize="7" fontFamily="monospace" fontWeight="bold" opacity={0.6} shapeRendering="auto">97</text>
      <NeonSign x={262} y={102} w={116} h={10} text="TRAINING" color={p.neon1} />
      {/* Sparring fighter silhouettes */}
      <rect x="305" y="155" width="6" height="6" fill="#0c0204" opacity={0.5} />
      <rect x="304" y="161" width="8" height="10" fill="#0c0204" opacity={0.4} />
      <rect x="327" y="153" width="6" height="6" fill="#0c0204" opacity={0.5} />
      <rect x="326" y="159" width="8" height="12" fill="#0c0204" opacity={0.4} />
    </g>
  );
}
