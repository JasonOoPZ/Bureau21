"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface PilotPreview {
  callsign: string;
  level: number;
  xp: number;
  kills: number;
  sector: string;
  characterSlug: string;
  bounty: number;
  isOnline: boolean;
}

interface Props {
  userId: string;
  children: React.ReactNode;
  className?: string;
}

// Simple in-memory cache so repeated hovers don't re-fetch
const cache = new Map<string, { data: PilotPreview; ts: number }>();
const CACHE_TTL = 30_000;

const CARD_WIDTH = 256;
const CARD_GAP = 6;
const VIEWPORT_MARGIN = 8;
/** Room the card needs below the trigger before it flips above. */
const FLIP_THRESHOLD = 200;

interface CardPosition {
  left: number;
  top?: number;
  bottom?: number;
}

/**
 * Where to put the card, in viewport coordinates. The card is portalled to
 * <body> with position: fixed, so scrolling or overflow-hidden ancestors can
 * no longer clip it. It flips above the trigger near the bottom edge and is
 * clamped inside the viewport horizontally.
 */
function placeCard(trigger: DOMRect): CardPosition {
  const maxLeft = window.innerWidth - CARD_WIDTH - VIEWPORT_MARGIN;
  const left = Math.max(VIEWPORT_MARGIN, Math.min(trigger.left, maxLeft));
  if (trigger.bottom + FLIP_THRESHOLD > window.innerHeight) {
    return { left, bottom: window.innerHeight - trigger.top + CARD_GAP };
  }
  return { left, top: trigger.bottom + CARD_GAP };
}

export function PilotHoverCard({ userId, children, className }: Props) {
  const [preview, setPreview] = useState<PilotPreview | null>(null);
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pos, setPos] = useState<CardPosition | null>(null);
  const triggerRef = useRef<HTMLAnchorElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  const fetchPreview = useCallback(async () => {
    const cached = cache.get(userId);
    if (cached && Date.now() - cached.ts < CACHE_TTL) {
      setPreview(cached.data);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/game/pilot-preview?userId=${encodeURIComponent(userId)}`);
      if (res.ok) {
        const data: PilotPreview = await res.json();
        cache.set(userId, { data, ts: Date.now() });
        setPreview(data);
      }
    } catch { /* ignore */ }
    setLoading(false);
  }, [userId]);

  const handleEnter = () => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setShow(true);
      fetchPreview();
    }, 300);
  };

  const handleLeave = () => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setShow(false), 200);
  };

  useEffect(() => () => clearTimeout(timerRef.current), []);

  // Track the trigger while the card is open: scrolling a panel or resizing
  // moves the trigger, and the fixed-position card follows it.
  useLayoutEffect(() => {
    if (!show) return;
    const update = () => {
      if (triggerRef.current) setPos(placeCard(triggerRef.current.getBoundingClientRect()));
    };
    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [show]);

  return (
    <span className="relative inline-block">
      <Link
        ref={triggerRef}
        href={`/pilot/${userId}`}
        className={className ?? "text-accent hover:text-accent hover:underline"}
        onMouseEnter={handleEnter}
        onMouseLeave={handleLeave}
        onFocus={handleEnter}
        onBlur={handleLeave}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </Link>

      {show && pos && createPortal(
        <div
          ref={cardRef}
          onMouseEnter={() => clearTimeout(timerRef.current)}
          onMouseLeave={handleLeave}
          style={{ position: "fixed", left: pos.left, top: pos.top, bottom: pos.bottom, width: CARD_WIDTH }}
          className="ui-panel ui-panel--raised ui-pop z-[70] space-y-2 p-3"
        >
          {loading && !preview ? (
            <div className="py-4 text-center text-xs text-ink-faint">Loading...</div>
          ) : preview ? (
            <>
              {/* Header */}
              <div className="flex items-center gap-2">
                <div className="relative">
                  <div className={`w-2 h-2 rounded-full ${preview.isOnline ? "bg-success" : "bg-edge-strong"}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-black text-ink truncate">{preview.callsign}</div>
                  <div className="text-[11px] uppercase tracking-widest text-ink-faint">
                    Lvl {preview.level}
                  </div>
                </div>
              </div>

              {/* Stats grid */}
              <div className="grid grid-cols-2 gap-1.5">
                <div className="ui-tile p-1.5 text-center">
                  <div className="text-[10px] uppercase text-ink-faint">XP</div>
                  <div className="text-[11px] font-bold text-success font-mono">{preview.xp.toLocaleString("en-US")}</div>
                </div>
                <div className="ui-tile p-1.5 text-center">
                  <div className="text-[10px] uppercase text-ink-faint">Kills</div>
                  <div className="text-[11px] font-bold text-danger font-mono">{preview.kills}</div>
                </div>
              </div>

              {/* Extra info */}
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-ink-faint">📍 {preview.sector}</span>
                {preview.bounty > 0 && (
                  <span className="text-danger font-bold">🎯 {preview.bounty.toLocaleString("en-US")} ₡</span>
                )}
              </div>

              {/* View profile link */}
              <Link
                href={`/pilot/${userId}`}
                className="block w-full rounded-control border border-accent/40 bg-accent/10 py-2 text-center text-[11px] font-bold uppercase tracking-wider text-accent transition-colors hover:bg-accent/15"
              >
                View Full Profile →
              </Link>
            </>
          ) : (
            <div className="py-4 text-center text-xs text-danger">Pilot not found</div>
          )}
        </div>,
        document.body,
      )}
    </span>
  );
}
