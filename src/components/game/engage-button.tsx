"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { BattleOutcome } from "@/lib/battle-engine";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import { StatTile } from "@/components/ui/stat-tile";

const ROUND_REVEAL_MS = 450;

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

interface Props {
  targetCallsign: string;
  winPct: number;
  avgRounds: number;
  avgLfRemaining: number;
}

function winTone(winPct: number): { text: string; bar: string } {
  if (winPct >= 70) return { text: "text-success", bar: "bg-success" };
  if (winPct >= 40) return { text: "text-warning", bar: "bg-warning" };
  return { text: "text-danger", bar: "bg-danger" };
}

export function EngageButton({ targetCallsign, winPct, avgRounds, avgLfRemaining }: Props) {
  const [loading, setLoading] = useState(false);
  const [outcome, setOutcome] = useState<BattleOutcome | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rewards, setRewards] = useState<{ xp: number; credits: number; confDelta: number } | null>(null);
  const [revealedRounds, setRevealedRounds] = useState(0);

  // Play the combat log back one round at a time.
  useEffect(() => {
    if (!outcome || revealedRounds >= outcome.rounds.length) return;
    const timer = setTimeout(() => setRevealedRounds((n) => n + 1), ROUND_REVEAL_MS);
    return () => clearTimeout(timer);
  }, [outcome, revealedRounds]);

  async function handleEngage() {
    if (loading) return;
    setLoading(true);
    setError(null);
    setOutcome(null);

    try {
      const res = await fetch("/api/game/battle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetCallsign }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Battle failed.");
        return;
      }

      const o = data.outcome as BattleOutcome;
      setRevealedRounds(prefersReducedMotion() ? o.rounds.length : 0);
      setOutcome(o);
      setRewards({
        xp: o.attackerXp,
        credits: o.attackerCredits,
        confDelta: o.attackerConfDelta,
      });
    } catch {
      setError("Connection error. Try again.");
    } finally {
      setLoading(false);
    }
  }

  // ── Post-battle combat log view ──
  if (outcome) {
    const won = outcome.winner === "attacker";
    const revealDone = revealedRounds >= outcome.rounds.length;
    const resultVariant = !revealDone ? "default" : won ? "success" : "danger";
    return (
      <Panel variant={resultVariant} glow className="space-y-3">
        <SectionHeader level={2} title="Combat!" eyebrow={`vs ${targetCallsign}`} />

        {/* Round-by-round log */}
        <ol className="ui-tile space-y-0.5 p-3 font-mono text-[12px] leading-relaxed">
          {outcome.rounds.slice(0, revealedRounds).map((r) => {
            const isPlayerAttacking = r.attacker !== targetCallsign;
            const attackerLabel = isPlayerAttacking ? "You" : r.attacker;
            const defenderLabel = isPlayerAttacking ? r.defender : "you";
            const isCrit = r.crit;

            return (
              <li key={r.round} className="text-ink-muted">
                <span className="text-ink-faint">{r.round}: </span>
                {attackerLabel} attacked{" "}
                <span className="font-bold text-ink">{defenderLabel}</span>{" "}
                for{" "}
                <span className={isCrit ? "font-bold text-warning" : "text-danger"}>
                  {r.damage} damage
                </span>
                {isCrit && <span className="text-warning"> [CRIT]</span>}.{" "}
                <span className="text-ink-faint">({r.defenderLfAfter} Life Force left)</span>
              </li>
            );
          })}

          {/* Final blow / terminal line */}
          {revealDone && outcome.rounds.length > 0 && (
            <li className="mt-1 italic text-warning">
              Fatal: {won ? "You terminate" : `${targetCallsign} terminates you for`}{" "}
              <span className="font-bold text-ink">{won ? targetCallsign : ""}</span>.
            </li>
          )}
        </ol>

        {!revealDone && (
          <div className="text-center">
            <ActionButton variant="secondary" size="sm" onClick={() => setRevealedRounds(outcome.rounds.length)}>
              Skip to result
            </ActionButton>
          </div>
        )}

        {/* Outcome summary: the live region stays mounted so the result is announced once revealed. */}
        <div role="status" className="space-y-2 border-t border-edge pt-3 text-[12px]">
          {revealDone && (
            <>
              <p className={`font-display text-base uppercase tracking-[0.14em] ${won ? "text-success" : "text-danger"}`}>
                {won ? `You defeated ${targetCallsign}.` : `${targetCallsign} defeated you.`}
              </p>
              {rewards && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <StatTile label="Experience earned" value={`+${rewards.xp} XP`} tone="success" />
                  {rewards.credits > 0 && (
                    <StatTile label="Credits looted" tone="warning" value={`+${rewards.credits}`} />
                  )}
                  <StatTile
                    label="Max confidence"
                    tone={rewards.confDelta >= 0 ? "accent" : "danger"}
                    value={`${rewards.confDelta >= 0 ? "+" : ""}${rewards.confDelta.toFixed(4)}`}
                  />
                </div>
              )}
            </>
          )}
        </div>

        {/* Back link */}
        <div className="pt-1 text-center">
          <Link href="/battle" className="inline-flex min-h-[44px] items-center text-[12px] font-semibold text-accent hover:underline">
            ← Back to Battle Arena
          </Link>
        </div>
      </Panel>
    );
  }

  const tone = winTone(winPct);

  // ── Pre-battle: Snoop Analysis + Engage ──
  return (
    <Panel variant="warning" glow>
      <SectionHeader level={3} tone="warning" title="Snoop Analysis" />
      <p className="mb-3 mt-2 text-[12px] leading-relaxed text-ink-muted">
        Based on a combat simulation analysis comparing your current stats, equipment,
        and loadout against this pilot&apos;s known configuration:
      </p>

      {/* Win chance meter */}
      <div className="mb-3">
        <div className="mb-1 flex items-center justify-between text-[12px]">
          <span className="text-ink-muted">Estimated Victory Chance</span>
          <span className={`font-mono font-bold ${tone.text}`}>{winPct}%</span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full bg-surface-sunken">
          <div className={`h-3 rounded-full transition-all ${tone.bar}`} style={{ width: `${winPct}%` }} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <StatTile label="Avg Rounds" value={avgRounds} />
        <StatTile label="Avg Life Force Left (Win)" value={avgLfRemaining} tone="success" />
      </div>

      <p className="mt-3 text-[12px] italic text-ink-muted">
        Simulation based on 100 engagements at full health. Actual results may vary.
      </p>

      {error && (
        <p role="alert" className="mt-3 rounded-control border border-danger/40 bg-danger/10 px-3 py-2 text-[12px] text-danger">
          {error}
        </p>
      )}

      <div className="mt-3 text-center">
        <ActionButton variant="danger" onClick={handleEngage} loading={loading} loadingLabel="Engaging...">
          {`Engage ${targetCallsign}`}
        </ActionButton>
      </div>
    </Panel>
  );
}
