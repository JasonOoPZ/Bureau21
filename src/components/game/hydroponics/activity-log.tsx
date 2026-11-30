"use client";

import type { EventLogEntry } from "@/lib/hydroponics/types";
import { useState } from "react";
import { formatGameTime } from "@/components/format";

interface Props {
  log: EventLogEntry[];
}

export function ActivityLog({ log }: Props) {
  const [expanded, setExpanded] = useState(false);
  const recent = log.slice(-20).reverse();

  return (
    <div className="rounded-control border border-edge bg-surface-sunken">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center justify-between px-3 py-2 text-[10px]"
        aria-expanded={expanded}
        aria-label="Toggle activity log"
      >
        <span className="text-ink-faint uppercase tracking-[0.15em]">Activity Log</span>
        <span className="text-ink-muted">{expanded ? "▲" : "▼"}</span>
      </button>

      {expanded && (
        <div className="border-t border-edge max-h-48 overflow-y-auto scrollbar-thin">
          {recent.length === 0 ? (
            <p className="px-3 py-4 text-[11px] text-ink-muted text-center">No activity yet</p>
          ) : (
            recent.map((entry, i) => (
              <div
                key={i}
                className={`flex items-start gap-2 border-b border-edge/50 px-3 py-1.5 last:border-0
                  ${entry.type === "harvest" ? "text-success/80" : ""}
                  ${entry.type === "event" ? "text-warning/80" : ""}
                  ${entry.type === "sale" ? "text-warning/80" : ""}
                  ${entry.type === "purchase" ? "text-accent/80" : ""}
                  ${entry.type === "staff" ? "text-blue-400/80" : ""}
                  ${entry.type === "tech" ? "text-purple-400/80" : ""}
                  ${entry.type === "info" ? "text-ink-faint" : ""}
                `}
              >
                <span className="text-xs flex-shrink-0">{entry.icon}</span>
                <p className="text-[11px] leading-snug flex-1">{entry.message}</p>
                <span className="text-[10px] text-ink-muted flex-shrink-0 tabular-nums font-mono">
                  {formatGameTime(entry.timestamp)}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
