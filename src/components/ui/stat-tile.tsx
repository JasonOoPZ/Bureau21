import type { ReactNode } from "react";
import { cx } from "./cx";

export type StatTone = "default" | "accent" | "success" | "warning" | "danger";

const VALUE_TONE: Record<StatTone, string> = {
  default: "text-ink",
  accent: "text-accent",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};

interface StatTileProps {
  label: ReactNode;
  value: ReactNode;
  tone?: StatTone;
  hint?: ReactNode;
  className?: string;
  valueClassName?: string;
}

/** Compact label/value readout. */
export function StatTile({ label, value, tone = "default", hint, className, valueClassName }: StatTileProps) {
  return (
    <div className={cx("ui-tile px-3 py-2", className)}>
      <p className="text-[11px] uppercase tracking-[0.14em] text-ink-faint">{label}</p>
      <p className={cx("mt-0.5 text-base font-semibold tabular-nums", VALUE_TONE[tone], valueClassName)}>{value}</p>
      {hint ? <p className="mt-0.5 text-[11px] text-ink-muted">{hint}</p> : null}
    </div>
  );
}
