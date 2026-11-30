"use client";

import { useState, useEffect, useMemo } from "react";
import { GAME_CONSTANTS } from "@/lib/constants";
import { formatGameShortDate } from "@/components/format";
import { useNow } from "@/components/use-now";

interface TrainingOption {
  key: string;
  label: string;
  cost: number;
}

interface EnergyBreakdown {
  foundation: number;
  enduranceBonus: number;
  streakBonus: number;
  max: number;
}

interface GymLogEntry {
  training: string;
  gain: number;
  energyCost: number;
  createdAt: string;
}

interface GymState {
  gymEnergy: number;
  energyBreakdown: EnergyBreakdown;
  hoursUntilReset: number;
  gymStreak: number;
  lastGymAt: string | null;
  strength: number;
  speed: number;
  endurance: number;
  panic: number;
  confidence: number;
  confidenceCap: number;
  trainingOptions: TrainingOption[];
  gymLogs: GymLogEntry[];
}

interface Props {
  initial: GymState;
  /** Server render time (epoch ms), so the first client render matches the server. */
  serverNow: number;
}

const TRAINING_DATA = {
  strength: { label: "Strength", description: "ATK/DEF power", icon: "💪", cost: 8, gain: 0.3 },
  speed: { label: "Speed", description: "Turn order advantage", icon: "⚡", cost: 8, gain: 0.3 },
  endurance: { label: "Endurance", description: "Long-fight resilience + energy pool", icon: "🛡️", cost: 5, gain: 0.02 },
  panic_control: { label: "Panic Control", description: "Reduce panic buildup", icon: "🧘", cost: 10, gain: -0.05 },
} as const;

/* ─── Helpers ─────────────────────────────────────────────────────────── */

