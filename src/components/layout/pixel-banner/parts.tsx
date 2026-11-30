import type { Pal } from "./types";

/* ── Window grid helper ───────────────────────────────── */
export function Windows({ x, y, cols, rows, size, gap, c1, c2 }: { x: number; y: number; cols: number; rows: number; size: number; gap: number; c1: string; c2: string }) {
  const rects = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const fill = (r + c) % 3 === 0 ? c2 : c1;
      const op = 0.2 + Math.abs(Math.sin((r * cols + c) * 2.7)) * 0.4;
      rects.push(<rect key={`${r}-${c}`} x={x + c * (size + gap)} y={y + r * (size + gap)} width={size} height={size} fill={fill} opacity={op} />);
    }
  }
  return <>{rects}</>;
}

/* ── Neon sign helper ─────────────────────────────────── */
export function NeonSign({ x, y, w, h, text, color, glow }: { x: number; y: number; w: number; h: number; text: string; color: string; glow?: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={color} opacity={glow ?? 0.12} rx="1" />
      <rect x={x} y={y} width={w} height={h} fill="none" stroke={color} strokeWidth="1" opacity={0.7} rx="1" />
      <text x={x + w / 2} y={y + h - 3} textAnchor="middle" fill={color} fontSize={Math.min(h - 2, 7)} fontFamily="monospace" fontWeight="bold" opacity={0.95} shapeRendering="auto">{text}</text>
      {/* Glow bleed */}
      <rect x={x - 2} y={y + h} width={w + 4} height={4} fill={color} opacity={0.06} />
    </g>
  );
}

/* ── Searchlight beam ─────────────────────────────────── */
export function Searchlight({ x, y, angle, color, length }: { x: number; y: number; angle: number; color: string; length?: number }) {
  const len = length ?? 80;
  const rad = (angle * Math.PI) / 180;
  const x2 = x + Math.sin(rad) * len;
  const y2 = y - Math.cos(rad) * len;
  const spread = 12;
  const x3 = x + Math.sin(rad + 0.15) * len;
  const y3 = y - Math.cos(rad + 0.15) * len;
  return (
    <g>
      <polygon points={`${x},${y} ${x2 - spread},${y2} ${x3 + spread},${y3}`} fill={color} opacity={0.04} />
      <line x1={x} y1={y} x2={(x2 + x3) / 2} y2={(y2 + y3) / 2} stroke={color} strokeWidth="1" opacity={0.08} shapeRendering="auto" />
    </g>
  );
}

/* ── Antenna/rooftop detail ────────────────────────────── */
export function Antenna({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g>
      <rect x={x} y={y} width="2" height="12" fill={color} opacity={0.4} />
      <rect x={x - 3} y={y} width="8" height="2" fill={color} opacity={0.3} />
      <rect x={x} y={y - 2} width="2" height="2" fill={color} opacity={0.7} />
    </g>
  );
}

export function SatDish({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g>
      <path d={`M${x} ${y + 6} Q${x + 5} ${y - 2} ${x + 10} ${y + 6}`} fill="none" stroke={color} strokeWidth="1.5" opacity={0.35} shapeRendering="auto" />
      <rect x={x + 4} y={y + 4} width="2" height="6" fill={color} opacity={0.3} />
    </g>
  );
}

