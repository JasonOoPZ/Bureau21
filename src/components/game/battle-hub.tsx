"use client";

import { useState } from "react";
import Link from "next/link";
import type { BattleOutcome } from "@/lib/battle-engine";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import { StatTile } from "@/components/ui/stat-tile";

interface Props {
  initialLogs: Array<{
    id: string;
    opponentName: string;
    result: string;
    xpGained: number;
    creditsGained: number;
    roundsCount: number;
    createdAt: string;
  }>;
  pilotLevel: number;
  watchlistCount: number;
  initialTarget?: string;
}

const LINK_CLASS = "font-semibold text-accent underline decoration-accent/40 underline-offset-2 hover:decoration-accent";
const CHIP_LINK_CLASS =
  "inline-flex min-h-[44px] items-center rounded-control border border-edge px-3 text-[12px] font-semibold text-accent transition-colors hover:border-accent/60";

export function BattleHub({ initialLogs, pilotLevel, watchlistCount, initialTarget }: Props) {
  const [callsign, setCallsign] = useState(initialTarget ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<BattleOutcome | null>(null);
  const [logs, setLogs] = useState(initialLogs);

  async function handleFight(e: React.FormEvent) {
    e.preventDefault();
    if (!callsign.trim() || loading) return;
    setLoading(true);
    setError(null);
    setOutcome(null);

    try {
      const res = await fetch("/api/game/battle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetCallsign: callsign.trim() }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Battle failed.");
        return;
      }

      setOutcome(data.outcome as BattleOutcome);

      if (data.outcome) {
        setLogs((prev) => [
          {
            id: Date.now().toString(),
            opponentName: callsign.trim(),
            result: data.outcome.winner === "attacker" ? "win" : "loss",
            xpGained: data.outcome.attackerXp,
            creditsGained: data.outcome.attackerCredits,
            roundsCount: data.outcome.totalRounds,
            createdAt: new Date().toISOString(),
          },
          ...prev.slice(0, 9),
        ]);
      }
    } catch {
      setError("Connection error. Try again.");
    } finally {
      setLoading(false);
    }
  }

  const won = outcome?.winner === "attacker";

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {/* ── Watchlist ── */}
        <Panel>
          <SectionHeader level={2} tone="danger" title="Watchlist" />
          <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">
            Your watchlist is used to keep an eye on other pilots that you&apos;d like to engage
            regularly, or anyone you want to keep in mind as a hostile.
            {watchlistCount > 0 && (
              <span className="text-ink-faint"> ({watchlistCount} pilot{watchlistCount !== 1 ? "s" : ""} tracked)</span>
            )}
          </p>
          <p className="mt-2 text-[12px] text-ink-muted">View or update your watchlist.</p>
          <div className="mt-2">
            <Link href="/battle/watchlist" className={CHIP_LINK_CLASS}>
              List
            </Link>
          </div>
        </Panel>

        {/* ── Pilot Scanner ── */}
        <Panel>
          <SectionHeader level={2} tone="danger" title="Pilot Scanner" />
          <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">
            Use the Scanner to search for other pilots using various criteria. Clicking{" "}
            <span className="font-semibold text-ink">Cached</span> repeats your most recent scan.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Link href="/battle/scanner" className={CHIP_LINK_CLASS}>
              Scan
            </Link>
            <Link href="/battle/scanner?cached=true" className={CHIP_LINK_CLASS}>
              Cached
            </Link>
          </div>
        </Panel>
      </div>

      {/* ── Engage a Pilot ── */}
      <Panel variant="danger" glow>
        <SectionHeader level={2} tone="danger" title="Engage a Pilot" />
        <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">
          Combat is a way of life on Sol Prime. Enter a full or partial callsign or pilot ID
          below to search for possible targets.{" "}
          (Change <Link href="/battle/settings" className={LINK_CLASS}>combat settings</Link>).{" "}
          If you&apos;re not quite ready to fight, pay a visit to the{" "}
          <Link href="/battle/simulator" className={LINK_CLASS}>Combat Simulator</Link>{" "}
          to train.
        </p>

        <form onSubmit={handleFight} className="mt-3 flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <label htmlFor="battle-target" className="shrink-0 text-[12px] text-ink-muted">
            Target:
          </label>
          <input
            id="battle-target"
            aria-label="Target callsign"
            type="text"
            value={callsign}
            onChange={(e) => setCallsign(e.target.value)}
            placeholder="Enter callsign..."
            maxLength={40}
            className="min-h-[44px] min-w-0 flex-1 rounded-control border border-edge bg-surface-sunken px-3 text-base text-ink placeholder:text-ink-faint focus:border-accent/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 sm:text-[13px]"
          />
          <ActionButton
            type="submit"
            variant="danger"
            disabled={!callsign.trim()}
            loading={loading}
            loadingLabel="Engaging"
            className="w-full sm:w-auto"
          >
            Fight
          </ActionButton>
        </form>

        {error && (
          <p role="alert" className="mt-3 rounded-control border border-danger/40 bg-danger/10 px-3 py-2 text-[12px] text-danger">
            {error}
          </p>
        )}
      </Panel>

      {/* Stays mounted so the result is announced when it arrives. */}
      <p role="status" className="sr-only">
        {outcome ? (won ? "Victory" : "Defeated") : ""}
      </p>

      {/* ── Battle Outcome ── */}
      {outcome && (
        <Panel variant={won ? "success" : "danger"} glow className="space-y-3">
          <p
            aria-hidden="true"
            className={`font-display text-lg uppercase tracking-[0.2em] ${won ? "text-success" : "text-danger"}`}
          >
            {won ? "Victory" : "Defeated"}
          </p>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <StatTile label="Rounds" value={outcome.totalRounds} tone="success" />
            <StatTile label="Experience" value={`+${outcome.attackerXp} XP`} tone="success" />
            {outcome.attackerCredits > 0 && (
              <StatTile label="Credits" value={`+${outcome.attackerCredits}`} tone="warning" />
            )}
            <StatTile
              label="Confidence"
              value={`${outcome.attackerConfDelta > 0 ? "+" : ""}${outcome.attackerConfDelta}`}
              tone={outcome.attackerConfDelta > 0 ? "accent" : "danger"}
            />
          </div>

          <div>
            <p className="mb-1 text-[11px] uppercase tracking-[0.14em] text-ink-faint">Combat Log</p>
            <pre className="ui-tile max-h-48 overflow-y-auto whitespace-pre-wrap p-2 font-mono text-[11px] leading-relaxed text-ink-muted">
              {outcome.logText}
            </pre>
          </div>
        </Panel>
      )}

      {/* ── Recent Battles ── */}
      {logs.length > 0 && (
        <Panel padding="sm">
          <SectionHeader level={2} title="Recent Engagements" className="mb-2" />
          <ul className="max-h-56 space-y-1 overflow-y-auto">
            {logs.map((log) => {
              const isWin = log.result === "win";
              return (
                <li key={log.id} className="ui-tile flex items-center justify-between gap-2 px-2 py-1.5 text-[12px]">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`rounded-chip px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                        isWin ? "bg-success/15 text-success" : "bg-danger/15 text-danger"
                      }`}
                    >
                      {log.result}
                    </span>
                    <span className="truncate text-ink">vs {log.opponentName}</span>
                  </div>
                  <div className="shrink-0 tabular-nums text-ink-faint">
                    +{log.xpGained} XP · {log.roundsCount}r
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}

      {/* ── Back ── */}
      <div className="text-center">
        <Link href="/lobby" className="inline-flex min-h-[44px] items-center text-[12px] text-accent hover:underline">
          ← Back
        </Link>
      </div>
    </div>
  );
}
