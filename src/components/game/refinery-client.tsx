"use client";

import { useState } from "react";

interface Props { credits: number; ore: number; }

export function RefineryClient({ credits: initCredits, ore: initOre }: Props) {
  const [credits, setCredits] = useState(initCredits);
  const [ore, setOre] = useState(initOre);
  const [amount, setAmount] = useState(10);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const refine = async () => {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/game/refinery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      const data = await res.json();
      if (!res.ok) { setResult(data.error); return; }
      setOre(data.oreLeft);
      setCredits(data.credits);
      setResult(`Smelted ${data.oreUsed} ore → ${data.creditsGained} credits.`);
    } catch { setResult("Network error."); }
    finally { setLoading(false); }
  };

  return (
    <div className="space-y-3">
      <div className="ui-panel p-4">
        <p className="text-[12px] text-ink-muted">
          The Refinery converts raw ore into tradeable credits. Current exchange rate: <span className="text-accent">3 credits per ore</span>.
          Bulk smelting operations welcome.
        </p>
        <div className="mt-3 flex gap-6 text-[11px]">
          <div><span className="text-ink-faint">Ore: </span><span className="font-bold text-ink">{ore.toLocaleString("en-US")}</span></div>
          <div><span className="text-ink-faint">Credits: </span><span className="font-bold text-warning">{credits.toLocaleString("en-US")}</span></div>
        </div>
      </div>

      <div className="ui-panel p-4">
        <label className="text-[11px] uppercase tracking-wider text-ink-faint">Ore to Smelt</label>
        <div className="mt-2 flex items-center gap-3">
          <input aria-label="Ore to smelt"
            type="number"
            min={1}
            max={ore}
            value={amount}
            onChange={(e) => setAmount(Math.max(1, Math.min(ore, parseInt(e.target.value) || 1)))}
            className="w-24 rounded-chip border border-edge-strong bg-surface-sunken px-3 py-1.5 text-center text-base sm:text-[12px] text-ink focus:border-accent/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
          />
          <span className="text-[11px] text-ink-muted">→ {(amount * 3).toLocaleString("en-US")} credits</span>
          <button
            onClick={() => setAmount(ore)}
            className="rounded-chip border border-edge-strong bg-edge px-2 py-0.5 text-[10px] text-ink-muted hover:border-accent/40 hover:text-accent"
          >ALL</button>
        </div>
      </div>

      <button
        onClick={refine}
        disabled={loading || ore < 1}
        className="w-full rounded-control border border-warning/40 bg-warning/10 px-4 py-3 text-[12px] font-bold uppercase tracking-wider text-warning transition hover:bg-warning/15 disabled:opacity-50"
      >
        {loading ? "Smelting..." : "Smelt Ore"}
      </button>

      {result && (
        <div className="rounded-control border border-accent/40 bg-accent/10 px-4 py-2 text-[11px] text-accent">
          {result}
        </div>
      )}
    </div>
  );
}
