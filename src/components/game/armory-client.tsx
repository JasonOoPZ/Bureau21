"use client";

import { useState } from "react";

interface CatalogItem {
  name: string;
  type: string;
  tier: number;
  bonusType: string;
  bonusAmt: number;
  price: number;
}

const TYPE_ICONS: Record<string, string> = { weapon: "⚔", shield: "🛡", engine: "⚡", armor: "🛡" };
const TIER_LABELS: Record<number, string> = { 1: "Common", 2: "Rare", 3: "Legendary" };
const TIER_COLORS: Record<number, string> = {
  1: "text-ink-muted border-edge-strong",
  2: "text-accent border-accent/40",
  3: "text-warning border-warning/40",
};
const BONUS_LABELS: Record<string, string> = {
  credits: "Credit gains",
  xp: "XP gains",
  hull: "Hull protection",
  fuel: "Fuel efficiency",
};

interface Props {
  catalog: CatalogItem[];
  initialCredits: number;
  inventoryCount: number;
}

export function ArmoryClient({ catalog, initialCredits, inventoryCount }: Props) {
  const [credits, setCredits] = useState(initialCredits);
  const [invCount, setInvCount] = useState(inventoryCount);
  const [loading, setLoading] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<string>("all");

  async function buy(item: CatalogItem) {
    if (loading) return;
    setLoading(item.name);
    setMessages((m) => ({ ...m, [item.name]: "" }));
    setErrors((e) => ({ ...e, [item.name]: "" }));

    try {
      const res = await fetch("/api/game/armory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemName: item.name }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrors((e) => ({ ...e, [item.name]: data.error ?? "Purchase failed." }));
        return;
      }
      setMessages((m) => ({ ...m, [item.name]: "Purchased!" }));
      setCredits((c) => c - item.price);
      setInvCount((c) => c + 1);
    } catch {
      setErrors((e) => ({ ...e, [item.name]: "Connection error." }));
    } finally {
      setLoading(null);
    }
  }

  const filtered = filter === "all" ? catalog : catalog.filter((i) => i.type === filter);

  return (
    <div className="space-y-3">
      {/* Balance bar */}
      <div className="flex items-center justify-between ui-panel px-4 py-2">
        <span className="text-[11px] text-ink-muted">
          Inventory: <span className={invCount >= 20 ? "text-danger" : "text-ink"}>{invCount}/20</span>
        </span>
        <span className="text-[13px] font-bold text-warning">{credits.toLocaleString("en-US")} Cr</span>
      </div>

      {/* Filter */}
      <div className="flex gap-2">
        {["all", "weapon", "shield", "engine"].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-chip border px-3 py-1 text-[11px] transition ${
              filter === f
                ? "border-accent/40 bg-accent/10 text-accent"
                : "border-edge bg-surface-sunken/40 text-ink-faint hover:text-ink-muted"
            }`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {/* Catalog grid */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => {
          const canAfford = credits >= item.price;
          const full = invCount >= 20;
          const isLoading = loading === item.name;

          return (
            <div
              key={item.name}
              className={`rounded-control border bg-surface-sunken p-3 ${TIER_COLORS[item.tier]?.split(" ")[1] ?? "border-edge"}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className={`text-[12px] font-semibold ${TIER_COLORS[item.tier]?.split(" ")[0] ?? "text-ink-muted"}`}>
                    {TYPE_ICONS[item.type]} {item.name}
                  </p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-wide text-ink-muted">
                    {TIER_LABELS[item.tier]} {item.type}
                  </p>
                </div>
                <span className={`shrink-0 text-[12px] font-bold ${canAfford ? "text-warning" : "text-ink-muted"}`}>
                  {item.price} Cr
                </span>
              </div>

              <p className="mt-2 text-[11px] text-ink-muted">
                {BONUS_LABELS[item.bonusType]} +{item.bonusAmt}
                {item.bonusType === "hull" ? " flat" : "%"}
              </p>

              {messages[item.name] && (
                <p className="mt-1 text-[10px] text-success">{messages[item.name]}</p>
              )}
              {errors[item.name] && (
                <p className="mt-1 text-[10px] text-danger">{errors[item.name]}</p>
              )}

              <button
                onClick={() => buy(item)}
                disabled={!canAfford || full || !!loading}
                className="mt-2 w-full rounded-chip border border-accent/40 bg-accent/10 py-1.5 text-[11px] font-medium text-accent transition hover:bg-accent/20 disabled:cursor-not-allowed disabled:opacity-30"
              >
                {isLoading ? "Buying..." : full ? "Inv Full" : !canAfford ? "Can't Afford" : "Purchase"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
