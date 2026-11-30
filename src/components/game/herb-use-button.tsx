"use client";

import { useState } from "react";
import { GAME_CONSTANTS } from "@/lib/constants";

interface Props {
  initialHerbs: number;
  initialLf: number;
  maxLf: number;
}

export function HerbUseButton({ initialHerbs, initialLf, maxLf }: Props) {
  const [herbs, setHerbs] = useState(initialHerbs);
  const [lf, setLf] = useState(initialLf);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canUse = herbs > 0 && lf < maxLf;

  async function useHerb() {
    setLoading(true);
    setMsg(null);
    setError(null);
    try {
      const res = await fetch("/api/game/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "use_herb" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to use herb.");
        return;
      }
      if (data.state) {
        setLf(data.state.lifeForce);
        setHerbs(data.state.herbs ?? 0);
      }
      setMsg(data.message ?? "Blue Herb consumed.");
    } catch {
      setError("Connection error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-control border border-success/40 bg-surface-sunken p-3">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[10px] uppercase tracking-[0.15em] text-emerald-600">
          Consumables
        </p>
        <span className="text-[10px] text-ink-faint">
          Life Force: <span className="text-danger font-semibold">{lf} / {maxLf}</span>
        </span>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex-1 flex items-center gap-2">
          <span className="text-lg">🌿</span>
          <div>
            <p className="text-[11px] font-semibold text-success">Blue Herb</p>
            <p className="text-[10px] text-ink-faint">
              Restores {GAME_CONSTANTS.BLUE_HERB_REVIVE_LF} Life Force · {herbs} available
            </p>
          </div>
        </div>

        <button
          onClick={useHerb}
          disabled={!canUse || loading}
          className={`rounded-chip border px-3 py-1.5 text-[11px] font-medium transition ${
            canUse
              ? "border-success/40 bg-success/10 text-success hover:bg-success/15"
              : "border-edge bg-surface-sunken/20 text-ink-muted cursor-not-allowed"
          }`}
        >
          {loading ? "..." : herbs === 0 ? "No Herbs" : lf >= maxLf ? "Life Force Full" : "Use Herb"}
        </button>
      </div>

      {msg && (
        <p className="mt-2 text-[10px] text-success">{msg}</p>
      )}
      {error && (
        <p className="mt-2 text-[10px] text-danger">{error}</p>
      )}

      <p className="mt-2 text-[10px] text-ink-muted">
        Grow Blue Herbs at the{" "}
        <a href="/station/hydroponics" className="text-emerald-700 hover:text-success underline">
          Hydroponics Bay
        </a>
        .
      </p>
    </div>
  );
}