/* ── Building block helper ─────────────────────────────── */
export function Building({ x, y, w, h, color, windowColor1, windowColor2, windowCols, windowRows, windowSize, rooftop, neonSign, neonColor }: {
  x: number; y: number; w: number; h: number; color: string;
  windowColor1?: string; windowColor2?: string; windowCols?: number; windowRows?: number; windowSize?: number;
  rooftop?: "antenna" | "dish" | "tower" | "none"; neonSign?: string; neonColor?: string;
}) {
  const wc = windowCols ?? Math.floor(w / 8);
  const wr = windowRows ?? Math.floor(h / 10);
  const ws = windowSize ?? 3;
  const wg = Math.max(2, Math.floor((w - wc * ws) / (wc + 1)));
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={color} />
      {/* Top edge highlight */}
      <rect x={x} y={y} width={w} height="1" fill="#fff" opacity={0.04} />
      {/* Windows */}
      {windowColor1 && <Windows x={x + wg} y={y + 4} cols={wc} rows={wr} size={ws} gap={wg} c1={windowColor1} c2={windowColor2 ?? windowColor1} />}
      {/* Rooftop */}
      {rooftop === "antenna" && <Antenna x={x + w / 2} y={y - 12} color={windowColor1 ?? "#fff"} />}
      {rooftop === "dish" && <SatDish x={x + w / 2 - 5} y={y - 10} color={windowColor1 ?? "#fff"} />}
      {rooftop === "tower" && (
        <g>
          <rect x={x + w / 2 - 4} y={y - 18} width="8" height="18" fill={color} />
          <rect x={x + w / 2 - 1} y={y - 22} width="2" height="4" fill={windowColor1 ?? "#fff"} opacity={0.6} />
        </g>
      )}
      {/* Neon sign on building */}
      {neonSign && <NeonSign x={x + 3} y={y + h * 0.3} w={w - 6} h={10} text={neonSign} color={neonColor ?? windowColor1 ?? "#fff"} />}
    </g>
  );
}

/* ── Atmosphere: nebula glow / haze layers ─────────────── */
export function Atmosphere({ p }: { p: Pal }) {
  return (
    <g>
      {/* Nebula clouds */}
      <ellipse cx="120" cy="50" rx="80" ry="30" fill={p.neon1} opacity={0.025} shapeRendering="auto" />
      <ellipse cx="500" cy="40" rx="100" ry="25" fill={p.neon2} opacity={0.02} shapeRendering="auto" />
      <ellipse cx="320" cy="80" rx="60" ry="20" fill={p.sun} opacity={0.015} shapeRendering="auto" />
      {/* Horizon haze lines */}
      <rect x="0" y="130" width="640" height="2" fill={p.sky3} opacity={0.4} />
      <rect x="0" y="134" width="640" height="1" fill={p.neon1} opacity={0.06} />
      <rect x="50" y="140" width="540" height="2" fill={p.sky3} opacity={0.25} />
      <rect x="0" y="148" width="640" height="1" fill={p.neon2} opacity={0.04} />
      {/* Light pollution glow from below */}
      <rect x="0" y="180" width="640" height="40" fill={p.neon1} opacity={0.02} />
      <rect x="200" y="175" width="240" height="45" fill={p.neon2} opacity={0.015} />
    </g>
  );
}

