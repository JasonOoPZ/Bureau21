"use client";

import { useState, useRef, useEffect } from "react";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import { ActionButton } from "@/components/ui/action-button";
import { cx } from "@/components/ui/cx";

interface InventoryItem {
  id: string;
  name: string;
  type: string;
  tier: number;
  bonusType: string;
  bonusAmt: number;
  equipped: boolean;
}

const TIER_COLORS: Record<number, string> = {
  1: "border-edge-strong text-ink",
  2: "border-accent/50 text-accent",
  3: "border-warning/50 text-warning",
  4: "border-warning text-warning",
};

const TIER_LABELS: Record<number, string> = {
  1: "MK I",
  2: "MK II",
  3: "MK III",
  4: "Exclusive",
};

const TYPE_ICONS: Record<string, string> = {
  weapon: "⚔",
  shield: "🛡",
  engine: "⚙",
  armor: "🛡",
  special: "🃏",
};

/** Violet text for God Card details; the light theme gets a darker shade so it stays readable on white. */
const VIOLET_TEXT = "text-purple-300 [[data-theme=light]_&]:text-purple-700";
const VIOLET_DIM = "text-purple-400 [[data-theme=light]_&]:text-purple-600";

const FILTER_BASE =
  "inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-control border px-3 text-[11px] font-semibold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60";

function BonusLabel({ bonusType, bonusAmt, itemName }: { bonusType: string; bonusAmt: number; itemName?: string }) {
  // Name-specific overrides
  if (itemName === "Ring Of Power") return <span className="text-success text-[11px]">Exclusive Perks</span>;

  const labels: Record<string, string> = {
    credits: `+${bonusAmt}% credits`,
    xp: `+${bonusAmt}% XP`,
    hull: `+${bonusAmt} hull`,
    fuel: `+${bonusAmt}% fuel eff.`,
    atk: `+${bonusAmt} ATK`,
    def: `+${bonusAmt} DEF`,
    access: "Exclusive Access",
    yield: "Max Yield",
  };
  return <span className="text-success text-[11px]">{labels[bonusType] ?? bonusType}</span>;
}

