import type { ReactNode } from "react";
import { actionButtonClass } from "@/components/ui/action-button";
import { cx } from "@/components/ui/cx";
import type { loadPilotForPlay } from "@/lib/pilot-sync";

/** The pilot row the character sheet renders (loaded with inventory). */
export type HousePilot = Awaited<ReturnType<typeof loadPilotForPlay>>;

export const TIER_COLORS: Record<number, string> = {
  1: "text-ink",
  2: "text-accent",
  3: "text-warning",
};

export const TYPE_ICONS: Record<string, string> = {
  weapon: "⚔",
  shield: "🛡",
  engine: "⚡",
};

/** Sovereigns keep their violet identity; the light theme gets a darker shade so it stays readable on white. */
export const SOVEREIGN_TEXT = "text-purple-300 [[data-theme=light]_&]:text-purple-700";

export type Tone = "default" | "accent" | "success" | "warning" | "danger" | "sovereign";

const TONE_TEXT: Record<Tone, string> = {
  default: "text-ink",
  accent: "text-accent",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  sovereign: SOVEREIGN_TEXT,
};

const BAR_FILL: Record<string, string> = {
  emerald: "bg-success",
  amber: "bg-warning",
  red: "bg-danger",
  cyan: "bg-accent",
};

export const SMALL_LINK = actionButtonClass({ variant: "secondary", size: "sm" });

export function StatBar({
  label,
  value,
  max,
  color = "cyan",
}: {
  label: string;
  value: number;
  max: number;
  color?: string;
}) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  const barColor = BAR_FILL[color] ?? BAR_FILL.cyan;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[12px]">
        <span className="text-ink-muted">{label}</span>
        <span className="font-mono tabular-nums text-ink">
          {value} / {max}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-sunken ring-1 ring-inset ring-edge">
        <div
          className={`h-2 rounded-full ${barColor} motion-safe:transition-all`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export interface StatEntry {
  label: string;
  value: ReactNode;
  tone?: Tone;
  className?: string;
}

/** Two-column label/value readout used by the stat panels. */
export function StatGrid({ entries, columns = 4 }: { entries: StatEntry[]; columns?: 2 | 4 }) {
  return (
    <div
      className={cx(
        "grid gap-x-6 gap-y-1.5 text-[12px]",
        columns === 4 ? "grid-cols-[1fr_auto] sm:grid-cols-[1fr_auto_1fr_auto]" : "grid-cols-2",
      )}
    >
      {entries.map(({ label, value, tone = "default", className }) => (
        <div key={label} className="contents">
          <span className="font-semibold text-ink-muted">{label}</span>
          <span className={cx("font-mono tabular-nums", TONE_TEXT[tone], className)}>{value}</span>
        </div>
      ))}
    </div>
  );
}
