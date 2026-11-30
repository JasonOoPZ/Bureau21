"use client";

import { useState } from "react";

interface Props { motivation: number; fuel: number; }

export function ExplorationClient({ motivation: initMot, fuel: initFuel }: Props) {
  const [motivation, setMotivation] = useState(initMot);
  const [fuel, setFuel] = useState(initFuel);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    event: string; eventType: string;
    creditsGained: number; xpGained: number; oreGained: number; herbsGained: number;
  } | null>(null);

  const explore = async () => {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/game/exploration", { method: "POST" });
      const data = await res.json();
      if (!res.ok) { setResult({ event: data.error, eventType: "error", creditsGained: 0, xpGained: 0, oreGained: 0, herbsGained: 0 }); return; }
      setResult(data);
      setMotivation(data.motivationLeft);
      setFuel(data.fuelLeft);
    } catch { setResult({ event: "Network error.", eventType: "error", creditsGained: 0, xpGained: 0, oreGained: 0, herbsGained: 0 }); }
    finally { setLoading(false); }
  };

  const typeColor: Record<string, string> = {
    legendary: "border-warning/40 bg-warning/10",
    rare: "border-purple-500/40 bg-purple-500/10",
    uncommon: "border-accent/40 bg-accent/10",
    common: "border-success/40 bg-success/10",
    empty: "border-edge bg-surface-sunken",
    miss: "border-danger/40 bg-danger/10",
    error: "border-danger/40 bg-danger/10",
  };

  return (
    <div className="space-y-3">
      <div className="ui-panel p-4">
        <p className="text-[12px] text-ink-muted">
          Launch expeditions into uncharted sectors. Each exploration costs 20 motivation and 5 fuel.
          Discoveries range from abandoned stations to rare mineral deposits — or nothing at all.
        </p>
        <div className="mt-3 flex gap-6 text-[11px]">
          <div><span className="text-ink-faint">Fuel: </span><span className="font-bold text-accent">{fuel}</span></div>
          <div><span className="text-ink-faint">Motivation: </span><span className="font-bold text-warning">{motivation}</span></div>
        </div>
      </div>

      <button
        onClick={explore}
        disabled={loading || motivation < 20 || fuel < 5}
        className="w-full rounded-control border border-success/40 bg-success/10 px-4 py-3 text-[12px] font-bold uppercase tracking-wider text-success transition hover:bg-success/15 disabled:opacity-50"
      >
        {loading ? "Scanning..." : "Launch Expedition (20 MOT + 5 Fuel)"}
      </button>

      {result && (
        <div className={`rounded-control border p-4 text-[12px] ${typeColor[result.eventType] || typeColor.empty}`}>
          <p className="font-semibold text-ink">{result.event}</p>
          {(result.creditsGained > 0 || result.xpGained > 0 || result.oreGained > 0 || result.herbsGained > 0) && (
            <div className="mt-2 flex flex-wrap gap-3 text-[11px]">
              {result.creditsGained > 0 && <span className="text-warning">+{result.creditsGained} credits</span>}
              {result.xpGained > 0 && <span className="text-accent">+{result.xpGained} XP</span>}
              {result.oreGained > 0 && <span className="text-ink-muted">+{result.oreGained} ore</span>}
              {result.herbsGained > 0 && <span className="text-success">+{result.herbsGained} herbs</span>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
