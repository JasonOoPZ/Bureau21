import { describe, expect, it } from "vitest";
import { CASINO_EDGE_BAND, CASINO_PAYOUTS } from "@/lib/balance";
import { playCoinFlip, playDice, playSlots, playUnderbelly, SLOT_WEIGHTS } from "@/lib/casino";
import { crashPointFromUniform, resolveCashOut } from "@/lib/casino-crash";
import type { Rng } from "@/lib/secure-random";

/**
 * Exact expected value of every wager game, computed by enumerating every
 * outcome through the real game functions (rolls are fed in, so the payout
 * table under test is the one the routes use). House edge = 1 - EV / bet.
 * A bet of 100 keeps every payout an exact integer.
 */
const BET = 100;

function seq(...values: number[]): Rng {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

function expectEdgeInBand(edge: number) {
  expect(edge).toBeGreaterThanOrEqual(CASINO_EDGE_BAND.MIN);
  expect(edge).toBeLessThanOrEqual(CASINO_EDGE_BAND.MAX);
}

/** A uniform roll that lands a die on `face` (1-6). */
const dieRoll = (face: number) => (face - 0.5) / 6;

describe("casino house edge (exact, enumerated)", () => {
  it.each(["over", "under", "seven"] as const)("dice %s: edge within 3-6%%", (choice) => {
    let ev = 0;
    for (let a = 1; a <= 6; a++) {
      for (let b = 1; b <= 6; b++) {
        const result = playDice(BET, choice, seq(dieRoll(a), dieRoll(b)));
        expect(result.total).toBe(a + b);
        ev += result.payout / 36;
      }
    }
    const edge = 1 - ev / BET;
    expect(edge).toBeCloseTo(1 / 24, 10); // 4.17% for all three bets
    expectEdgeInBand(edge);
  });

  it("coin flip: edge within 3-6%", () => {
    const ev = (playCoinFlip(BET, "heads", () => 0.25).payout + playCoinFlip(BET, "heads", () => 0.75).payout) / 2;
    const edge = 1 - ev / BET;
    expect(edge).toBeCloseTo(0.04, 10);
    expectEdgeInBand(edge);
  });

  it("slots: edge within 3-6% over all 216 weighted reel combinations", () => {
    const total = SLOT_WEIGHTS.reduce((sum, w) => sum + w, 0);
    // A roll in the middle of symbol i's band of the weighted pick.
    const symbolRoll = (i: number) => {
      const before = SLOT_WEIGHTS.slice(0, i).reduce((sum, w) => sum + w, 0);
      return (before + SLOT_WEIGHTS[i] / 2) / total;
    };
    let ev = 0;
    let probability = 0;
    for (let a = 0; a < SLOT_WEIGHTS.length; a++) {
      for (let b = 0; b < SLOT_WEIGHTS.length; b++) {
        for (let c = 0; c < SLOT_WEIGHTS.length; c++) {
          const p = (SLOT_WEIGHTS[a] * SLOT_WEIGHTS[b] * SLOT_WEIGHTS[c]) / total ** 3;
          ev += p * playSlots(BET, seq(symbolRoll(a), symbolRoll(b), symbolRoll(c))).payout;
          probability += p;
        }
      }
    }
    const edge = 1 - ev / BET;
    expect(probability).toBeCloseTo(1, 12);
    expect(edge).toBeCloseTo(0.0524, 4);
    expectEdgeInBand(edge);
  });

  it("underbelly: edge within 3-6%", () => {
    const win = playUnderbelly(BET, () => 0);
    const lose = playUnderbelly(BET, () => 0.999);
    expect(win.won).toBe(true);
    expect(lose.won).toBe(false);
    const p = CASINO_PAYOUTS.UNDERBELLY_WIN_CHANCE;
    const ev = p * win.payout + (1 - p) * lose.payout;
    const edge = 1 - ev / BET;
    expect(edge).toBeCloseTo(0.046, 10);
    expectEdgeInBand(edge);
  });

  it.each([1.06, 1.5, 2, 3.33, 10, 50, 100])("void runner: cashing out at %sx has a 3%% edge", (target) => {
    // P(crash point >= target) = 0.97 / target: the uniform threshold is
    // r* = 1 - 0.97 / target. Check the real crash-point function flips there.
    const winChance = (1 - CASINO_PAYOUTS.CRASH_HOUSE_EDGE) / target;
    const threshold = 1 - winChance;
    expect(crashPointFromUniform(threshold + 1e-9)).toBeGreaterThanOrEqual(target);
    expect(crashPointFromUniform(threshold - 1e-6)).toBeLessThan(target);

    // Find the elapsed time at which the multiplier reaches the target.
    const elapsedMs = (Math.log(target) / 0.12) * 1000 + 1;
    const cashOut = resolveCashOut(BET, elapsedMs, target);
    expect(cashOut.won).toBe(true);

    const ev = winChance * cashOut.payout;
    const edge = 1 - ev / BET;
    expect(edge).toBeCloseTo(0.03, 2);
    expectEdgeInBand(edge);
  });
});