/* ── Dense starfield ───────────────────────────────────── */
export function Stars({ p }: { p: Pal }) {
  return (
    <g>
      {/* Layer 1 — bright stars */}
      <rect x="15" y="8" width="2" height="2" fill="#fff" opacity={0.7} />
      <rect x="52" y="22" width="2" height="2" fill="#fff" opacity={0.6} />
      <rect x="95" y="5" width="2" height="2" fill="#fff" opacity={0.8} />
      <rect x="130" y="35" width="2" height="2" fill="#fff" opacity={0.5} />
      <rect x="188" y="12" width="2" height="2" fill="#fff" opacity={0.7} />
      <rect x="235" y="28" width="2" height="2" fill="#fff" opacity={0.6} />
      <rect x="278" y="8" width="2" height="2" fill="#fff" opacity={0.7} />
      <rect x="362" y="15" width="2" height="2" fill="#fff" opacity={0.65} />
      <rect x="410" y="5" width="2" height="2" fill="#fff" opacity={0.8} />
      <rect x="458" y="30" width="2" height="2" fill="#fff" opacity={0.55} />
      <rect x="508" y="10" width="2" height="2" fill="#fff" opacity={0.75} />
      <rect x="555" y="25" width="2" height="2" fill="#fff" opacity={0.6} />
      <rect x="595" y="8" width="2" height="2" fill="#fff" opacity={0.7} />
      <rect x="625" y="18" width="2" height="2" fill="#fff" opacity={0.5} />
      {/* Layer 2 — colored stars */}
      <rect x="38" y="42" width="1" height="1" fill={p.neon1} opacity={0.4} />
      <rect x="108" y="18" width="1" height="1" fill={p.neon2} opacity={0.4} />
      <rect x="162" y="48" width="1" height="1" fill={p.neon1} opacity={0.35} />
      <rect x="210" y="8" width="1" height="1" fill={p.neon2} opacity={0.45} />
      <rect x="305" y="38" width="1" height="1" fill={p.neon1} opacity={0.35} />
      <rect x="388" y="42" width="1" height="1" fill={p.neon2} opacity={0.3} />
      <rect x="432" y="20" width="1" height="1" fill={p.neon1} opacity={0.4} />
      <rect x="485" y="45" width="1" height="1" fill={p.neon2} opacity={0.35} />
      <rect x="538" y="15" width="1" height="1" fill={p.neon1} opacity={0.4} />
      <rect x="580" y="40" width="1" height="1" fill={p.neon2} opacity={0.35} />
      {/* Layer 3 — tiny faint dots */}
      <rect x="22" y="55" width="1" height="1" fill="#fff" opacity={0.25} />
      <rect x="75" y="48" width="1" height="1" fill="#fff" opacity={0.2} />
      <rect x="145" y="58" width="1" height="1" fill="#fff" opacity={0.22} />
      <rect x="248" y="52" width="1" height="1" fill="#fff" opacity={0.2} />
      <rect x="340" y="48" width="1" height="1" fill="#fff" opacity={0.25} />
      <rect x="470" y="55" width="1" height="1" fill="#fff" opacity={0.2} />
      <rect x="560" y="50" width="1" height="1" fill="#fff" opacity={0.22} />
      <rect x="610" y="45" width="1" height="1" fill="#fff" opacity={0.18} />
      {/* Cross-sparkle star */}
      <rect x="330" y="3" width="6" height="1" fill="#fff" opacity={0.9} />
      <rect x="332" y="1" width="2" height="6" fill="#fff" opacity={0.9} />
      <rect x="331" y="2" width="4" height="4" fill="#fff" opacity={0.15} />
      {/* Second sparkle */}
      <rect x="88" y="12" width="4" height="1" fill={p.neon1} opacity={0.5} />
      <rect x="89" y="11" width="2" height="4" fill={p.neon1} opacity={0.5} />
    </g>
  );
}

/* ── Layered cityscape background (far) ────────────────── */
export function FarCity({ p }: { p: Pal }) {
  return (
    <g>
      {/* Far distant silhouettes - very dark, minimal detail */}
      <rect x="0" y="108" width="32" height="112" fill={p.building} opacity={0.5} />
      <rect x="35" y="98" width="25" height="122" fill={p.building} opacity={0.45} />
      <rect x="65" y="105" width="20" height="115" fill={p.building} opacity={0.5} />
      <rect x="90" y="95" width="30" height="125" fill={p.building} opacity={0.45} />
      <rect x="125" y="102" width="22" height="118" fill={p.building} opacity={0.5} />
      <rect x="150" y="112" width="18" height="108" fill={p.building} opacity={0.45} />
      {/* Right side */}
      <rect x="465" y="100" width="25" height="120" fill={p.building} opacity={0.45} />
      <rect x="495" y="108" width="30" height="112" fill={p.building} opacity={0.5} />
      <rect x="530" y="95" width="22" height="125" fill={p.building} opacity={0.45} />
      <rect x="555" y="105" width="28" height="115" fill={p.building} opacity={0.5} />
      <rect x="588" y="110" width="22" height="110" fill={p.building} opacity={0.45} />
      <rect x="615" y="102" width="25" height="118" fill={p.building} opacity={0.5} />
      {/* Distant window twinkles */}
      {[18,48,78,100,135,478,508,542,568,598,625].map((wx, i) => (
        <rect key={`fw${i}`} x={wx} y={110 + (i * 7) % 20} width="2" height="2" fill={i % 2 === 0 ? p.neon1 : p.neon2} opacity={0.15 + (i % 3) * 0.08} />
      ))}
    </g>
  );
}

