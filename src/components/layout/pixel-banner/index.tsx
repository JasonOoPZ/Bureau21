/* Synthwave pixel-art hero banners, shared across all pages. Each scene's
   centre art lives in ./scenes; the shared skyline layers in ./parts. */
import { PALETTES } from "./palettes";
import { Atmosphere, FarCity, Ground, MidCity, Stars } from "./parts";
import { SceneDetails } from "./scene-details";
import type { Scene } from "./types";

export type { Scene } from "./types";

interface PixelBannerProps {
  scene: Scene;
  title: string;
  subtitle?: string;
  accentColor?: string;
  children?: React.ReactNode;
}

/* ── Main Component ──────────────────────────────────── */
export function PixelBanner({ scene, title, subtitle, accentColor, children }: PixelBannerProps) {
  const p = PALETTES[scene] ?? PALETTES["station"];
  const borderColor = accentColor ?? p.accent;
  const variant = scene.length;

  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-panel" style={{ borderWidth: 1, borderStyle: "solid", borderColor: `${borderColor}40` }}>
        <svg viewBox="0 0 640 220" className="w-full h-auto block" shapeRendering="crispEdges">
          <defs>
            <linearGradient id={`sky-${scene}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={p.sky1}/>
              <stop offset="30%" stopColor={p.sky2}/>
              <stop offset="65%" stopColor={p.sky3}/>
              <stop offset="100%" stopColor={p.sky2}/>
            </linearGradient>
            <linearGradient id={`glow-${scene}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={p.neon1} stopOpacity="0"/>
              <stop offset="100%" stopColor={p.neon1} stopOpacity="0.05"/>
            </linearGradient>
            <clipPath id={`sun-${scene}`}>
              <circle cx="320" cy="170" r="60"/>
            </clipPath>
          </defs>

          {/* Sky */}
          <rect width="640" height="220" fill={`url(#sky-${scene})`}/>

          {/* Stars */}
          <Stars p={p} />

          {/* Sun / horizon glow */}
          <g clipPath={`url(#sun-${scene})`}>
            {[0,1,2,3,4,5,6,7,8,9].map((i) => (
              <rect key={`sr${i}`} x="260" y={110 + i * 7} width="120" height={6 - i * 0.4} fill={p.sun} opacity={0.7 - i * 0.065} />
            ))}
          </g>

          {/* Atmosphere */}
          <Atmosphere p={p} />

          {/* City glow from below */}
          <rect width="640" height="220" fill={`url(#glow-${scene})`}/>

          {/* Far city */}
          <FarCity p={p} />

          {/* Mid city */}
          <MidCity p={p} />

          {/* Scene-specific focal elements */}
          <SceneDetails scene={scene} p={p} />

          {/* Ground */}
          <Ground p={p} />
        </svg>

        {/* Text overlay */}
        {/* Art overlay: the scene is painted dark in every theme, so the caption
            keeps the dark-theme ink (.ui-on-art) even in Daylight. */}
        <div className="ui-on-art absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-5 pb-3.5 pt-10">
          <div className="flex items-end justify-between">
            <div>
              <h1 className="text-lg sm:text-xl font-black uppercase tracking-[0.15em] drop-shadow-lg" style={{ color: `${borderColor}cc`, textShadow: `0 0 16px ${borderColor}55` }}>{title}</h1>
              {subtitle && <p className="mt-0.5 text-[11px] text-ink-muted">{subtitle}</p>}
            </div>
            {children && <div className="hidden sm:block text-right">{children}</div>}
          </div>
        </div>
      </div>
      {/* Mobile slot for children */}
      {children && (
        <div className="sm:hidden flex items-center justify-between rounded-control bg-surface px-4 py-2.5 text-ink" style={{ borderWidth: 1, borderStyle: "solid", borderColor: `${borderColor}30` }}>
          {children}
        </div>
      )}
    </div>
  );
}
