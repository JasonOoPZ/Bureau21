import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

export type PanelVariant = "default" | "raised" | "inset" | "accent" | "success" | "warning" | "danger";
export type PanelPadding = "none" | "sm" | "md" | "lg";

const VARIANT_CLASS: Record<PanelVariant, string> = {
  default: "",
  raised: "ui-panel--raised",
  inset: "ui-panel--inset",
  accent: "ui-panel--accent",
  success: "ui-panel--success",
  warning: "ui-panel--warning",
  danger: "ui-panel--danger",
};

const PADDING_CLASS: Record<PanelPadding, string> = {
  none: "",
  sm: "p-3",
  md: "p-4",
  lg: "p-5 sm:p-6",
};

interface PanelProps extends HTMLAttributes<HTMLElement> {
  as?: "section" | "div" | "article" | "aside" | "nav" | "header";
  variant?: PanelVariant;
  padding?: PanelPadding;
  /** Lights the top edge in the variant's tone. */
  glow?: boolean;
  children: ReactNode;
}

/** Glass surface used for in-game cards. Every colour comes from theme tokens. */
export function Panel({
  as: Tag = "section",
  variant = "default",
  padding = "md",
  glow = false,
  className,
  children,
  ...rest
}: PanelProps) {
  return (
    <Tag
      className={cx("ui-panel", VARIANT_CLASS[variant], glow && "ui-panel--glow", PADDING_CLASS[padding], className)}
      {...rest}
    >
      {children}
    </Tag>
  );
}
