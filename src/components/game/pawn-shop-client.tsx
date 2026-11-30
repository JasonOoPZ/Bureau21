"use client";

import { useState } from "react";

interface InventoryItem {
  id: string;
  name: string;
  type: string;
  tier: number;
  bonusType: string;
  bonusAmt: number;
  /** Credits offered, or null when the shop will not buy it. */
  pawnValue: number | null;
}

interface Props { credits: number; items: InventoryItem[]; }

export function PawnShopClient({ credits: initCredits, items: initItems }: Props) {
  const [credits, setCredits] = useState(initCredits);
  const [items, setItems] = useState(initItems);
  const [loading, setLoading] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const tierLabel: Record<number, string> = { 1: "Common", 2: "Rare", 3: "Legendary" };
  const tierColor: Record<number, string> = { 1: "text-ink-muted", 2: "text-purple-300", 3: "text-warning" };

  const sell = async (itemId: string) => {
    setLoading(itemId);
    setMessage(null);
    try {
      const res = await fetch("/api/game/pawn-shop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId }),
      });
      const data = await res.json();
      if (!res.ok) { setMessage(data.error); return; }
      setItems((prev) => prev.filter((i) => i.id !== itemId));
      setCredits(data.credits);
      setMessage(`Sold ${data.sold} for ${data.creditsGained} credits.`);
    } catch { setMessage("Network error."); }
    finally { setLoading(null); }
  };

  return (
    <div className="space-y-3">
      <div className="ui-panel p-4">
        <p className="text-[12px] text-ink-muted">
          The Pawn Shop buys your unwanted, unequipped gear for quick credits.
          No questions asked, no returns. Prices are non-negotiable.
        </p>
        <p className="mt-2 text-[11px] text-ink-muted">
          Credits: <span className="font-bold text-warning">{credits.toLocaleString("en-US")}</span>
        </p>
      </div>

      {message && (
        <div className="rounded-control border border-accent/40 bg-accent/10 px-4 py-2 text-[11px] text-accent">
          {message}
        </div>
      )}

      {items.length === 0 ? (
        <div className="ui-panel p-4 text-[12px] text-ink-faint">
          No unequipped items to sell. Acquire gear from the Salvage Yard, Fabrication, or combat.
        </div>
      ) : (
        <div className="ui-tile">
          <table className="w-full text-[12px]">
            <thead>
              <tr className="border-b border-edge text-left text-[10px] uppercase tracking-wider text-ink-faint">
                <th className="px-3 py-2">Item</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2 text-right">Value</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-edge/50 hover:bg-surface-sunken/30">
                  <td className="px-3 py-1.5">
                    <span className={`font-semibold ${tierColor[item.tier]}`}>{item.name}</span>
                    <span className="ml-1 text-[10px] text-ink-faint">({tierLabel[item.tier]})</span>
                  </td>
                  <td className="px-3 py-1.5 capitalize text-ink-muted">{item.type}</td>
                  <td className="px-3 py-1.5 text-right font-mono text-warning">
                    {item.pawnValue === null ? <span className="text-ink-faint">Not accepted</span> : `${item.pawnValue} cr`}
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    <button
                      onClick={() => sell(item.id)}
                      disabled={loading === item.id || item.pawnValue === null}
                      className="rounded-chip border border-danger/40 bg-danger/10 px-2 py-0.5 text-[10px] text-danger transition hover:bg-danger/15 disabled:opacity-50"
                    >
                      {loading === item.id ? "..." : "Sell"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
