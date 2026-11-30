import { NeonSign } from "../parts";
import type { Pal } from "../types";

export function BoardsScene({ p }: { p: Pal }) {
  return (
    <g>
      {/* Mission board room */}
      <rect x="240" y="95" width="160" height="97" fill={p.buildingDark} />
      <rect x="240" y="95" width="160" height="2" fill={p.neon1} opacity={0.3} />
      {/* Large bulletin board */}
      <rect x="250" y="105" width="140" height="70" fill={p.building} opacity={0.3} />
      <rect x="250" y="105" width="140" height="70" fill="none" stroke={p.neon1} strokeWidth="0.5" />
      {/* Pinned notes — variety */}
      {[
        { x: 256, y: 110, w: 28, h: 18, c: "neon1" as const },
        { x: 290, y: 108, w: 32, h: 22, c: "neon2" as const },
        { x: 328, y: 110, w: 24, h: 20, c: "neon1" as const },
        { x: 358, y: 108, w: 22, h: 16, c: "neon2" as const },
        { x: 258, y: 134, w: 30, h: 16, c: "neon2" as const },
        { x: 294, y: 136, w: 26, h: 18, c: "neon1" as const },
        { x: 326, y: 134, w: 32, h: 16, c: "neon2" as const },
        { x: 362, y: 132, w: 20, h: 18, c: "neon1" as const },
        { x: 260, y: 156, w: 24, h: 14, c: "neon1" as const },
        { x: 290, y: 158, w: 28, h: 12, c: "neon2" as const },
        { x: 324, y: 156, w: 30, h: 14, c: "neon1" as const },
        { x: 360, y: 154, w: 22, h: 16, c: "neon2" as const },
      ].map((note, i) => {
        const c = note.c === "neon1" ? p.neon1 : p.neon2;
        return (
          <g key={`nt${i}`}>
            <rect x={note.x} y={note.y} width={note.w} height={note.h} fill={c} opacity={0.06} />
            <rect x={note.x} y={note.y} width={note.w} height={note.h} fill="none" stroke={c} strokeWidth="0.5" />
            <rect x={note.x + 3} y={note.y + 3} width={note.w - 8} height="2" fill={c} opacity={0.3} />
            {note.h > 14 && <rect x={note.x + 3} y={note.y + 8} width={note.w - 12} height="2" fill={c} opacity={0.2} />}
            <rect x={note.x + note.w / 2 - 1} y={note.y - 1} width="3" height="3" fill={c} opacity={0.5} />
          </g>
        );
      })}
      {/* Priority marker */}
      <rect x="290" y="108" width="3" height="3" fill={p.neon1} opacity={0.7} />
      <text x="297" y="106" fill={p.neon1} fontSize="4" fontFamily="monospace" opacity={0.35} shapeRendering="auto">!</text>
      <NeonSign x={272} y={95} w={96} h={10} text="BOARDS" color={p.neon1} />
      {/* Viewer */}
      <rect x="310" y="178" width="5" height="5" fill="#060610" opacity={0.4} />
      <rect x="309" y="183" width="7" height="6" fill="#060610" opacity={0.35} />
    </g>
  );
}