export function InventoryClient({
  initialItems,
  slotMax,
  pilotCallsign,
  pilotId,
}: {
  initialItems: InventoryItem[];
  slotMax: number;
  pilotCallsign?: string;
  pilotId?: string;
}) {
  const [items, setItems] = useState<InventoryItem[]>(initialItems);
  const [filter, setFilter] = useState<"all" | "weapon" | "armor" | "shield" | "engine" | "special">("all");
  const [loading, setLoading] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [inspecting, setInspecting] = useState<InventoryItem | null>(null);

  const flash = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(null), 3000);
  };

  const handleEquip = async (item: InventoryItem, equip: boolean) => {
    setLoading(item.id);
    const res = await fetch("/api/game/inventory/equip", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: item.id, equip }),
    });
    const data = await res.json();
    if (!res.ok) {
      flash(data.error ?? "Failed.");
    } else {
      setItems(data.inventory);
      flash(equip ? `${item.name} equipped.` : `${item.name} unequipped.`);
    }
    setLoading(null);
  };

  const handleDiscard = async (item: InventoryItem) => {
    if (!confirm(`Discard ${item.name}? This cannot be undone.`)) return;
    setLoading(item.id);
    const res = await fetch(`/api/game/inventory/${item.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      flash(data.error ?? "Failed.");
    } else {
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      flash(`${item.name} discarded.`);
    }
    setLoading(null);
  };

  const visible = filter === "all" ? items : items.filter((i) => i.type === filter);
  const equipped = items.filter((i) => i.equipped);

  return (
    <div className="space-y-4">
      {/* Status bar */}
      <Panel as="div" padding="none" className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <span className="text-[12px] text-ink-muted">
            Slots: <span className="font-mono font-bold tabular-nums text-accent">{items.length}/{slotMax}</span>
          </span>
          <span aria-hidden="true" className="h-4 w-px bg-edge" />
          <span className="text-[12px] text-ink-muted">
            Equipped: <span className="font-mono font-bold tabular-nums text-success">{equipped.length}</span>
          </span>
        </div>
        {msg && (
          <span className="rounded-chip border border-accent/40 bg-accent/10 px-2 py-0.5 text-[12px] text-accent">
            {msg}
          </span>
        )}
      </Panel>

      {/* Filters */}
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {(["all", "weapon", "armor", "shield", "engine", "special"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cx(
              FILTER_BASE,
              filter === f
                ? "border-accent/50 bg-accent/10 text-accent"
                : "border-edge bg-surface/60 text-ink-muted hover:border-edge-strong hover:text-ink",
            )}
          >
            {f === "all" ? "All" : `${TYPE_ICONS[f]} ${f}`}
          </button>
        ))}
      </div>

      {/* Equipped loadout summary */}
      {equipped.length > 0 && (
        <Panel variant="success" padding="sm">
          <SectionHeader level={3} title="Active Loadout" className="mb-2 [&_h3]:text-success" />
          <div className="flex flex-wrap gap-2">
            {equipped.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-1.5 rounded-chip border border-success/40 bg-success/10 px-2 py-1"
              >
                <span className="text-sm">{TYPE_ICONS[item.type]}</span>
                <span className="text-[12px] font-medium text-ink">{item.name}</span>
                <BonusLabel bonusType={item.bonusType} bonusAmt={item.bonusAmt} itemName={item.name} />
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* Item grid */}
      {visible.length === 0 ? (
        <Panel as="div" variant="inset" padding="none" className="px-4 py-8 text-center">
          <p className="text-[12px] text-ink-muted">
            {items.length === 0
              ? "Your inventory is empty. Complete field ops or buy from the Armory."
              : "No items match this filter."}
          </p>
        </Panel>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              busy={loading === item.id}
              onInspect={() => setInspecting(item)}
              onEquip={(equip) => handleEquip(item, equip)}
              onDiscard={() => handleDiscard(item)}
            />
          ))}
        </div>
      )}

      {items.length >= slotMax && (
        <p className="text-center text-[12px] font-semibold text-warning">
          Inventory full ({slotMax}/{slotMax}). Discard items to make room.
        </p>
      )}

      {/* Special Item Detail Overlay */}
      {inspecting && (
        <SpecialItemOverlay
          item={inspecting}
          pilotCallsign={pilotCallsign}
          pilotId={pilotId}
          onClose={() => setInspecting(null)}
        />
      )}
    </div>
  );
}

/* ── Item card ───────────────────────────────────────────────────────── */

function ItemCard({
  item,
  busy,
  onInspect,
  onEquip,
  onDiscard,
}: {
  item: InventoryItem;
  busy: boolean;
  onInspect: () => void;
  onEquip: (equip: boolean) => void;
  onDiscard: () => void;
}) {
  const tierClass = TIER_COLORS[item.tier] ?? "border-edge-strong text-ink";

  return (
    <Panel
      as="div"
      padding="sm"
      className={cx(
        "relative border motion-safe:transition-shadow",
        tierClass,
        item.equipped && "ring-1 ring-success/50",
      )}
    >
      {item.equipped && (
        <span className="absolute right-2 top-2 rounded-chip border border-success/40 bg-success/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-success">
          Equipped
        </span>
      )}

      {item.type === "special" && !item.equipped && (
        <button
          onClick={onInspect}
          className="group absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          title="View details"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full border border-warning/50 bg-warning/10 text-[11px] font-bold text-warning transition-colors group-hover:border-warning group-hover:bg-warning/20">
            ?
          </span>
        </button>
      )}

      <div className="flex items-start gap-2 pr-12">
        <span className="mt-0.5 text-lg">{TYPE_ICONS[item.type] ?? "?"}</span>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold leading-tight">{item.name}</p>
          <p className="text-[11px] capitalize text-ink-faint">
            {item.type} · {TIER_LABELS[item.tier] ?? `T${item.tier}`}
          </p>
          <BonusLabel bonusType={item.bonusType} bonusAmt={item.bonusAmt} itemName={item.name} />
        </div>
      </div>

      <div className="mt-3 flex gap-1.5">
        {item.type === "special" ? (
          <ActionButton
            size="sm"
            onClick={onInspect}
            className="flex-1 border-warning/50 text-warning"
          >
            🔍 Inspect
          </ActionButton>
        ) : item.equipped ? (
          <ActionButton size="sm" onClick={() => onEquip(false)} disabled={busy} className="flex-1">
            {busy ? "…" : "Unequip"}
          </ActionButton>
        ) : (
          <ActionButton variant="primary" size="sm" onClick={() => onEquip(true)} disabled={busy} className="flex-1">
            {busy ? "…" : "Equip"}
          </ActionButton>
        )}
        {item.type !== "special" && (
          <ActionButton
            variant="danger"
            size="sm"
            onClick={onDiscard}
            disabled={busy || item.equipped}
            title={item.equipped ? "Unequip before discarding" : "Discard item"}
            className="min-w-[44px] px-2 disabled:cursor-not-allowed"
          >
            ✕
          </ActionButton>
        )}
      </div>
    </Panel>
  );
}

/* ── Special Item Detail Overlay ─────────────────────────────────────── */

const SPECIAL_ITEM_INFO: Record<string, { description: string; icon: string }> = {
  "Centurion Venture Card": {
    description: "An exclusive black-and-gold membership card granting access to the Bureau Bank's private Wealth Management suite. Issued to select pilots of distinguished financial standing. This card is non-transferable and bound to the holder's identity.",
    icon: "💳",
  },
  "God Card": {
    description: "A mythic obsidian card pulsing with unstable energy. Bypasses all level and stat requirements for equipment and grants unrestricted access to every sector and facility aboard the station. Rumored to be forged in the core of a collapsed star.",
    icon: "🃏",
  },
  "Nexus Limitless Yield": {
    description: "A radiant crystalline data-shard humming with quantum resonance. Removes the maximum SVN cap on all Wealth Management investments, allowing unlimited position sizes. Issued by the Bureau's inner council.",
    icon: "♾️",
  },
  "Ring Of Power": {
    description: "A single band of dark metal etched with shifting glyphs. The holder may equip any weapon, armor, or ship regardless of level, clearance, or stat requirements. There is only one.",
    icon: "💍",
  },
};

/**
 * The physical card illustration. It is an in-world object with its own dark
 * finish, so its colours are fixed rather than theme tokens.
 */
function CardVisual({
  item,
  isGodCard,
  icon,
  pilotCallsign,
  maskedId,
}: {
  item: InventoryItem;
  isGodCard: boolean;
  icon: string;
  pilotCallsign?: string;
  maskedId: string;
}) {
  const hue = isGodCard ? "168,85,247" : "234,179,8";
  return (
    <div
      className={`relative h-44 w-72 overflow-hidden rounded-panel border-2 ${isGodCard ? "border-purple-600/50" : "border-yellow-600/50"} shadow-xl`}
      style={{ background: isGodCard ? "linear-gradient(135deg, #0c0010 0%, #1a0828 30%, #0c0010 60%, #1a0828 100%)" : "linear-gradient(135deg, #0c0c0c 0%, #1a1508 30%, #0c0c0c 60%, #1a1508 100%)" }}
    >
      {/* Accent lines */}
      <div className="absolute inset-0 opacity-20" style={{ background: `repeating-linear-gradient(45deg, transparent, transparent 20px, rgba(${hue},0.1) 20px, rgba(${hue},0.1) 21px)` }} />
      {/* Top bar */}
      <div className={`absolute left-0 right-0 top-0 flex h-8 items-center px-4 ${isGodCard ? "bg-gradient-to-r from-purple-700/30 via-purple-500/20 to-purple-700/30" : "bg-gradient-to-r from-yellow-700/30 via-yellow-500/20 to-yellow-700/30"}`}>
        <span className={`text-[10px] font-bold uppercase tracking-[0.3em] ${isGodCard ? "text-purple-400" : "text-yellow-400"}`}>{isGodCard ? "Bureau 21 · Mythic Access" : "Bureau 21 · Private Banking"}</span>
      </div>
      {/* Card content */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pt-4">
        <span className="mb-1 text-4xl">{icon}</span>
        <div className={`text-[11px] font-bold uppercase tracking-[0.25em] ${isGodCard ? "text-purple-400" : "text-yellow-400"}`}>{item.name}</div>
      </div>
      {/* Bottom details */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-backdrop/60 px-4 pb-2.5 pt-1">
        <div className="flex items-end justify-between">
          <div>
            <div className={`text-[10px] uppercase tracking-wider ${isGodCard ? "text-purple-400/80" : "text-yellow-500/80"}`}>Cardholder</div>
            <div className={`font-mono text-[11px] font-bold ${isGodCard ? "text-purple-300" : "text-yellow-300"}`}>{pilotCallsign ?? "——"}</div>
          </div>
          <div className="text-right">
            <div className={`text-[10px] uppercase tracking-wider ${isGodCard ? "text-purple-400/80" : "text-yellow-500/80"}`}>Pilot ID</div>
            <div className={`font-mono text-[11px] ${isGodCard ? "text-purple-300/90" : "text-yellow-300/90"}`}>{maskedId}</div>
          </div>
        </div>
      </div>
      {/* Holographic sheen */}
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${isGodCard ? "from-purple-500/5 via-transparent to-purple-500/5" : "from-yellow-500/5 via-transparent to-yellow-500/5"}`} />
    </div>
  );
}

