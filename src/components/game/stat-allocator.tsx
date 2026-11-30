"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Props {
  unspentPoints: number;
  level: number;
  hpPerPoint: number;
}

const STATS = [
  { key: "hp", label: "Life Force (HP)", color: "text-success" },
  { key: "strength", label: "Strength", color: "text-danger" },
  { key: "speed", label: "Speed", color: "text-accent" },
  { key: "endurance", label: "Endurance", color: "text-warning" },
  { key: "confidence", label: "Confidence (max 50)", color: "text-yellow-400" },
] as const;

export function StatAllocator({ unspentPoints, level, hpPerPoint: hpp }: Props) {
  const router = useRouter();
  const [remaining, setRemaining] = useState(unspentPoints);
  const [loading, setLoading] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  if (remaining <= 0) return null;

  async function allocate(stat: string, points: number) {
    if (loading) return;
    setLoading(stat);
    setMessage(null);
    try {
      const res = await fetch("/api/game/allocate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stat, points }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error ?? "Failed.");
        return;
      }
      setRemaining(data.remaining);
      setMessage(`Allocated: ${data.gain}`);
      router.refresh();
    } catch {
      setMessage("Connection error.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <section className="rounded-control border border-accent/40 bg-surface-sunken p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-accent">
          ⬆ Stat Allocation
        </p>
        <span className="rounded-full bg-accent/15 border border-accent/40 px-3 py-0.5 text-[11px] font-bold text-accent font-mono">
          {remaining} pts
        </span>
      </div>

      <p className="text-[10px] text-ink-faint">
        You have unspent allocation points. Assign them to improve your stats.
      </p>

      <div className="grid grid-cols-1 gap-1.5">
        {STATS.map((s) => (
          <div
            key={s.key}
            className="flex items-center justify-between rounded-chip border border-edge bg-surface-sunken/60 px-3 py-2"
          >
            <div>
              <span className={`text-[11px] font-semibold ${s.color}`}>{s.label}</span>
              <span className="ml-2 text-[10px] text-ink-muted">
                +1 per point
              </span>
            </div>
            <div className="flex gap-1">
              {[1, 5].filter((n) => n <= remaining).map((n) => (
                <button
                  key={n}
                  onClick={() => allocate(s.key, n)}
                  disabled={!!loading}
                  className="rounded-chip bg-edge hover:bg-edge border border-edge-strong/50 px-2.5 py-1 text-[10px] font-bold text-ink-muted transition disabled:opacity-30"
                >
                  {loading === s.key ? "..." : `+${n}`}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {message && (
        <p className="text-[10px] text-accent text-center">{message}</p>
      )}
    </section>
  );
}
