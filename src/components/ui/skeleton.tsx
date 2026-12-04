import { cx } from "./cx";

/** Placeholder block. The shimmer stops under reduced motion (globals.css). */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cx("ui-skeleton", className)} />;
}
