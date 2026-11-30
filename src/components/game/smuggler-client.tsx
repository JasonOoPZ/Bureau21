"use client";

import { useRef, useState } from "react";

interface Props { motivation: number; credits: number; }

export function SmugglerClient({ motivation: initMot, credits: initCredits }: Props) {
  const [motivation, setMotivation] = useState(initMot);
  const [credits, setCredits] = useState(initCredits);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ outcome: string; success: boolean; creditsGained: number } | null>(null);
  const [history, setHistory] = useState<{ id: number; success: boolean; credits: number }[]>([]);
  const nextHistoryId = useRef(0);

  const run = async () => {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/game/smuggler", { method: "POST" });
      const data = await res.json();
      if (!res.ok) { setResult({ outcome: data.error, success: false, creditsGained: 0 }); return; }
      setResult(data);
      setMotivation(data.motivationLeft);
      setCredits(data.credits);
      const id = nextHistoryId.current++;
      setHistory((h) => [{ id, success: data.success, credits: data.creditsGained }, ...h.slice(0, 9)]);
    } catch { setResult({ outcome: "Network error.", success: false, creditsGained: 0 }); }
    finally { setLoading(false); }
  };

  return (
    <div className="space-y-3">
      <div className="ui-panel p-4">
        <p className="text-[12px] text-ink-muted">
          The Smuggler&apos;s Den operates in the shadows. Accept a cargo delivery contract and hope
          you don&apos;t get intercepted by station security. Higher risk, higher reward.
        </p>
        <p className="mt-2 text-[10px] text-ink-faint">
          Each run costs 25 motivation. 10% chance of getting busted (lose credits). Big payouts for lucky runs.
        </p>
        <div className="mt-3 flex gap-6 text-[11px]">
          <div><span className="text-ink-faint">Credits: </span><span className="font-bold text-warning">{credits.toLocaleString("en-US")}</span></div>
          <div><span className="text-ink-faint">Motivation: </span><span className="font-bold text-warning">{motivation}</span></div>
        </div>
      </div>

      <button
        onClick={run}
        disabled={loading || motivation < 25}
        className="w-full rounded-control border border-purple-500/40 bg-purple-500/10 px-4 py-3 text-[12px] font-bold uppercase tracking-wider text-purple-300 transition hover:bg-purple-500/15 disabled:opacity-50"
      >
        {loading ? "Running cargo..." : "Accept Contract (25 MOT)"}
      </button>

      {result && (
        <div className={`rounded-control border p-4 text-[12px] ${result.success ? "border-success/40 bg-success/10" : "border-danger/40 bg-danger/10"}`}>
          <p className={`font-bold ${result.success ? "text-success" : "text-danger"}`}>
            {result.success ? "DELIVERY COMPLETE" : "BUSTED"}
          </p>
          <p className="mt-1 text-ink-muted">{result.outcome}</p>
          <p className={`mt-1 font-mono ${result.creditsGained >= 0 ? "text-success" : "text-danger"}`}>
            {result.creditsGained >= 0 ? "+" : ""}{result.creditsGained.toLocaleString("en-US")} credits
          </p>
        </div>
      )}

      {history.length > 0 && (
        <div className="ui-panel p-4">
          <p className="text-[10px] uppercase tracking-wider text-ink-faint">Run History</p>
          <div className="mt-2 space-y-1">
            {history.map((h) => (
              <div key={h.id} className="flex items-center justify-between text-[11px]">
                <span className={h.success ? "text-success" : "text-danger"}>{h.success ? "Delivered" : "Busted"}</span>
                <span className={h.credits >= 0 ? "text-success" : "text-danger"}>
                  {h.credits >= 0 ? "+" : ""}{h.credits.toLocaleString("en-US")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
