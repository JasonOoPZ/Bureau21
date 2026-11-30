"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

/* ═══════════════════════════════════════════════
   Types — mirrored from equipment-data.ts
   ═══════════════════════════════════════════════ */
type ClearanceTier = "GRAY" | "GREEN" | "BLUE" | "AMBER" | "RED" | "VIOLET" | "BLACK" | "OMEGA";
type EquipmentSlot = "weapon" | "armor";

interface VendorItem {
  name: string;
  slot: EquipmentSlot;
  lvl: number;
  tier: ClearanceTier;
  stat: number;
  price: number;
  notes: string;
  image: string;
}

interface Props {
  weapons: VendorItem[];
  armor: VendorItem[];
  pilotLevel: number;
  initialCredits: number;
  inventoryCount: number;
  hasGodCard?: boolean;
}

/* ═══════════════════════════════════════════════
   Tier styling maps
   ═══════════════════════════════════════════════ */
const TIER_STYLE: Record<ClearanceTier, { text: string; border: string; bg: string; badge: string; glow: string }> = {
  GRAY:   { text: "text-ink-muted",    border: "border-edge-strong",    bg: "bg-surface-sunken/30",    badge: "bg-edge text-ink-muted",    glow: "" },
  GREEN:  { text: "text-success",  border: "border-success/40",  bg: "bg-success/10",  badge: "bg-success/10 text-success", glow: "shadow-emerald-900/30" },
  BLUE:   { text: "text-sky-400",      border: "border-sky-500/40",      bg: "bg-sky-500/10",      badge: "bg-sky-500/10 text-sky-300",          glow: "shadow-sky-900/30" },
  AMBER:  { text: "text-warning",    border: "border-warning/40",    bg: "bg-warning/10",    badge: "bg-warning/10 text-warning",      glow: "shadow-amber-900/30" },
  RED:    { text: "text-danger",      border: "border-danger/40",      bg: "bg-danger/10",      badge: "bg-danger/10 text-danger",          glow: "shadow-red-900/30" },
  VIOLET: { text: "text-purple-400",   border: "border-purple-500/40",   bg: "bg-purple-500/10",   badge: "bg-purple-500/10 text-purple-300",    glow: "shadow-purple-900/30" },
  BLACK:  { text: "text-ink",    border: "border-slate-400",    bg: "bg-surface-sunken/40",    badge: "bg-surface-sunken text-ink",      glow: "shadow-slate-500/20" },
  OMEGA:  { text: "text-yellow-300",   border: "border-yellow-600",   bg: "bg-yellow-500/10",   badge: "bg-yellow-500/15 text-yellow-200",    glow: "shadow-yellow-500/30" },
};

const TIER_RANGE: Record<ClearanceTier, string> = {
  GRAY: "1–10", GREEN: "11–20", BLUE: "21–35", AMBER: "36–50",
  RED: "51–65", VIOLET: "66–80", BLACK: "81–95", OMEGA: "96–100",
};

const TIER_DESC: Record<ClearanceTier, string> = {
  GRAY: "Recruit / Civilian", GREEN: "Field Agent", BLUE: "Tactical Ops", AMBER: "Special Operations",
  RED: "Black Ops", VIOLET: "Xenotech Division", BLACK: "Ultra-Classified", OMEGA: "Director Tier",
};

/* ═══════════════════════════════════════════════
   Component
   ═══════════════════════════════════════════════ */
