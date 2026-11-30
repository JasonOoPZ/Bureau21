"use client";

import { useState } from "react";
import { calculateATK, calculateDEF } from "@/lib/constants";

interface Props {
  pilotStrength: number;
  pilotSplit: number;
  pilotWeaponBonus: number;
  pilotArmorBonus: number;
  pilotLevel: number;
}

const STAT_CARDS = [
  {
    stat: "Strength",
    icon: "⚡",
    color: "amber",
    description:
      "Your raw combat power. Higher Strength increases both ATK and DEF before the split is applied. Grows through Gym training.",
    tip: "Strength is the foundation of all combat. Train daily to maximise it.",
  },
  {
    stat: "ATK / DEF Split",
    icon: "⚔️",
    color: "cyan",
    description:
      "Controls how your Strength is distributed between offence (ATK) and defence (DEF). 70/30 split means 70% goes to ATK and 30% to DEF.",
    tip: "Adjust your split in the Settings section of the Station. Higher ATK wins faster; higher DEF lets you survive longer.",
  },
  {
    stat: "Speed",
    icon: "💨",
    color: "violet",
    description:
      "Decides who strikes first, and gives a chance to dodge each incoming strike: 25% at equal Speed, rising with how much faster you are than the attacker, up to 40%.",
    tip: "Speed is critical in close fights. Twice your opponent's Speed doubles your dodge chance.",
  },
  {
    stat: "Confidence",
    icon: "🔥",
    color: "emerald",
    description:
      "Boosts ATK and damage output during battle. Confidence grows by winning fights and shrinks from losses. Caps at 75.",
    tip: "Chain victories to stack Confidence before challenging tough opponents.",
  },
  {
    stat: "Panic",
    icon: "💀",
    color: "red",
    description:
      "Raises the chance that enemy strikes land as critical hits (+1.5% per point, up to +15% at 10 Panic). Every lost fight adds 0.25 Panic. Stat points cannot raise it.",
    tip: "Train Panic Control at the gym after a losing streak. A panicked pilot eats far more crits.",
  },
  {
    stat: "Life Force",
    icon: "❤️",
    color: "rose",
    description:
      "Your combat HP. Reaching 0 means defeat. Restores slowly over time, via Hydroponics harvests, or Blue Herb consumables.",
    tip: "Never enter a hard fight below 50% Life Force — opponent crits can end a battle in two hits.",
  },
];

const BATTLE_TIPS = [
  { icon: "🎯", title: "Know your target", body: "Check an opponent's level requirement before fighting. Enemies 3+ levels above you deal proportionally more damage." },
  { icon: "📈", title: "Win streaks matter", body: "Back-to-back victories compound your Confidence bonus, making each subsequent fight easier. Chain easy targets first." },
  { icon: "🛡️", title: "Gear fills the gap", body: "Even a Tier 1 weapon or shield provides a flat ATK/DEF bonus that can flip a borderline fight in your favour." },
  { icon: "⏱️", title: "Timing your heals", body: "Life Force restores 1 point every 2 minutes passively. Use Hydroponics harvests to accelerate recovery before important fights." },
  { icon: "🔄", title: "Split is situational", body: "Use a high ATK split (70+) against fragile targets for fast kills. Flip to higher DEF (40 ATK / 60 DEF) when tanking strong bosses." },
];

const COLOR_MAP: Record<string, string> = {
  amber: "border-warning/40 bg-warning/15 text-warning",
  cyan: "border-accent/40 bg-accent/15 text-accent",
  violet: "border-violet-500/40 bg-violet-500/15 text-violet-300",
  emerald: "border-success/40 bg-success/15 text-success",
  red: "border-danger/40 bg-danger/15 text-danger",
  rose: "border-danger/40 bg-danger/15 text-danger",
};

