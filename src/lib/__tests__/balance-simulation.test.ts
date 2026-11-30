import { describe, expect, it } from "vitest";
import { resolvePvpBattle } from "@/lib/battle-engine";
import { pitEntryFee, pitOpponent, pitPurse, referencePilot } from "@/lib/fight-pit";
import type { Rng } from "@/lib/secure-random";

/**
 * Deterministic balance simulation (numbers quoted in docs/balance.md).
 * mulberry32: a tiny seeded PRNG, so every run gives the same results.
 */
function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIGHTS = 10_000;
const SEED = 21;

interface SimResult {
  attackerWinRate: number;
  avgRounds: number;
  timeoutRate: number;
}

/** Rounds are counted as exchanges (round numbers), not individual strikes. */
function simulate(attackerLevel: number, defenderLevel: number, fights = FIGHTS): SimResult {
  const rng = mulberry32(SEED);
  const attacker = referencePilot(attackerLevel, "A");
  const defender = referencePilot(defenderLevel, "D");
  let wins = 0;
  let rounds = 0;
  let timeouts = 0;
  for (let i = 0; i < fights; i++) {
    const outcome = resolvePvpBattle(attacker, defender, undefined, undefined, rng);
    if (outcome.winner === "attacker") wins++;
    const last = outcome.rounds.at(-1)?.round ?? 0;
    rounds += last;
    if (outcome.attackerLfAfter > 1 && outcome.defenderLfAfter > 1) timeouts++;
  }
  return { attackerWinRate: wins / fights, avgRounds: rounds / fights, timeoutRate: timeouts / fights };
}

describe("PvP balance simulation (seeded, 10k fights per matchup)", () => {
  it("evenly matched level-10 pilots finish in 5-10 rounds with a near coin-flip result", () => {
    const result = simulate(10, 10);

    expect(result.avgRounds).toBeGreaterThanOrEqual(5);
    expect(result.avgRounds).toBeLessThanOrEqual(10);
    expect(result.attackerWinRate).toBeGreaterThan(0.4);
    expect(result.attackerWinRate).toBeLessThan(0.65);
    expect(result.timeoutRate).toBeLessThan(0.02);
  });

  it("a 3-level edge (stats + a gear step) wins almost every fight in either direction", () => {
    const up = simulate(13, 10);
    const down = simulate(10, 13);

    expect(up.attackerWinRate).toBeGreaterThan(0.9);
    expect(down.attackerWinRate).toBeLessThan(0.1);
  });

  it("fights stay short at other levels too", () => {
    for (const level of [5, 20, 30]) {
      const result = simulate(level, level, 2_000);
      expect(result.avgRounds).toBeGreaterThanOrEqual(4);
      expect(result.avgRounds).toBeLessThanOrEqual(12);
    }
  });

  it("prints the table quoted in docs/balance.md", () => {
    if (!process.env.BALANCE_REPORT) return;
    const rows = [
      [10, 10],
      [13, 10],
      [10, 13],
      [9, 8],
      [11, 10],
      [12, 10],
      [7, 10],
      [10, 7],
      [5, 5],
      [20, 20],
      [30, 30],
    ].map(([a, d]) => ({ attacker: a, defender: d, ...simulate(a, d) }));
    process.stdout.write(`${JSON.stringify(rows)}\n`);

    // Fight Pit: win rate against each opponent offset, and net credits per fight.
    for (const level of [1, 10]) {
      const offsets = [-2, -1, 0, 1, 2].map((offset) => Math.max(1, level + offset));
      const winRates = offsets.map((opp) => {
        const rng = mulberry32(SEED);
        let wins = 0;
        for (let i = 0; i < FIGHTS; i++) {
          if (resolvePvpBattle(referencePilot(level), pitOpponent(opp), undefined, undefined, rng).winner === "attacker") wins++;
        }
        return wins / FIGHTS;
      });
      const fee = pitEntryFee(level);
      const netPerFight =
        offsets.reduce((sum, opp, i) => sum + winRates[i] * pitPurse(opp) - (1 - winRates[i]) * fee, 0) / offsets.length;
      process.stdout.write(`${JSON.stringify({ pitLevel: level, offsets, winRates, fee, netPerFight })}\n`);
    }
  });
});