function SpecialItemOverlay({
  item,
  pilotCallsign,
  pilotId,
  onClose,
}: {
  item: InventoryItem;
  pilotCallsign?: string;
  pilotId?: string;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const info = SPECIAL_ITEM_INFO[item.name];
  const maskedId = pilotId ? pilotId.slice(0, 6) + "••••" + pilotId.slice(-4) : "——";
  const isGodCard = item.name === "God Card";
  const glowColor = isGodCard ? "rgba(168,85,247,0.08)" : "rgba(234,179,8,0.08)";
  const glowColor2 = isGodCard ? "rgba(168,85,247,0.04)" : "rgba(234,179,8,0.04)";
  const stripGradient = isGodCard
    ? "from-transparent via-purple-500 to-transparent"
    : "from-transparent via-yellow-500 to-transparent";
  const accentText = isGodCard ? VIOLET_TEXT : "text-warning";
  const accentDim = isGodCard ? VIOLET_DIM : "text-warning";

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-50 flex items-center justify-center bg-backdrop/70 backdrop-blur-sm"
      onClick={(e) => {
        if (panelRef.current && !panelRef.current.contains(e.target as Node)) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Item details"
        className={`relative mx-4 max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-panel border bg-surface-raised shadow-2xl ${isGodCard ? "border-purple-500/40" : "border-warning/40"}`}
        style={{ boxShadow: `0 0 80px ${glowColor}, 0 0 30px ${glowColor2}` }}
      >
        {/* Top glow strip */}
        <div className={`h-1 bg-gradient-to-r ${stripGradient}`} />

        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full border border-edge bg-surface-sunken text-sm text-ink-muted transition-colors hover:border-danger/60 hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        >
          ✕
        </button>

        <div className="p-6">
          {/* Card visual */}
          <div className="mb-5 flex justify-center">
            <CardVisual
              item={item}
              isGodCard={isGodCard}
              icon={info?.icon ?? "💳"}
              pilotCallsign={pilotCallsign}
              maskedId={maskedId}
            />
          </div>

          {/* Item info */}
          <div className="mb-4 text-center">
            <h3 className={`font-display text-lg font-black uppercase tracking-wide ${accentText}`}>
              {item.name}
            </h3>
            <p className={`mt-0.5 text-[11px] uppercase tracking-[0.2em] ${accentDim}`}>
              {TIER_LABELS[item.tier] ?? "Special"} · {item.type}
            </p>
          </div>

          <p className="mb-4 text-center text-sm leading-relaxed text-ink-muted">
            {info?.description ?? "A unique item."}
          </p>

          {/* Cardholder details */}
          <div className={`space-y-2 rounded-control border p-4 ${isGodCard ? "border-purple-500/30 bg-purple-500/10" : "border-warning/30 bg-warning/10"}`}>
            <div className={`mb-2 text-center text-[11px] font-semibold uppercase tracking-[0.15em] ${accentDim}`}>Cardholder Information</div>
            <div className="grid grid-cols-2 gap-3">
              <div className="text-center">
                <div className="text-[11px] uppercase tracking-wider text-ink-faint">Callsign</div>
                <div className={`text-sm font-bold ${accentText}`}>{pilotCallsign ?? "——"}</div>
              </div>
              <div className="text-center">
                <div className="text-[11px] uppercase tracking-wider text-ink-faint">Pilot ID</div>
                <div className="font-mono text-xs text-ink-muted">{maskedId}</div>
              </div>
            </div>
          </div>

          <div className="mt-4 text-center">
            <div className={`inline-flex items-center gap-1.5 rounded-chip border px-3 py-1.5 ${isGodCard ? "border-purple-500/30 bg-purple-500/10" : "border-success/30 bg-success/10"}`}>
              <span className="text-xs">{isGodCard ? "⚡" : "✅"}</span>
              <span className={`text-[11px] font-semibold ${isGodCard ? VIOLET_DIM : "text-success"}`}>{isGodCard ? "All Level & Area Restrictions Bypassed" : "Wealth Management Access Granted"}</span>
            </div>
          </div>
        </div>

        {/* Bottom glow strip */}
        <div className={`h-1 bg-gradient-to-r ${stripGradient}`} />
      </div>
    </div>
  );
}
