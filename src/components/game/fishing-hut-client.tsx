"use client";

import { useRef, useState } from "react";

interface Props { motivation: number; credits: number; fish: number; }

export function FishingHutClient({ motivation: initMot, credits: initCredits, fish: initFish }: Props) {
  const [motivation, setMotivation] = useState(initMot);
  const [credits, setCredits] = useState(initCredits);
  const [fish, setFish] = useState(initFish);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ catchName: string; catchValue: number; rarity: string } | null>(null);
  const [history, setHistory] = useState<{ id: number; name: string; value: number; rarity: string }[]>([]);
  const nextHistoryId = useRef(0);

  const cast = async () => {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/game/fishing", { method: "POST" });
      const data = await res.json();
      if (!res.ok) { setResult({ catchName: data.error, catchValue: 0, rarity: "miss" }); return; }
      setResult(data);
      setMotivation(data.motivationLeft);
      setCredits(data.credits);
      setFish(data.totalFish);
      if (data.catchValue > 0) {
        const id = nextHistoryId.current++;
        setHistory((h) => [{ id, name: data.catchName, value: data.catchValue, rarity: data.rarity }, ...h.slice(0, 9)]);
      }
    } catch { setResult({ catchName: "Network error.", catchValue: 0, rarity: "miss" }); }
    finally { setLoading(false); }
  };

  const rarityColor: Record<string, string> = {
    legendary: "text-warning",
    rare: "text-purple-300",
    uncommon: "text-accent",
    common: "text-ink-muted",
    junk: "text-ink-faint",
    miss: "text-danger",
  };

  return (
    <div className="space-y-3">
      <div className="ui-panel p-4">
        <p className="text-[12px] text-ink-muted">
          Cast your line into the void between bulkheads. Strange things swim in the station&apos;s coolant channels
          and exterior hull pockets. Each cast costs 10 motivation.
        </p>
        <div className="mt-3 flex gap-6 text-[11px]">
          <div><span className="text-ink-faint">Fish Caught: </span><span className="font-bold text-accent">{fish}</span></div>
          <div><span className="text-ink-faint">Credits: </span><span className="font-bold text-warning">{credits.toLocaleString("en-US")}</span></div>
          <div><span className="text-ink-faint">Motivation: </span><span className="font-bold text-warning">{motivation}</span></div>
        </div>
      </div>

      <button
        onClick={cast}
        disabled={loading || motivation < 10}
        className="w-full rounded-control border border-accent/40 bg-accent/10 px-4 py-3 text-[12px] font-bold uppercase tracking-wider text-accent transition hover:bg-accent/15 disabled:opacity-50"
      >
        {loading ? "Reeling in..." : "Cast Line (10 MOT)"}
      </button>

      {result && (
        <div className="ui-panel p-4 text-[12px]">
          <p className={`font-bold ${rarityColor[result.rarity] || "text-ink-muted"}`}>{result.catchName}</p>
          {result.catchValue > 0 && <p className="mt-1 font-mono text-success">+{result.catchValue} credits</p>}
        </div>
      )}

      {history.length > 0 && (
        <div className="ui-panel p-4">
          <p className="text-[10px] uppercase tracking-wider text-ink-faint">Recent Catches</p>
          <div className="mt-2 space-y-1">
            {history.map((h) => (
              <div key={h.id} className="flex items-center justify-between text-[11px]">
                <span className={rarityColor[h.rarity] || "text-ink-muted"}>{h.name}</span>
                <span className="text-success">+{h.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
