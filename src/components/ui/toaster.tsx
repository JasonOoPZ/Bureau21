"use client";

import { useEffect, useSyncExternalStore } from "react";

export type ToastTone = "gain" | "loss" | "info" | "levelup";

export interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

const TOAST_DURATION_MS = 3500;
const LEVEL_UP_DURATION_MS = 5000;
const MAX_VISIBLE_TOASTS = 4;

type Listener = () => void;

let toasts: readonly Toast[] = [];
let nextId = 1;
const listeners = new Set<Listener>();
const EMPTY: readonly Toast[] = [];

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function dismissToast(id: number): void {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

/** Show a short, auto-dismissing message in the shared toaster. */
export function toast(message: string, tone: ToastTone = "info"): number {
  const id = nextId++;
  toasts = [...toasts, { id, message, tone }].slice(-MAX_VISIBLE_TOASTS);
  emit();
  return id;
}

const TONE_CLASS: Record<ToastTone, string> = {
  gain: "border-success/60 bg-surface-raised text-success",
  loss: "border-danger/60 bg-surface-raised text-danger",
  info: "border-edge-strong bg-surface-raised text-ink",
  levelup:
    "border-warning/70 bg-surface-raised px-4 py-3 text-base font-bold uppercase tracking-[0.12em] text-warning shadow-[0_0_24px_rgba(251,191,36,0.35)]",
};

function ToastItem({ item }: { item: Toast }) {
  useEffect(() => {
    const duration = item.tone === "levelup" ? LEVEL_UP_DURATION_MS : TOAST_DURATION_MS;
    const timer = setTimeout(() => dismissToast(item.id), duration);
    return () => clearTimeout(timer);
  }, [item.id, item.tone]);

  return (
    <li
      className={`toast-enter pointer-events-auto flex items-center gap-3 rounded-control border px-3 py-2 text-sm shadow-lg backdrop-blur ${TONE_CLASS[item.tone]}`}
    >
      <span className="flex-1">{item.message}</span>
      <button
        type="button"
        onClick={() => dismissToast(item.id)}
        className="-my-2 -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-control opacity-70 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70"
      >
        <span aria-hidden="true">✕</span>
        <span className="sr-only">Dismiss</span>
      </button>
    </li>
  );
}

/**
 * Renders queued toasts. The live region is always mounted so screen readers
 * announce messages added later. Sits above the mobile tab bar.
 */
export function Toaster() {
  const items = useSyncExternalStore(subscribe, () => toasts, () => EMPTY);

  return (
    <>
      {/* Announce message text only, so the Dismiss buttons are not read out. */}
      <div role="status" aria-live="polite" className="sr-only">
        {items.map((item) => (
          <p key={item.id}>{item.message}</p>
        ))}
      </div>
      <div className="toaster pointer-events-none fixed inset-x-0 z-[60] flex justify-center px-4 lg:inset-x-auto lg:right-4">
        <ul className="flex w-full max-w-sm flex-col gap-2">
          {items.map((item) => (
            <ToastItem key={item.id} item={item} />
          ))}
        </ul>
      </div>
    </>
  );
}
