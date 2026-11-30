import type { ReactNode } from "react";
import { cx } from "./cx";

type HeadingLevel = 1 | 2 | 3;
type HeaderTone = "default" | "accent" | "danger" | "warning";

interface SectionHeaderProps {
  title: ReactNode;
  /** Small uppercase label above the title. */
  eyebrow?: ReactNode;
  description?: ReactNode;
  /** Right-aligned slot, e.g. a link or a count. */
  action?: ReactNode;
  level?: HeadingLevel;
  id?: string;
  tone?: HeaderTone;
  className?: string;
}

const TITLE_CLASS: Record<HeadingLevel, string> = {
  1: "font-display text-2xl uppercase tracking-[0.06em] sm:text-3xl",
  2: "font-display text-[13px] uppercase tracking-[0.18em]",
  3: "text-[12px] font-semibold uppercase tracking-[0.16em]",
};

const TONE_CLASS: Record<HeaderTone, string> = {
  default: "text-ink",
  accent: "text-accent",
  danger: "text-danger",
  warning: "text-warning",
};

/** Heading row for a panel or page section, with optional eyebrow and action. */
export function SectionHeader({
  title,
  eyebrow,
  description,
  action,
  level = 2,
  id,
  tone = "default",
  className,
}: SectionHeaderProps) {
  const Heading = `h${level}` as const;
  return (
    <div className={cx("flex items-start justify-between gap-3", className)}>
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-ink-faint">{eyebrow}</p>
        ) : null}
        <Heading id={id} className={cx(TITLE_CLASS[level], TONE_CLASS[tone])}>
          {title}
        </Heading>
        {description ? <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0 text-[12px]">{action}</div> : null}
    </div>
  );
}
