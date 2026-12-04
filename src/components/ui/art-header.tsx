import Image from "next/image";
import type { ReactNode } from "react";
import { cx } from "./cx";

interface ArtHeaderProps {
  title: ReactNode;
  eyebrow?: ReactNode;
  description?: ReactNode;
  /** Extra content under the description, e.g. stat tiles or actions. */
  children?: ReactNode;
  className?: string;
  titleId?: string;
}

/**
 * Page header over a dimmed crop of the station-arrival landing art. The dim
 * level and the fade colour come from theme tokens, so text stays readable in
 * Daylight as well as the dark themes. The slow drift runs only when the OS
 * allows motion (see .ui-art-drift in globals.css).
 */
export function ArtHeader({ title, eyebrow, description, children, className, titleId }: ArtHeaderProps) {
  return (
    <header className={cx("ui-panel relative isolate overflow-hidden", className)}>
      <div aria-hidden="true" className="absolute inset-0 -z-20 overflow-hidden">
        <Image
          src="/game/station-header.webp"
          alt=""
          fill
          sizes="(min-width: 1280px) 1280px, 100vw"
          loading="eager"
          fetchPriority="high"
          className="ui-art-drift object-cover object-[72%_50%]"
          style={{ opacity: "var(--t-art-dim)" }}
        />
      </div>
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-r from-backdrop via-backdrop/75 to-backdrop/10"
      />
      <div className="relative px-4 py-5 sm:px-6 sm:py-7">
        {eyebrow ? (
          <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.24em] text-glow">
            <span aria-hidden="true" className="h-px w-6 bg-glow/70" />
            {eyebrow}
          </p>
        ) : null}
        <h1 id={titleId} className="font-display text-2xl uppercase leading-tight tracking-[0.04em] text-ink sm:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-ink-muted sm:text-sm">{description}</p>
        ) : null}
        {children ? <div className="mt-4">{children}</div> : null}
      </div>
    </header>
  );
}
