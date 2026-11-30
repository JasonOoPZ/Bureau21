import type { ReactNode } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { cx } from "@/components/ui/cx";

export type Tab = "vault" | "transfer" | "loan" | "bond" | "wealth";

/** Sends a bank or wealth action; resolves to the response body, or null on error. */
export type BankAction = (action: string, extra?: Record<string, unknown>) => Promise<unknown>;

export interface WealthInvestmentData {
  id: string;
  name: string;
  amount: number;
  rate: number;
  days: number;
  createdAt: string;
  maturesAt: string;
  lastClaimedAt: string;
}

export const BOND_OPTIONS = [
  { days: 7,   rate: 1,     label: "7 Days",   tag: "Starter" },
  { days: 14,  rate: 2.25,  label: "14 Days",  tag: "Short" },
  { days: 30,  rate: 5,     label: "30 Days",  tag: "Standard" },
  { days: 45,  rate: 7.5,   label: "45 Days",  tag: "Extended" },
  { days: 60,  rate: 11,    label: "60 Days",  tag: "Premium" },
  { days: 90,  rate: 15,    label: "90 Days",  tag: "Elite" },
  { days: 180, rate: 20,    label: "180 Days", tag: "Veteran" },
  { days: 365, rate: 25,    label: "365 Days", tag: "Legendary" },
];

export const QUICK_AMOUNTS = [5000, 25000, 50000, 250000, 500000];

export const WEALTH_OPTIONS = [
  { days: 7,   rate: 2,    label: "7 Days",   tag: "Treasury Notes",       desc: "Government-backed short-term securities" },
  { days: 14,  rate: 5,    label: "14 Days",  tag: "Municipal Bonds",      desc: "Infrastructure & municipal development" },
  { days: 30,  rate: 13,   label: "30 Days",  tag: "Blue-Chip Real Estate", desc: "Prime commercial property fund" },
  { days: 45,  rate: 22,   label: "45 Days",  tag: "Private Credit",       desc: "Direct lending to enterprise borrowers" },
  { days: 60,  rate: 33,   label: "60 Days",  tag: "Hedge Fund LP",        desc: "Multi-strategy absolute return fund" },
  { days: 90,  rate: 55,   label: "90 Days",  tag: "Private Equity",       desc: "Leveraged buyout & growth equity" },
  { days: 180, rate: 125,  label: "180 Days", tag: "Venture Capital",      desc: "Early-stage tech & biotech portfolio" },
  { days: 365, rate: 275,  label: "365 Days", tag: "Sovereign Wealth Fund", desc: "Diversified sovereign-grade portfolio" },
];

export const WEALTH_QUICK_AMOUNTS = [500, 1000, 5000, 25000, 100000, 500000];

/**
 * Colour identity for each bank section. Semantic hues use theme tokens; the
 * decorative hues (violet, purple, orange, yellow, blue) keep their colour and
 * switch to a 700 shade under Daylight so they stay readable on white.
 * Every class is a literal so Tailwind keeps it.
 */
export type BankHue = "accent" | "warning" | "success" | "danger" | "violet" | "purple" | "orange" | "yellow" | "blue";

interface HueClasses {
  /** Text colour for headings, values and labels. */
  text: string;
  /** Soft background wash. */
  tint: string;
  border: string;
  /** Selected chip / card state. */
  selected: string;
  /** Solid call-to-action fill (white text, 700 shade for 4.5:1). */
  cta: string;
  /** Solid bar / indicator fill. */
  bar: string;
}

export const HUE: Record<BankHue, HueClasses> = {
  accent: {
    text: "text-accent",
    tint: "bg-accent/10",
    border: "border-accent/40",
    selected: "border-accent/70 bg-accent/20 text-accent",
    cta: "bg-cyan-700 text-white hover:bg-cyan-600",
    bar: "bg-accent",
  },
  warning: {
    text: "text-warning",
    tint: "bg-warning/10",
    border: "border-warning/40",
    selected: "border-warning/70 bg-warning/20 text-warning",
    cta: "bg-amber-700 text-white hover:bg-amber-600",
    bar: "bg-warning",
  },
  success: {
    text: "text-success",
    tint: "bg-success/10",
    border: "border-success/40",
    selected: "border-success/70 bg-success/20 text-success",
    cta: "bg-emerald-700 text-white hover:bg-emerald-600",
    bar: "bg-success",
  },
  danger: {
    text: "text-danger",
    tint: "bg-danger/10",
    border: "border-danger/40",
    selected: "border-danger/70 bg-danger/20 text-danger",
    cta: "bg-red-700 text-white hover:bg-red-600",
    bar: "bg-danger",
  },
  violet: {
    text: "text-violet-300 [[data-theme=light]_&]:text-violet-700",
    tint: "bg-violet-500/10",
    border: "border-violet-500/40",
    selected: "border-violet-500/70 bg-violet-500/20 text-violet-300 [[data-theme=light]_&]:text-violet-700",
    cta: "bg-violet-700 text-white hover:bg-violet-600",
    bar: "bg-violet-400",
  },
  purple: {
    text: "text-purple-300 [[data-theme=light]_&]:text-purple-700",
    tint: "bg-purple-500/10",
    border: "border-purple-500/40",
    selected: "border-purple-500/70 bg-purple-500/20 text-purple-300 [[data-theme=light]_&]:text-purple-700",
    cta: "bg-purple-700 text-white hover:bg-purple-600",
    bar: "bg-purple-400",
  },
  orange: {
    text: "text-orange-300 [[data-theme=light]_&]:text-orange-700",
    tint: "bg-orange-500/10",
    border: "border-orange-500/40",
    selected: "border-orange-500/70 bg-orange-500/20 text-orange-300 [[data-theme=light]_&]:text-orange-700",
    cta: "bg-orange-700 text-white hover:bg-orange-600",
    bar: "bg-orange-400",
  },
  yellow: {
    text: "text-yellow-300 [[data-theme=light]_&]:text-yellow-700",
    tint: "bg-yellow-500/10",
    border: "border-yellow-500/40",
    selected: "border-yellow-500/70 bg-yellow-500/20 text-yellow-300 [[data-theme=light]_&]:text-yellow-700",
    cta: "bg-yellow-700 text-white hover:bg-yellow-600",
    bar: "bg-yellow-500",
  },
  blue: {
    text: "text-blue-300 [[data-theme=light]_&]:text-blue-700",
    tint: "bg-blue-500/10",
    border: "border-blue-500/60",
    selected: "border-blue-500/70 bg-blue-500/20 text-blue-300 [[data-theme=light]_&]:text-blue-700",
    cta: "bg-blue-700 text-white hover:bg-blue-600",
    bar: "bg-blue-400",
  },
};

