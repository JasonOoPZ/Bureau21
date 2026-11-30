"use client";

import { useState } from "react";

interface Props { motivation: number; ore: number; }

export function MiningRigClient({ motivation: initMot, ore: initOre }: Props) {
  const [motivation, setMotivation] = useState(initMot);
  const [ore, setOre] = useState(initOre);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ oreGained: number; creditsGained?: number; find: string } | null>(null);

  const mine = async () => {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/game/mining", { method: "POST" });
      const data = await res.json();
      if (!res.ok) { setResult({ oreGained: 0, find: data.error }); return; }
      setResult(data);
      setOre(data.totalOre);
      setMotivation(data.motivationLeft);
    } catch { setResult({ oreGained: 0, find: "Network error." }); }
    finally { setLoading(false); }
  };

  return (
    <div className="space-y-3">
      <div className="ui-panel p-4">
        <p className="text-[12px] text-ink-muted">
          The Mining Rig bores into passing asteroids, extracting raw ore for smelting and trade.
          Each extraction run costs 15 motivation and pays ore plus an assay contract in credits. Rare veins can yield massive hauls.
        </p>
        <div className="mt-3 flex gap-6 text-[11px]">
          <div><span className="text-ink-faint">Ore: </span><span className="font-bold text-ink">{ore.toLocaleString("en-US")}</span></div>
          <div><span className="text-ink-faint">Motivation: </span><span className="font-bold text-warning">{motivation}</span></div>
        </div>
      </div>

      <button
        onClick={mine}
        disabled={loading || motivation < 15}
        className="w-full rounded-control border border-edge-strong bg-edge px-4 py-3 text-[12px] font-bold uppercase tracking-wider text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-50"
      >
        {loading ? "Drilling..." : "Extract Ore (15 MOT)"}
      </button>

      {result && (
        <div className="ui-panel p-4 text-[12px]">
          <p className={`font-bold ${result.oreGained > 10 ? "text-warning" : "text-ink-muted"}`}>{result.find}</p>
          {result.oreGained > 0 && <p className="mt-1 font-mono text-success">+{result.oreGained} ore</p>}
          {(result.creditsGained ?? 0) > 0 && <p className="mt-1 font-mono text-warning">+{result.creditsGained} credits (assay contract)</p>}
        </div>
      )}
    </div>
  );
}