export function AcademyClient({ pilotStrength, pilotSplit, pilotWeaponBonus, pilotArmorBonus, pilotLevel }: Props) {
  const [split, setSplit] = useState(pilotSplit);
  const [strength, setStrength] = useState(Math.round(pilotStrength * 10) / 10);
  const [weaponBonus, setWeaponBonus] = useState(pilotWeaponBonus);
  const [armorBonus, setArmorBonus] = useState(pilotArmorBonus);
  const [savedSplit, setSavedSplit] = useState(pilotSplit);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);

  async function saveSplit() {
    setSaving(true);
    setSaveMsg(null);
    setSaveErr(null);
    try {
      const res = await fetch("/api/game/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ atkSplit: split }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveErr(data.error ?? "Failed to save.");
        return;
      }
      setSavedSplit(split);
      setSaveMsg(data.message ?? "Split saved.");
    } catch {
      setSaveErr("Connection error.");
    } finally {
      setSaving(false);
    }
  }

  const atk = calculateATK(strength, split, weaponBonus);
  const def = calculateDEF(strength, split, armorBonus);
  const total = atk + def;
  const atkPct = total > 0 ? Math.round((atk / total) * 100) : 50;

  return (
    <div className="space-y-8">
      {/* ── Interactive Calculator ───────────────────────────────── */}
      <section className="rounded-panel border border-accent/40 bg-surface-sunken p-6">
        <h2 className="mb-1 font-[family-name:var(--font-orbitron)] text-lg font-bold text-accent">
          ATK / DEF Split Calculator
        </h2>
        <p className="mb-6 text-sm text-ink-muted">
          Adjust the sliders to see how your combat stats change. Your current values are pre-loaded.
        </p>

        <div className="grid gap-6 sm:grid-cols-2">
          {/* Strength */}
          <div>
            <label className="mb-1 flex justify-between text-xs text-ink-muted">
              <span>Strength</span>
              <span className="text-warning">{strength.toFixed(1)}</span>
            </label>
            <input
              type="range" min={1} max={50} step={0.1}
              value={strength}
              onChange={(e) => setStrength(parseFloat(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>

          {/* Split */}
          <div>
            <label className="mb-1 flex justify-between text-xs text-ink-muted">
              <span>ATK Split</span>
              <span className="text-accent">{split}% ATK / {100 - split}% DEF</span>
            </label>
            <input
              type="range" min={10} max={90} step={5}
              value={split}
              onChange={(e) => setSplit(parseInt(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>

          {/* Weapon bonus */}
          <div>
            <label className="mb-1 flex justify-between text-xs text-ink-muted">
              <span>Weapon Bonus (flat ATK)</span>
              <span className="text-violet-300">+{weaponBonus}</span>
            </label>
            <input
              type="range" min={0} max={20}
              value={weaponBonus}
              onChange={(e) => setWeaponBonus(parseInt(e.target.value))}
              className="w-full accent-violet-400"
            />
          </div>

          {/* Armor bonus */}
          <div>
            <label className="mb-1 flex justify-between text-xs text-ink-muted">
              <span>Armor Bonus (flat DEF)</span>
              <span className="text-success">+{armorBonus}</span>
            </label>
            <input
              type="range" min={0} max={20}
              value={armorBonus}
              onChange={(e) => setArmorBonus(parseInt(e.target.value))}
              className="w-full accent-emerald-400"
            />
          </div>
        </div>

        {/* Result bar */}
        <div className="mt-6 rounded-control border border-edge-strong bg-surface-sunken p-4">
          <div className="mb-3 flex items-center justify-between text-sm font-semibold">
            <span className="text-danger">ATK {atk}</span>
            <span className="text-ink-muted text-xs">Total Power: {total}</span>
            <span className="text-blue-400">DEF {def}</span>
          </div>
          <div className="h-4 w-full overflow-hidden rounded-full bg-edge">
            <div
              className="h-full rounded-full bg-gradient-to-r from-red-500 to-red-400 transition-all duration-300"
              style={{ width: `${atkPct}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between text-xs text-ink-faint">
            <span>← More Defence</span>
            <span>More Offence →</span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-3 text-center text-sm">
          <div className="rounded-control border border-danger/40 bg-danger/15 px-3 py-2">
            <div className="text-lg font-bold text-danger">{atk}</div>
            <div className="text-xs text-ink-muted">Attack</div>
          </div>
          <div className="rounded-control border border-edge-strong bg-edge/30 px-3 py-2">
            <div className="text-lg font-bold text-ink">{total}</div>
            <div className="text-xs text-ink-muted">Total Power</div>
          </div>
          <div className="rounded-control border border-blue-500/40 bg-blue-500/15 px-3 py-2">
            <div className="text-lg font-bold text-blue-400">{def}</div>
            <div className="text-xs text-ink-muted">Defence</div>
          </div>
        </div>

        {pilotLevel < 5 && (
          <p className="mt-4 rounded-control border border-warning/40 bg-warning/15 px-3 py-2 text-xs text-warning">
            Tip: At your current level, focus on Strength training first — even a 1.0 increase in Strength is worth more than tweaking the split.
          </p>
        )}

        {/* Save ATK/DEF Split */}
        <div className="mt-4 flex items-center justify-between gap-3 rounded-control border border-accent/40 bg-accent/10 p-3">
          <div className="text-xs text-ink-muted">
            {split === savedSplit ? (
              <span className="text-success">✓ Active split: {savedSplit}% ATK / {100 - savedSplit}% DEF</span>
            ) : (
              <span className="text-warning">Unsaved change: {split}% ATK / {100 - split}% DEF</span>
            )}
          </div>
          <button
            onClick={saveSplit}
            disabled={saving || split === savedSplit}
            className="shrink-0 rounded-chip border border-accent/40 bg-accent/10 px-3 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent/15 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving ? "Saving…" : "Save Split"}
          </button>
        </div>
        {saveMsg && <p className="mt-2 text-xs text-success">{saveMsg}</p>}
        {saveErr && <p className="mt-2 text-xs text-danger">{saveErr}</p>}
      </section>

      {/* ── Stat Reference Cards ─────────────────────────────────── */}
      <section>
        <h2 className="mb-4 font-[family-name:var(--font-orbitron)] text-lg font-bold text-ink">
          Stat Guide
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {STAT_CARDS.map((card) => (
            <div key={card.stat} className={`rounded-panel border p-4 ${COLOR_MAP[card.color]}`}>
              <div className="mb-2 flex items-center gap-2">
                <span className="text-xl">{card.icon}</span>
                <span className="font-[family-name:var(--font-orbitron)] text-sm font-semibold">{card.stat}</span>
              </div>
              <p className="mb-3 text-xs leading-relaxed text-ink-muted">{card.description}</p>
              <p className="border-t border-edge-strong pt-2 text-xs italic text-ink-muted">
                {card.tip}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Battle Strategy Tips ─────────────────────────────────── */}
      <section>
        <h2 className="mb-4 font-[family-name:var(--font-orbitron)] text-lg font-bold text-ink">
          Combat Strategy
        </h2>
        <div className="space-y-3">
          {BATTLE_TIPS.map((tip) => (
            <div key={tip.title} className="flex gap-4 ui-panel px-4 py-3">
              <span className="mt-0.5 text-2xl">{tip.icon}</span>
              <div>
                <div className="mb-1 text-sm font-semibold text-ink">{tip.title}</div>
                <div className="text-xs leading-relaxed text-ink-muted">{tip.body}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
