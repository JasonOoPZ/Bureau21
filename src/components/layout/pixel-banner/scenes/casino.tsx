import { NeonSign, Searchlight } from "../parts";
import type { Pal } from "../types";

export function CasinoScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Grand casino facade */}
      <rect x="210" y="85" width="220" height="107" fill={p.buildingDark} />
      <rect x="210" y="85" width="220" height="3" fill={p.neon1} opacity={0.5} />
      {/* Ornate entrance */}
      <rect x="285" y="150" width="70" height="42" fill={p.building} opacity={0.6} />
      <path d="M285 150 L320 130 L355 150" fill={p.neon1} opacity={0.08} />
      <rect x="290" y="155" width="60" height="2" fill={p.neon1} opacity={0.3} />
      {/* Card symbols */}
      <text x="252" y="115" fill={p.neon1} fontSize="10" fontFamily="monospace" opacity={0.3} shapeRendering="auto">♠</text>
      <text x="320" y="148" fill={p.neon2} fontSize="8" fontFamily="monospace" opacity={0.25} shapeRendering="auto">♦</text>
      <text x="388" y="115" fill={p.neon1} fontSize="10" fontFamily="monospace" opacity={0.3} shapeRendering="auto">♣</text>
      <text x="320" y="115" fill={p.neon2} fontSize="12" fontFamily="monospace" opacity={0.2} shapeRendering="auto">♥</text>
      {/* Slot machine row */}
      {[225,255,365,395].map((sx, i) => (
        <g key={`sl${i}`}>
          <rect x={sx} y={130} width={18} height={30} fill={p.building} />
          <rect x={sx} y={130} width={18} height={30} fill="none" stroke={i % 2 === 0 ? p.neon1 : p.neon2} strokeWidth="0.5" opacity={0.5} />
          <rect x={sx + 3} y={135} width={4} height={6} fill={p.neon1} opacity={0.3} />
          <rect x={sx + 9} y={135} width={4} height={6} fill={p.neon2} opacity={0.25} />
          <rect x={sx + 3} y={144} width={4} height={6} fill={p.neon2} opacity={0.2} />
          <rect x={sx + 9} y={144} width={4} height={6} fill={p.neon1} opacity={0.25} />
        </g>
      ))}
      {/* Roulette table glow */}
      <circle cx="320" cy="172" r="14" fill={p.neon1} opacity={0.05} shapeRendering="auto" />
      <circle cx="320" cy="172" r="14" fill="none" stroke={p.neon1} strokeWidth="1" opacity={0.2} shapeRendering="auto" />
      <circle cx="320" cy="172" r="8" fill="none" stroke={p.neon2} strokeWidth="0.5" opacity={0.15} shapeRendering="auto" />
      <rect x="318" y="170" width="4" height="4" fill={p.neon1} opacity={0.4} />
      {/* Neon signs — flashy */}
      <NeonSign x={230} y={87} w={80} h={12} text="CASINO" color={p.neon1} glow={0.18} />
      <NeonSign x={330} y={87} w={80} h={12} text="JACKPOT" color={p.neon2} glow={0.15} />
      <NeonSign x={275} y={102} w={90} h={10} text="HIGH STAKES" color={p.neon1} />
      {/* Marquee lights around entrance */}
      {[286,296,306,316,326,336,346,354].map((lx, i) => (
        <rect key={`ml${i}`} x={lx} y={148} width="3" height="3" fill={i % 2 === 0 ? p.neon1 : p.neon2} opacity={0.3 + (i % 3) * 0.1} />
      ))}
      {/* Dollar signs floating */}
      <text x="240" y="145" fill={p.neon2} fontSize="6" fontFamily="monospace" opacity={0.2} shapeRendering="auto">$</text>
      <text x="395" y="140" fill={p.neon1} fontSize="6" fontFamily="monospace" opacity={0.18} shapeRendering="auto">$</text>
      {/* Dice */}
      <rect x="210" y="170" width="10" height="10" fill={p.building} />
      <rect x="210" y="170" width="10" height="10" fill="none" stroke={p.neon2} strokeWidth="0.5" opacity={0.4} />
      <rect x="212" y="172" width="2" height="2" fill={p.neon2} opacity={0.4} />
      <rect x="216" y="176" width="2" height="2" fill={p.neon2} opacity={0.4} />
      <Searchlight x={320} y={85} angle={-20} color={p.neon1} length={70} />
      <Searchlight x={320} y={85} angle={20} color={p.neon2} length={70} />
    </g>
  );
}
