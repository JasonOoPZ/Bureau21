"use client";

import { useRef, useState } from "react";
import { CASINO_PAYOUTS } from "@/lib/balance";

const WIN_PCT = Math.round(CASINO_PAYOUTS.UNDERBELLY_WIN_CHANCE * 100);

interface RollResult {
  won: boolean;
  bet: number;
  creditDelta: number;
  newCredits: number;
  die1: number;
  die2: number;
  diceTotal: number;
  message: string;
}

const DIE_FACES: Record<number, string> = {
  1: "⚀", 2: "⚁", 3: "⚂", 4: "⚃", 5: "⚄", 6: "⚅",
};

const QUICK_BETS = [10, 25, 50, 100, 250, 500];

interface Props {
  initialCredits: number;
  pilotLevel: number;
  hasGodCard?: boolean;
}

export function UnderbellyClient({ initialCredits, pilotLevel, hasGodCard }: Props) {
  const [credits, setCredits] = useState(initialCredits);
  const [bet, setBet] = useState(25);
  const [rolling, setRolling] = useState(false);
  const [result, setResult] = useState<RollResult | null>(null);
  const [history, setHistory] = useState<(RollResult & { id: number })[]>([]);
  const nextHistoryId = useRef(0);
  const [error, setError] = useState<string | null>(null);

  const UNLOCK_LEVEL = 5;
  const locked = !hasGodCard && pilotLevel < UNLOCK_LEVEL;

  const roll = async () => {
    if (locked) return;
    if (bet < 10 || bet > 500) return;
    if (credits < bet) {
      setError("Not enough credits.");
      return;
    }
    setError(null);
    setRolling(true);
    try {
      const res = await fetch("/api/game/underbelly", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bet }),
      });
      const data: RollResult = await res.json();
      if (!res.ok) throw new Error((data as unknown as { error: string }).error);
      setResult(data);
      setCredits(data.newCredits);
      const id = nextHistoryId.current++;
      setHistory((h) => [{ ...data, id }, ...h].slice(0, 10));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Roll failed.");
    } finally {
      setRolling(false);
    }
  };

  if (locked) {
    return (
      <div className="ui-tile p-8 text-center">
        <div className="mb-3 text-4xl">🔒</div>
        <h3 className="mb-2 font-[family-name:var(--font-orbitron)] text-lg font-bold text-ink-muted">
          Access Restricted
        </h3>
        <p className="text-sm text-ink-muted">
          The Underbelly requires Level {UNLOCK_LEVEL}. You are Level {pilotLevel}.
        </p>
        <p className="mt-2 text-xs text-ink-faint">
          Keep training and fighting to unlock this district.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Credits strip */}
      <div className="ui-panel p-4 flex items-center justify-between">
        <span className="text-sm text-ink-muted">Your Credits</span>
        <span className="font-[family-name:var(--font-orbitron)] text-xl font-bold text-warning">
          {credits.toLocaleString("en-US")} cr
        </span>
      </div>

      {/* Dice game */}
      <div className="rounded-panel border border-purple-500/40 bg-surface-sunken p-6">
        <h2 className="mb-1 font-[family-name:var(--font-orbitron)] text-base font-bold text-purple-300">
          Double or Nothing Dice
        </h2>
        <p className="mb-6 text-xs text-ink-faint">
          Roll two dice against the house. Win chance: {WIN_PCT}% · Payout: {CASINO_PAYOUTS.UNDERBELLY_MULTIPLIER}× your bet.
        </p>

        {/* Dice display */}
        <div className="mb-6 flex items-center justify-center gap-6">
          <div
            className={`flex h-20 w-20 items-center justify-center rounded-panel border-2 text-5xl transition-all
              ${result ? (result.won ? "border-success/60 bg-success/15" : "border-danger/60 bg-danger/15") : "border-edge-strong bg-edge"}`}
          >
            {rolling ? "🎲" : result ? DIE_FACES[result.die1] : "⚀"}
          </div>
          <span className="text-2xl text-ink-faint">+</span>
          <div
            className={`flex h-20 w-20 items-center justify-center rounded-panel border-2 text-5xl transition-all
              ${result ? (result.won ? "border-success/60 bg-success/15" : "border-danger/60 bg-danger/15") : "border-edge-strong bg-edge"}`}
          >
            {rolling ? "🎲" : result ? DIE_FACES[result.die2] : "⚁"}
          </div>
          {result && (
            <div className="ml-4 text-center">
              <div className="text-3xl font-black text-ink">{result.diceTotal}</div>
              <div className="text-xs text-ink-faint">Total</div>
            </div>
          )}
        </div>

        {/* RESULT MESSAGE */}
        {result && (
          <div
            className={`mb-4 rounded-control border px-4 py-3 text-center text-sm font-semibold
              ${result.won
                ? "border-success/40 bg-success/15 text-success"
                : "border-danger/40 bg-danger/15 text-danger"}`}
          >
            {result.message}
            <div className="mt-1 text-xs font-normal text-ink-muted">
              {result.won
                ? `+${result.creditDelta} credits`
                : `${result.creditDelta} credits`}
            </div>
          </div>
        )}

        {/* Bet input */}
        <div className="mb-4">
          <label className="mb-2 flex justify-between text-xs text-ink-muted">
            <span>Bet Amount</span>
            <span className="text-warning">{bet} cr</span>
          </label>
          <input
            type="range" min={10} max={Math.min(500, credits)} step={5}
            value={Math.min(bet, credits)}
            onChange={(e) => setBet(parseInt(e.target.value))}
            className="w-full accent-purple-400"
            disabled={rolling}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            {QUICK_BETS.map((q) => (
              <button
                key={q}
                onClick={() => setBet(Math.min(q, credits))}
                disabled={credits < q || rolling}
                className={`rounded-control px-3 py-1 text-xs font-semibold transition-colors
                  ${bet === q
                    ? "bg-purple-700 text-white"
                    : "border border-edge-strong text-ink-muted hover:border-purple-600 hover:text-purple-300"}
                  disabled:opacity-40 disabled:cursor-not-allowed`}
              >
                {q} cr
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={roll}
          disabled={rolling || credits < bet || bet < 10}
          className="w-full rounded-control bg-purple-700 py-3 text-sm font-bold text-white hover:bg-purple-600 disabled:opacity-60 transition-colors"
        >
          {rolling ? "Rolling…" : `Roll for ${bet} cr`}
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-panel border border-danger/40 bg-danger/15 p-3 text-sm text-danger">
          {error}
        </div>
      )}

      {/* History */}
      {history.length > 0 && (
        <div className="ui-panel p-4">
          <h3 className="mb-3 text-sm font-semibold text-ink-muted">Recent Rolls</h3>
          <div className="space-y-2">
            {history.map((h) => (
              <div key={h.id} className="flex items-center justify-between text-xs">
                <span className="text-ink-faint">
                  {DIE_FACES[h.die1]} {DIE_FACES[h.die2]} — Total {h.diceTotal} — bet {h.bet} cr
                </span>
                <span className={h.won ? "text-success font-semibold" : "text-danger"}>
                  {h.won ? `+${h.creditDelta}` : h.creditDelta} cr
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* House rules */}
      <div className="ui-panel p-4">
        <h3 className="mb-3 text-sm font-semibold text-ink">House Rules</h3>
        <ul className="space-y-2 text-xs text-ink-muted">
          <li className="flex gap-2"><span className="text-purple-400">▸</span> The house wins {100 - WIN_PCT}% of rolls. Payout is {CASINO_PAYOUTS.UNDERBELLY_MULTIPLIER}× your stake on a win.</li>
          <li className="flex gap-2"><span className="text-purple-400">▸</span> Minimum bet: 10 credits. Maximum bet: 500 credits per roll.</li>
          <li className="flex gap-2"><span className="text-purple-400">▸</span> You cannot bet more than your current credit balance.</li>
          <li className="flex gap-2"><span className="text-purple-400">▸</span> No cooldowns — but the house edge compounds fast. Gamble responsibly, Operator.</li>
        </ul>
      </div>
    </div>
  );
}