function formatHours(h: number) {
  const hrs = Math.floor(h);
  const mins = Math.floor((h - hrs) * 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

/** Group gym logs by day and sum gains per stat */
function aggregateLogs(logs: GymLogEntry[], days: number, now: number) {
  const cutoff = now - days * 24 * 60 * 60 * 1000;
  const filtered = logs.filter((l) => new Date(l.createdAt).getTime() >= cutoff);

  const byDay: Record<string, Record<string, number>> = {};
  const totals: Record<string, number> = {};

  for (const log of filtered) {
    const day = formatGameShortDate(log.createdAt);
    if (!byDay[day]) byDay[day] = {};
    byDay[day][log.training] = (byDay[day][log.training] ?? 0) + Math.abs(log.gain);
    totals[log.training] = (totals[log.training] ?? 0) + Math.abs(log.gain);
  }

  return { byDay, totals, sessions: filtered.length };
}

const STAT_COLORS: Record<string, string> = {
  strength: "bg-red-500",
  speed: "bg-cyan-500",
  endurance: "bg-amber-500",
  panic_control: "bg-purple-500",
};

const STAT_TEXT_COLORS: Record<string, string> = {
  strength: "text-danger",
  speed: "text-accent",
  endurance: "text-warning",
  panic_control: "text-purple-400",
};

export function GymConsole({ initial, serverNow }: Props) {
  // One-minute ticks are plenty for a 7/30-day window.
  const now = useNow(serverNow, 60_000);
  const [state, setState] = useState<GymState>(initial);
  const [loading, setLoading] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gainView, setGainView] = useState<"week" | "month">("week");

  // Poll energy regen every 60s
  useEffect(() => {
    const controller = new AbortController();
    const interval = setInterval(async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/game/gym", { signal: controller.signal });
        // A failed refresh keeps the last known state; the next tick retries.
        if (!res.ok) return;
        const data = await res.json();
        if (!controller.signal.aborted) setState(data);
      } catch (err) {
        if (controller.signal.aborted) return;
        console.warn("[gym] energy refresh failed, will retry", err);
      }
    }, 60_000);
    return () => {
      clearInterval(interval);
      controller.abort();
    };
  }, []);

  async function train(trainingKey: string) {
    if (loading) return;
    setLoading(trainingKey);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch("/api/game/gym", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ training: trainingKey }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Training failed.");
        return;
      }

      setMessage(data.message);

      // Refresh full state
      const refresh = await fetch("/api/game/gym");
      if (refresh.ok) setState(await refresh.json());
    } catch {
      setError("Connection error.");
    } finally {
      setLoading(null);
    }
  }

  const { energyBreakdown: eb } = state;
  const energyPct = eb.max > 0 ? Math.min(100, (state.gymEnergy / eb.max) * 100) : 0;
  const streakBonus = 1 + state.gymStreak * GAME_CONSTANTS.GYM_STREAK_BONUS_PER_DAY;

  const gains = useMemo(
    () => aggregateLogs(state.gymLogs, gainView === "week" ? 7 : 30, now),
    [state.gymLogs, gainView, now]
  );

  // Daily activity sparkline (last 7 or 30 days)
  const dayKeys = Object.keys(gains.byDay);
  const maxDaySessions = Math.max(
    1,
    ...Object.values(gains.byDay).map((d) => Object.values(d).reduce((a, b) => a + b, 0))
  );

  return (
    <div className="space-y-4">
      {/* ── Gym Banner ─────────────────────────────────────────────── */}
      <div className="ui-panel ui-panel--warning ui-panel--glow relative overflow-hidden">
        <div className="absolute inset-0 opacity-10" style={{ background: "repeating-linear-gradient(135deg, transparent, transparent 40px, rgba(245,158,11,0.08) 40px, rgba(245,158,11,0.08) 41px)" }} />
        <div className="relative flex items-center gap-4 p-5">
          <div className="text-5xl">🏋️</div>
          <div>
            <h2 className="text-lg font-black uppercase tracking-wider text-warning">Galaxy Gym</h2>
            <p className="text-[11px] text-ink-muted">Cybernetic Performance Enhancement Facility</p>
          </div>
          <div className="ml-auto hidden sm:block text-right">
            <div className="text-[10px] uppercase tracking-widest text-ink-muted">Sector</div>
            <div className="text-sm font-bold text-warning">Training Bay</div>
          </div>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* ── LEFT — Energy & Stats ──────────────────────────────── */}
        <div className="space-y-3">
          {/* Gym Energy System */}
          <div className="ui-panel ui-panel--warning p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-warning">⚡ Gym Energy</p>
              <span className="text-[13px] font-black text-warning font-mono">
                {state.gymEnergy} / {eb.max}
              </span>
            </div>

            {/* Main energy bar */}
            <div className="h-3 w-full rounded-full bg-surface-sunken overflow-hidden mb-3">
              <div
                className={`h-3 rounded-full transition-all duration-500 ${
                  energyPct < 25 ? "bg-red-500" : energyPct < 50 ? "bg-amber-500" : "bg-emerald-500"
                }`}
                style={{ width: `${energyPct}%` }}
              />
            </div>

            {/* Energy breakdown */}
            <div className="space-y-2 mb-3">
              <p className="text-[10px] uppercase tracking-[0.15em] text-ink-faint font-semibold">Energy Composition</p>

              {/* Foundation */}
              <div>
                <div className="flex justify-between text-[10px] mb-0.5">
                  <span className="text-ink-muted">🏗️ Foundation</span>
                  <span className="text-ink-muted font-mono">{eb.foundation}</span>
                </div>
                <div className="h-1.5 rounded-full bg-surface-sunken">
                  <div className="h-1.5 rounded-full bg-slate-500" style={{ width: `${(eb.foundation / eb.max) * 100}%` }} />
                </div>
                <p className="text-[10px] text-ink-muted mt-0.5">Fixed base energy (25%)</p>
              </div>

              {/* Endurance */}
              <div>
                <div className="flex justify-between text-[10px] mb-0.5">
                  <span className="text-ink-muted">🛡️ Endurance Pool</span>
                  <span className="text-warning font-mono">{eb.enduranceBonus}</span>
                </div>
                <div className="h-1.5 rounded-full bg-surface-sunken">
                  <div className="h-1.5 rounded-full bg-amber-500" style={{ width: `${eb.max > 0 ? (eb.enduranceBonus / eb.max) * 100 : 0}%` }} />
                </div>
                <p className="text-[10px] text-ink-muted mt-0.5">Endurance × {GAME_CONSTANTS.GYM_ENERGY_PER_ENDURANCE} (50%)</p>
              </div>

              {/* Streak */}
              <div>
                <div className="flex justify-between text-[10px] mb-0.5">
                  <span className="text-ink-muted">🔥 Streak Bonus</span>
                  <span className="text-success font-mono">{eb.streakBonus}</span>
                </div>
                <div className="h-1.5 rounded-full bg-surface-sunken">
                  <div className="h-1.5 rounded-full bg-emerald-500" style={{ width: `${eb.max > 0 ? (eb.streakBonus / eb.max) * 100 : 0}%` }} />
                </div>
                <p className="text-[10px] text-ink-muted mt-0.5">+1 per streak day, max {GAME_CONSTANTS.GYM_ENERGY_MAX_STREAK} (25%)</p>
              </div>
            </div>

            {/* Reset timer */}
            <div className="ui-tile px-3 py-2 text-center">
              {state.hoursUntilReset > 0 ? (
                <>
                  <p className="text-[10px] text-ink-faint">Energy resets in</p>
                  <p className="text-sm font-bold text-accent font-mono">{formatHours(state.hoursUntilReset)}</p>
                </>
              ) : (
                <p className="text-[11px] text-success font-semibold">✓ Energy reset — Full tank!</p>
              )}
            </div>
          </div>

          {/* Streak */}
          <div className="ui-panel p-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] uppercase tracking-[0.12em] text-ink-faint">Training Streak</p>
              <span className="text-sm font-black text-success">{state.gymStreak}d</span>
            </div>
            {/* Streak progress bar to max 30 */}
            <div className="h-2 rounded-full bg-surface-sunken mb-1.5">
              <div
                className="h-2 rounded-full bg-gradient-to-r from-emerald-600 to-emerald-400 transition-all"
                style={{ width: `${Math.min(100, (state.gymStreak / 30) * 100)}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-ink-muted">
              <span>0</span>
              <span>Max: 30d</span>
            </div>
            {state.gymStreak > 0 && (
              <p className="mt-2 text-[10px] text-success">
                ×{streakBonus.toFixed(2)} training multiplier · +{eb.streakBonus} energy
              </p>
            )}
          </div>

          {/* Combat Stats */}
          <div className="ui-panel p-3">
            <p className="mb-3 text-[10px] uppercase tracking-[0.15em] text-ink-faint">Combat Stats</p>
            <div className="space-y-2">
              {[
                { label: "Strength", value: state.strength, color: "text-danger" },
                { label: "Speed", value: state.speed, color: "text-accent" },
                { label: "Endurance", value: state.endurance, color: "text-warning" },
                { label: "Panic", value: state.panic, color: "text-purple-400" },
                { label: "Confidence", value: state.confidence, cap: state.confidenceCap, color: "text-success", note: "Battle only" },
              ].map(({ label, value, cap, color, note }) => (
                <div key={label} className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-wide text-ink-faint">
                    {label}{note ? <span className="ml-1 text-[10px] text-ink-muted">({note})</span> : null}
                  </span>
                  <span className={`font-mono text-[11px] font-semibold ${color}`}>
                    {value < 1 ? value.toFixed(4) : value.toFixed(2)}{cap != null ? ` / ${cap}` : ""}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── RIGHT — Training + Graphs ───────────────────────────── */}
        <div className="space-y-3">
          {message && (
            <div className="ui-panel ui-panel--success px-4 py-3 text-[12px] text-success">
              {message}
            </div>
          )}
          {error && (
            <div className="ui-panel ui-panel--danger px-4 py-3 text-[12px] text-danger">
              {error}
            </div>
          )}

          {/* Training Programs */}
          <div className="ui-panel p-4">
            <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.15em] text-ink-muted">
              🏋️ Training Programs
            </p>
            <div className="space-y-2">
              {state.trainingOptions.map((opt) => {
                const data = TRAINING_DATA[opt.key as keyof typeof TRAINING_DATA];
                if (!data) return null;
                const canAfford = state.gymEnergy >= opt.cost;
                const isLoading = loading === opt.key;
                const effectiveGain = data.gain * streakBonus;

                return (
                  <div
                    key={opt.key}
                    className={`rounded-control border transition ${
                      canAfford
                        ? "border-edge bg-surface-sunken/50 hover:border-warning/50"
                        : "border-edge bg-surface-sunken/30 opacity-60"
                    }`}
                  >
                    <div className="p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-lg leading-none">{data.icon}</span>
                            <div>
                              <p className="text-[12px] font-semibold text-ink">{data.label}</p>
                              <p className="text-[10px] text-ink-faint">{data.description}</p>
                            </div>
                          </div>
                          <div className="mt-2 flex items-center gap-3 text-[10px]">
                            <span className={canAfford ? "text-warning" : "text-ink-faint"}>
                              ⚡ {opt.cost} energy
                            </span>
                            <span className="text-ink-faint">•</span>
                            <span className={`font-mono ${canAfford ? (STAT_TEXT_COLORS[opt.key] ?? "text-accent") : "text-ink-faint"}`}>
                              {opt.key === "panic_control"
                                ? `−${Math.abs(effectiveGain).toFixed(3)}`
                                : `+${effectiveGain.toFixed(data.gain < 1 ? 3 : 2)}`}
                              {state.gymStreak > 0 && ` (×${streakBonus.toFixed(2)})`}
                            </span>
                          </div>
                        </div>
                        <button
                          onClick={() => train(opt.key)}
                          disabled={!canAfford || !!loading}
                          className={`shrink-0 inline-flex min-h-[44px] min-w-[64px] items-center justify-center rounded-control px-3 text-[12px] font-bold uppercase tracking-wider transition ${
                            canAfford
                              ? "border border-warning/60 bg-warning/15 text-warning hover:bg-warning/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                              : "border border-edge bg-surface-sunken/40 text-ink-faint cursor-not-allowed"
                          }`}
                        >
                          {isLoading ? "..." : "Train"}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ── Gains Dashboard ─────────────────────────────────── */}
          <div className="ui-panel p-4">
            <div className="flex items-center justify-between mb-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-ink-muted">📊 Training Gains</p>
              <div className="flex gap-1">
                {(["week", "month"] as const).map((v) => (
                  <button
                    key={v}
                    onClick={() => setGainView(v)}
                    className={`inline-flex min-h-[44px] items-center rounded-control px-3 text-[11px] uppercase tracking-wider transition ${
                      gainView === v
                        ? "border border-warning/50 bg-warning/15 text-warning"
                        : "border border-edge text-ink-muted hover:text-ink"
                    }`}
                  >
                    {v === "week" ? "7d" : "30d"}
                  </button>
                ))}
              </div>
            </div>

            {gains.sessions === 0 ? (
              <div className="text-center py-6">
                <p className="text-3xl mb-2">📈</p>
                <p className="text-[11px] text-ink-muted">No training data yet. Start training to see your progress.</p>
              </div>
            ) : (
              <>
                {/* Stat totals */}
                <div className="grid grid-cols-5 gap-2 mb-4">
                  {Object.entries(TRAINING_DATA).map(([key, data]) => {
                    const total = gains.totals[key] ?? 0;
                    return (
                      <div key={key} className="ui-tile p-2 text-center">
                        <span className="text-lg block mb-0.5">{data.icon}</span>
                        <p className={`text-[11px] font-black font-mono ${STAT_TEXT_COLORS[key]}`}>
                          {total < 1 ? total.toFixed(3) : total.toFixed(1)}
                        </p>
                        <p className="text-[10px] text-ink-muted uppercase">{data.label}</p>
                      </div>
                    );
                  })}
                </div>

                {/* Activity chart */}
                <div className="mb-3">
                  <p className="text-[10px] uppercase tracking-wider text-ink-faint mb-2">Daily Activity</p>
                  <div className="flex items-end gap-1 h-16">
                    {dayKeys.length > 0 ? dayKeys.reverse().map((day) => {
                      const dayTotal = Object.values(gains.byDay[day]).reduce((a, b) => a + b, 0);
                      const pct = Math.max(4, (dayTotal / maxDaySessions) * 100);
                      return (
                        <div key={day} className="flex-1 flex flex-col items-center gap-0.5" title={`${day}: ${Object.entries(gains.byDay[day]).map(([k, v]) => `${k}: ${v.toFixed(2)}`).join(", ")}`}>
                          <div className="w-full rounded-t bg-gradient-to-t from-amber-600 to-amber-400 transition-all" style={{ height: `${pct}%`, minHeight: "3px" }} />
                          <span className="text-[10px] text-ink-muted truncate w-full text-center">{day.split(" ")[1]}</span>
                        </div>
                      );
                    }) : (
                      <p className="text-[10px] text-ink-muted w-full text-center py-4">No data</p>
                    )}
                  </div>
                </div>

                {/* Session count */}
                <div className="flex items-center justify-between ui-tile px-3 py-2">
                  <span className="text-[10px] text-ink-faint">Total Sessions ({gainView === "week" ? "7d" : "30d"})</span>
                  <span className="text-sm font-black text-warning">{gains.sessions}</span>
                </div>
              </>
            )}
          </div>

          {/* ── Tips & Info ──────────────────────────────────────── */}
          <div className="ui-panel p-3">
            <p className="mb-2 text-[10px] uppercase tracking-[0.15em] text-ink-faint">System Info</p>
            <div className="grid grid-cols-2 gap-2 text-[10px]">
              <div className="ui-tile p-2">
                <span className="text-ink-faint">Energy resets</span>
                <p className="text-ink-muted font-semibold">Every 24 hours</p>
              </div>
              <div className="ui-tile p-2">
                <span className="text-ink-faint">Streak max</span>
                <p className="text-ink-muted font-semibold">30 days (+60% bonus)</p>
              </div>
              <div className="ui-tile p-2">
                <span className="text-ink-faint">Endurance ratio</span>
                <p className="text-ink-muted font-semibold">{GAME_CONSTANTS.GYM_ENERGY_PER_ENDURANCE} energy per END</p>
              </div>
              <div className="ui-tile p-2">
                <span className="text-ink-faint">Streak break</span>
                <p className="text-ink-muted font-semibold">{'>'} 48h gap</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
