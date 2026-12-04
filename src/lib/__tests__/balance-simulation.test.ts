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

  // +1 level pairs across the range: some cross a vendor gear step (5->6,
  // 10->11), some do not (8->9, 20->21, 30->31).
  const PLUS_ONE: ReadonlyArray<[number, number]> = [[6, 5], [9, 8], [11, 10], [21, 20], [31, 30]];
  const PLUS_THREE: ReadonlyArray<[number, number]> = [[8, 5], [13, 10], [23, 20], [33, 30]];

  it("a 1-level lead wins 75-85% on average across levels, and never all of them", () => {
    const rates = PLUS_ONE.map(([a, d]) => simulate(a, d).attackerWinRate);
    const average = rates.reduce((sum, r) => sum + r, 0) / rates.length;

    expect(average).toBeGreaterThanOrEqual(0.75);
    expect(average).toBeLessThanOrEqual(0.85);
    for (const rate of rates) expect(rate).toBeLessThan(0.995);
  });

  it("a 3-level lead wins 95%+ at every level, in either direction", () => {
    for (const [a, d] of PLUS_THREE) {
      expect(simulate(a, d).attackerWinRate).toBeGreaterThanOrEqual(0.95);
      expect(simulate(d, a).attackerWinRate).toBeLessThanOrEqual(0.05);
    }
  });

  it("equal levels stay a coin flip in 5-10 rounds at every level", () => {
    for (const level of [5, 20, 30]) {
      const result = simulate(level, level);
      expect(result.attackerWinRate).toBeGreaterThan(0.45);
      expect(result.attackerWinRate).toBeLessThan(0.55);
      expect(result.avgRounds).toBeGreaterThanOrEqual(5);
      expect(result.avgRounds).toBeLessThanOrEqual(10);
    }
  });

  it("prints the table quoted in docs/balance.md", () => {
    if (!process.env.BALANCE_REPORT) return;
    const rows = [
      [10, 10],
      [5, 5],
      [20, 20],
      [30, 30],
      ...PLUS_ONE,
      [12, 10],
      ...PLUS_THREE,
      [10, 13],
      [10, 7],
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