/* ── Layered cityscape background (mid) ────────────────── */
export function MidCity({ p }: { p: Pal }) {
  return (
    <g>
      {/* Left cluster */}
      <Building x={-5} y={125} w={50} h={95} color={p.buildingDark} windowColor1={p.neon1} windowColor2={p.neon2} windowCols={4} windowRows={6} windowSize={3} rooftop="antenna" />
      <Building x={50} y={115} w={40} h={105} color={p.building} windowColor1={p.neon2} windowColor2={p.neon1} windowCols={3} windowRows={7} windowSize={3} rooftop="dish" />
      <Building x={95} y={108} w={35} h={112} color={p.buildingDark} windowColor1={p.neon1} windowColor2={p.neon2} windowCols={3} windowRows={8} windowSize={3} rooftop="tower" />
      <Building x={135} y={120} w={30} h={100} color={p.building} windowColor1={p.neon2} windowCols={2} windowRows={6} windowSize={3} />
      <Building x={168} y={112} w={38} h={108} color={p.buildingDark} windowColor1={p.neon1} windowColor2={p.neon2} windowCols={3} windowRows={7} windowSize={3} rooftop="antenna" />
      {/* Right cluster */}
      <Building x={435} y={118} w={35} h={102} color={p.building} windowColor1={p.neon1} windowColor2={p.neon2} windowCols={3} windowRows={7} windowSize={3} rooftop="dish" />
      <Building x={475} y={110} w={40} h={110} color={p.buildingDark} windowColor1={p.neon2} windowColor2={p.neon1} windowCols={3} windowRows={8} windowSize={3} rooftop="antenna" />
      <Building x={520} y={105} w={35} h={115} color={p.building} windowColor1={p.neon1} windowCols={3} windowRows={8} windowSize={3} rooftop="tower" />
      <Building x={560} y={115} w={30} h={105} color={p.buildingDark} windowColor1={p.neon2} windowColor2={p.neon1} windowCols={2} windowRows={7} windowSize={3} />
      <Building x={595} y={108} w={45} h={112} color={p.building} windowColor1={p.neon1} windowColor2={p.neon2} windowCols={4} windowRows={8} windowSize={3} rooftop="antenna" />
      {/* Neon signs on mid buildings */}
      <NeonSign x={55} y={135} w={30} h={9} text="NEON" color={p.neon1} />
      <NeonSign x={480} y={132} w={32} h={9} text="24HR" color={p.neon2} />
      {/* Rooftop lights */}
      {[10,70,110,150,450,500,540,580,620].map((lx, i) => (
        <rect key={`rl${i}`} x={lx} y={[125,115,108,120,118,110,105,115,108][i] - 2} width="3" height="2" fill={i % 2 === 0 ? p.neon1 : p.neon2} opacity={0.35} />
      ))}
    </g>
  );
}

/* ── Ground / street details ───────────────────────────── */
export function Ground({ p }: { p: Pal }) {
  return (
    <g>
      <rect x="0" y="192" width="640" height="28" fill={p.buildingDark} />
      <rect x="0" y="192" width="640" height="2" fill={p.accent} opacity={0.2} />
      <rect x="0" y="193" width="640" height="1" fill={p.neon1} opacity={0.06} />
      {/* Street markings */}
      <rect x="30" y="198" width="20" height="2" fill={p.neon1} opacity={0.04} />
      <rect x="100" y="198" width="20" height="2" fill={p.neon1} opacity={0.04} />
      <rect x="200" y="198" width="20" height="2" fill={p.neon1} opacity={0.04} />
      <rect x="320" y="198" width="20" height="2" fill={p.neon1} opacity={0.04} />
      <rect x="440" y="198" width="20" height="2" fill={p.neon1} opacity={0.04} />
      <rect x="540" y="198" width="20" height="2" fill={p.neon1} opacity={0.04} />
      {/* Puddle reflections */}
      <rect x="60" y="200" width="30" height="4" fill={p.neon1} opacity={0.02} />
      <rect x="350" y="202" width="40" height="3" fill={p.neon2} opacity={0.02} />
      <rect x="500" y="200" width="25" height="4" fill={p.neon1} opacity={0.02} />
    </g>
  );
}