/** Small uppercase label used across the bank sections. */
export const LABEL = "text-[11px] font-bold uppercase tracking-widest";

const INPUT_CLASS =
  "min-h-[44px] w-full rounded-control border border-edge bg-surface-sunken px-4 py-2.5 text-base text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none sm:text-sm";

/** Formats an amount for a quick-pick chip, e.g. 25000 → "25K". */
export function compactAmount(q: number): string {
  if (q >= 1000000) return `${(q / 1000000).toFixed(0)}M`;
  if (q >= 1000) return `${(q / 1000).toFixed(0)}K`;
  return String(q);
}

interface QuickChipProps {
  active?: boolean;
  /** Action chip (e.g. "25%", "PAY ALL") shown in the hue rather than as a neutral pick. */
  tinted?: boolean;
  hue: BankHue;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

/** Quick-pick amount chip (44px target). */
export function QuickChip({ active = false, tinted = false, hue, onClick, disabled, className, children }: QuickChipProps) {
  let stateClass = "border-edge bg-surface-sunken/60 text-ink-muted hover:border-edge-strong hover:text-ink";
  if (active) stateClass = HUE[hue].selected;
  else if (tinted) stateClass = cx(HUE[hue].border, HUE[hue].tint, HUE[hue].text, "hover:border-edge-strong");
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={tinted ? undefined : active}
      className={cx(
        "min-h-[44px] rounded-control border px-3 text-xs font-bold tabular-nums transition-colors disabled:cursor-not-allowed",
        stateClass,
        className,
      )}
    >
      {children}
    </button>
  );
}

interface AmountInputProps {
  value: number;
  /** Receives the typed value, clamped to at least 1 (same rule for every bank input). */
  onValue: (value: number) => void;
  label: string;
  min: number;
  max?: number;
  placeholder?: string;
  className?: string;
}

/** Numeric amount field. */
export function AmountInput({ value, onValue, label, min, max, placeholder, className }: AmountInputProps) {
  return (
    <input
      type="number"
      aria-label={label}
      value={value}
      onChange={(e) => onValue(Math.max(1, Number(e.target.value)))}
      min={min}
      {...(max !== undefined ? { max } : {})}
      placeholder={placeholder}
      className={cx(INPUT_CLASS, "text-center font-mono", className)}
    />
  );
}

/** Text field with the bank input styling. */
export const TEXT_INPUT_CLASS = INPUT_CLASS;

interface CtaButtonProps {
  hue: BankHue;
  onClick: () => void;
  disabled: boolean;
  className?: string;
  children: ReactNode;
}

/** Full-width section action in the section's hue; a sub-line can follow as a block span. */
export function CtaButton({ hue, onClick, disabled, className, children }: CtaButtonProps) {
  return (
    <ActionButton
      variant="primary"
      block
      onClick={onClick}
      disabled={disabled}
      className={cx("flex-col gap-0.5 py-2.5 text-sm normal-case tracking-normal", HUE[hue].cta, className)}
    >
      {children}
    </ActionButton>
  );
}

interface SectionIntroProps {
  graphic: ReactNode;
  title: string;
  hue: BankHue;
  children: ReactNode;
}

/** Illustrated heading strip at the top of each tab. */
export function SectionIntro({ graphic, title, hue, children }: SectionIntroProps) {
  return (
    <div className={cx("mb-3 flex items-center gap-4 rounded-control border p-3", HUE[hue].tint, HUE[hue].border)}>
      {graphic}
      <div className="min-w-0">
        <h2 className={cx("text-base font-black uppercase tracking-wide", HUE[hue].text)}>{title}</h2>
        {children}
      </div>
    </div>
  );
}

interface SubPanelProps {
  hue: BankHue;
  className?: string;
  children: ReactNode;
}

/** Tinted inner block (deposit, withdraw, exchange…). */
export function SubPanel({ hue, className, children }: SubPanelProps) {
  return (
    <div className={cx("space-y-2.5 rounded-control border p-3", HUE[hue].tint, HUE[hue].border, className)}>
      {children}
    </div>
  );
}

/** Neutral sunken readout box. */
export const READOUT = "rounded-control border border-edge bg-surface-sunken/60";
