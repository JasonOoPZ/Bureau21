import type { ButtonHTMLAttributes, MouseEvent, ReactNode } from "react";
import { cx } from "./cx";

export type ActionVariant = "primary" | "secondary" | "danger";

// Literal class names so Tailwind keeps the layered .ui-btn rules.
const VARIANT_CLASS: Record<ActionVariant, string> = {
  primary: "ui-btn--primary",
  secondary: "ui-btn--secondary",
  danger: "ui-btn--danger",
};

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
  return cx("ui-btn", VARIANT_CLASS[variant], size === "sm" && "ui-btn--sm", block && "ui-btn--block", className);
}

interface ActionButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    Omit<ActionClassOptions, "className"> {
  loading?: boolean;
  /** Text shown while loading; defaults to the children. */
  loadingLabel?: ReactNode;
  children: ReactNode;
}

/**
 * Button with a 44px minimum target. While loading it stays focusable
 * (aria-disabled rather than disabled, so keyboard focus is not dropped) but
 * ignores presses, including form submission. It attaches a click handler,
 * so render it from client components; server components use
 * actionButtonClass() on a Link instead.
 */
export function ActionButton({
  variant = "secondary",
  size = "md",
  block = false,
  loading = false,
  loadingLabel,
  disabled,
  className,
  type = "button",
  onClick,
  children,
  ...rest
}: ActionButtonProps) {
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    if (loading) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  }

  return (
    <button
      type={type}
      disabled={disabled}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      onClick={handleClick}
      className={actionButtonClass({ variant, size, block, className })}
      {...rest}
    >
      {loading ? <span aria-hidden="true" className="ui-spinner" /> : null}
      {loading && loadingLabel ? loadingLabel : children}
    </button>
  );
}