export function EquipmentVendor({ weapons, armor, pilotLevel, initialCredits, inventoryCount, hasGodCard }: Props) {
  const [tab, setTab] = useState<EquipmentSlot>("weapon");
  const [credits, setCredits] = useState(initialCredits);
  const [invCount, setInvCount] = useState(inventoryCount);
  const [buying, setBuying] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, { text: string; ok: boolean }>>({});
  const [inspecting, setInspecting] = useState<VendorItem | null>(null);

  // Escape closes the inspect dialog, matching the other item modals.
  const isInspecting = inspecting !== null;
  useEffect(() => {
    if (!isInspecting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setInspecting(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isInspecting]);

  const items = tab === "weapon" ? weapons : armor;

  // Group by tier
  const tiers = ["GRAY", "GREEN", "BLUE"] as ClearanceTier[];
  const grouped = tiers.map((t) => ({
    tier: t,
    items: items.filter((i) => i.tier === t),
  })).filter((g) => g.items.length > 0);

  async function buy(item: VendorItem) {
    if (buying) return;
    setBuying(item.name);
    setMessages((m) => ({ ...m, [item.name]: { text: "", ok: true } }));

    try {
      const res = await fetch("/api/game/equipment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemName: item.name }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((m) => ({ ...m, [item.name]: { text: data.error ?? "Purchase failed.", ok: false } }));
        return;
      }
      setMessages((m) => ({ ...m, [item.name]: { text: "Purchased!", ok: true } }));
      setCredits((c) => c - item.price);
      setInvCount((c) => c + 1);
    } catch {
      setMessages((m) => ({ ...m, [item.name]: { text: "Connection error.", ok: false } }));
    } finally {
      setBuying(null);
    }
  }

  return (
    <div className="space-y-3">
      {/* ─── Header bar ─── */}
      <div className="flex items-center justify-between ui-panel px-4 py-2">
        <span className="text-[11px] text-ink-muted">
          Inventory: <span className={invCount >= 20 ? "text-danger" : "text-ink"}>{invCount}/20</span>
        </span>
        <span className="text-[13px] font-bold text-warning">{credits.toLocaleString("en-US")} Cr</span>
      </div>

      {/* ─── Tabs ─── */}
      <div className="flex gap-2">
        {([
          { key: "weapon" as EquipmentSlot, label: "⚔ Weapons" },
          { key: "armor" as EquipmentSlot, label: "🛡 Armor" },
        ]).map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded-chip border px-4 py-1.5 text-[11px] font-medium transition ${
              tab === key
                ? "border-accent/40 bg-accent/10 text-accent"
                : "border-edge bg-surface-sunken/40 text-ink-faint hover:text-ink-muted"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ─── Tier sections ─── */}
      {grouped.map(({ tier, items: tierItems }) => {
        const s = TIER_STYLE[tier];
        return (
          <div key={tier} className="space-y-2">
            {/* Tier header */}
            <div className={`flex items-center gap-3 rounded border ${s.border} ${s.bg} px-3 py-2`}>
              <span className={`text-[12px] font-bold uppercase tracking-wider ${s.text}`}>
                {tier} Clearance
              </span>
              <span className="text-[10px] text-ink-faint">Lvl {TIER_RANGE[tier]}</span>
              <span className="text-[10px] text-ink-muted italic">{TIER_DESC[tier]}</span>
            </div>

            {/* Item grid */}
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {tierItems.map((item) => {
                const canAfford = credits >= item.price;
                const meetsLevel = hasGodCard || pilotLevel >= item.lvl;
                const full = invCount >= 20;
                const isLoading = buying === item.name;
                const msg = messages[item.name];
                const locked = !meetsLevel;

                return (
                  <div
                    key={item.name}
                    className={`group relative rounded-control border ${s.border} bg-surface-sunken p-3 transition ${
                      locked ? "opacity-50" : ""
                    } ${s.glow ? `shadow-md ${s.glow}` : ""}`}
                  >
                    {/* Top row: image + name */}
                    <div className="flex items-start gap-2.5">
                      <div className={`relative h-[42px] w-[42px] shrink-0 overflow-hidden rounded border ${s.border} bg-surface-sunken`}>
                        <Image
                          src={`/equipment/${item.image}`}
                          alt={item.name}
                          width={42}
                          height={42}
                          className="object-contain"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className={`text-[12px] font-semibold leading-tight ${s.text}`}>
                          {item.name}
                        </p>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <span className={`rounded-chip px-1 py-[1px] text-[11px] font-bold uppercase ${s.badge}`}>
                            {tier}
                          </span>
                          <span className="text-[10px] text-ink-faint">Lvl {item.lvl}</span>
                        </div>
                      </div>
                      {/* Inspect button */}
                      <button
                        onClick={(e) => { e.stopPropagation(); setInspecting(item); }}
                        className="shrink-0 rounded-chip border border-edge-strong bg-surface-sunken/50 px-1.5 py-0.5 text-[10px] text-ink-muted transition hover:border-accent/40 hover:text-accent"
                        title="Inspect"
                      >
                        ?
                      </button>
                    </div>

                    {/* Stat */}
                    <div className="mt-2 flex items-center justify-between">
                      <span className={`text-[12px] font-bold ${item.slot === "weapon" ? "text-danger" : "text-sky-400"}`}>
                        {item.slot === "weapon" ? `⚔ ${item.stat} ATK` : `🛡 ${item.stat} DEF`}
                      </span>
                      <span className={`text-[12px] font-bold ${canAfford ? "text-warning" : "text-ink-muted"}`}>
                        {item.price === 0 ? "Free" : `${item.price.toLocaleString("en-US")} Cr`}
                      </span>
                    </div>

                    {/* Notes preview */}
                    <p className="mt-1 text-[10px] leading-snug text-ink-faint line-clamp-2">{item.notes}</p>

                    {/* Messages */}
                    {msg && msg.text && (
                      <p className={`mt-1 text-[10px] ${msg.ok ? "text-success" : "text-danger"}`}>
                        {msg.text}
                      </p>
                    )}

                    {/* Buy button */}
                    <button
                      onClick={() => buy(item)}
                      disabled={locked || !canAfford || full || !!buying}
                      className="mt-2 w-full rounded-chip border border-accent/40 bg-accent/10 py-1.5 text-[11px] font-medium text-accent transition hover:bg-accent/20 disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      {isLoading
                        ? "Buying..."
                        : locked
                        ? `Req. Lvl ${item.lvl}`
                        : full
                        ? "Inv Full"
                        : !canAfford
                        ? "Can't Afford"
                        : "Purchase"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* ─── Inspect Modal ─── */}
      {inspecting && (
        <div
          role="presentation"
          className="fixed inset-0 z-50 flex items-center justify-center bg-backdrop/80 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInspecting(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${inspecting.name} details`}
            className="relative w-full max-w-md ui-panel p-5 shadow-2xl"
          >
            <InspectPanel item={inspecting} onClose={() => setInspecting(null)} />
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════
   Inspect Panel — full item details
   ═══════════════════════════════════════════════ */
function InspectPanel({ item, onClose }: { item: VendorItem; onClose: () => void }) {
  const s = TIER_STYLE[item.tier];

  return (
    <div className="space-y-4">
      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute right-3 top-3 text-ink-faint transition hover:text-ink"
      >
        ✕
      </button>

      {/* Header */}
      <div className="flex items-start gap-4">
        <div className={`relative h-[64px] w-[64px] shrink-0 overflow-hidden rounded-control border-2 ${s.border} bg-surface-sunken ${s.glow ? `shadow-lg ${s.glow}` : ""}`}>
          <Image
            src={`/equipment/${item.image}`}
            alt={item.name}
            width={64}
            height={64}
            className="object-contain"
          />
        </div>
        <div>
          <h3 className={`text-lg font-bold ${s.text}`}>{item.name}</h3>
          <div className="mt-1 flex items-center gap-2">
            <span className={`rounded-chip px-1.5 py-0.5 text-[10px] font-bold uppercase ${s.badge}`}>
              {item.tier} Clearance
            </span>
            <span className="text-[11px] text-ink-muted">
              {item.slot === "weapon" ? "Weapon" : "Armor"}
            </span>
          </div>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-2">
        <StatBox
          label={item.slot === "weapon" ? "ATK Power" : "DEF Rating"}
          value={item.stat.toString()}
          color={item.slot === "weapon" ? "text-danger" : "text-sky-400"}
          icon={item.slot === "weapon" ? "⚔" : "🛡"}
        />
        <StatBox
          label="Level Required"
          value={item.lvl.toString()}
          color="text-warning"
          icon="★"
        />
        <StatBox
          label="Price"
          value={item.price === 0 ? "Free" : `${item.price.toLocaleString("en-US")} Cr`}
          color="text-warning"
          icon="◈"
        />
        <StatBox
          label="Clearance"
          value={`${item.tier} (${TIER_RANGE[item.tier]})`}
          color={s.text}
          icon="◆"
        />
      </div>

      {/* Description */}
      <div className="rounded-chip border border-edge bg-surface-sunken p-3">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-faint">Intel Report</p>
        <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">{item.notes}</p>
      </div>

      {/* Clearance info */}
      <div className={`rounded border ${s.border} ${s.bg} px-3 py-2`}>
        <p className="text-[10px] text-ink-faint">
          <span className={`font-semibold ${s.text}`}>{item.tier}</span> clearance ·{" "}
          {TIER_DESC[item.tier]} · Level range {TIER_RANGE[item.tier]}
        </p>
      </div>
    </div>
  );
}

function StatBox({ label, value, color, icon }: { label: string; value: string; color: string; icon: string }) {
  return (
    <div className="rounded-chip border border-edge bg-surface-sunken px-3 py-2">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{label}</p>
      <p className={`mt-0.5 text-[14px] font-bold ${color}`}>
        {icon} {value}
      </p>
    </div>
  );
}
