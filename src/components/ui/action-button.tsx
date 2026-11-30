import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

export type ActionVariant = "primary" | "secondary" | "danger";

interface ActionClassOptions {
  variant?: ActionVariant;
  size?: "md" | "sm";
  block?: boolean;
  className?: string;
}

/** Class string for anything that should look like an ActionButton, e.g. a Link. */
export function actionButtonClass({
  variant = "secondary",
  size = "md",
  block = false,
  className,
}: ActionClassOptions = {}): string {
  return cx("ui-btn", `ui-btn--${variant}`, size === "sm" && "ui-btn--sm", block && "ui-btn--block", className);
}

interface ActionButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    Omit<ActionClassOptions, "className"> {
  loading?: boolean;
  /** Text shown while loading; defaults to the children. */
  loadingLabel?: ReactNode;
  children: ReactNode;
}

/** Button with a 44px minimum target and a busy state that blocks repeat presses. */
export function ActionButton({
  variant = "secondary",
  size = "md",
  block = false,
  loading = false,
  loadingLabel,
  disabled,
  className,
  type = "button",
  children,
  ...rest
}: ActionButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={actionButtonClass({ variant, size, block, className })}
      {...rest}
    >
      {loading ? <span aria-hidden="true" className="ui-spinner" /> : null}
      {loading && loadingLabel ? loadingLabel : children}
    </button>
  );
}
