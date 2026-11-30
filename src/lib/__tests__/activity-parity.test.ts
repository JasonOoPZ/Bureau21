import { describe, expect, it } from "vitest";
import {
  CREDITS_PER_ORE,
  EXPLORATION_BALANCE,
  FISHING_BALANCE,
  MINING_BALANCE,
  pickWeighted,
  SMUGGLER_BALANCE,
} from "@/lib/balance";

/**
 * Expected credits per point of motivation for each motivation activity,
 * computed exactly from the tables in balance.ts. Ore is valued at the
 * refinery price; herbs and XP are not counted.
 */
const sumChance = (table: readonly { chance: number }[]) => table.reduce((sum, e) => sum + e.chance, 0);
const mean = (min: number, max: number) => (min + max) / 2;

/** Smuggler EV for a pilot holding `credits` (the bust fine is a share of the balance). */
function smugglerPerMotivation(credits: number): number {
  const fine = Math.min(SMUGGLER_BALANCE.FINE_MAX, Math.floor(credits * SMUGGLER_BALANCE.FINE_RATIO));
  const ev = SMUGGLER_BALANCE.OUTCOMES.reduce(
    (sum, o) => sum + o.chance * (o.key === "busted" ? -fine : o.credits),
    0
  );
  return ev / SMUGGLER_BALANCE.MOTIVATION_COST;
}

const fishingPerMotivation =
  FISHING_BALANCE.CATCHES.reduce((sum, c) => sum + c.chance * c.credits, 0) / FISHING_BALANCE.MOTIVATION_COST;

const miningPerMotivation =
  (mean(MINING_BALANCE.CONTRACT_CREDITS_MIN, MINING_BALANCE.CONTRACT_CREDITS_MAX) +
    CREDITS_PER_ORE * mean(MINING_BALANCE.ORE_MIN, MINING_BALANCE.ORE_MAX) +
    MINING_BALANCE.FINDS.reduce((sum, f) => sum + f.chance * (f.credits + CREDITS_PER_ORE * f.ore), 0)) /
  MINING_BALANCE.MOTIVATION_COST;

const explorationPerMotivation =
  EXPLORATION_BALANCE.EVENTS.reduce((sum, e) => sum + e.chance * (e.credits + CREDITS_PER_ORE * e.ore), 0) /
  EXPLORATION_BALANCE.MOTIVATION_COST;

describe("motivation activity parity", () => {
  it("every outcome table's chances sum to 1", () => {
    for (const table of [SMUGGLER_BALANCE.OUTCOMES, FISHING_BALANCE.CATCHES, MINING_BALANCE.FINDS, EXPLORATION_BALANCE.EVENTS]) {
      expect(sumChance(table)).toBeCloseTo(1, 12);
    }
  });

  it("pays the expected credits per motivation", () => {
    expect(smugglerPerMotivation(0)).toBeCloseTo(6.8, 10);
    expect(smugglerPerMotivation(10_000)).toBeCloseTo(6.2, 10);
    expect(fishingPerMotivation).toBeCloseTo(6.675, 10);
    expect(miningPerMotivation).toBeCloseTo(6.6133, 4);
    expect(explorationPerMotivation).toBeCloseTo(6.3525, 10);
  });

  it("keeps every activity within 1.5x of every other", () => {
    const rates = [
      smugglerPerMotivation(0),
      smugglerPerMotivation(10_000),
      fishingPerMotivation,
      miningPerMotivation,
      explorationPerMotivation,
    ];
    expect(Math.max(...rates) / Math.min(...rates)).toBeLessThanOrEqual(1.5);
    for (const rate of rates) {
      expect(rate).toBeGreaterThanOrEqual(5);
      expect(rate).toBeLessThanOrEqual(8);
    }
  });
});

describe("pickWeighted", () => {
  const table = [
    { key: "a", chance: 0.1 },
    { key: "b", chance: 0.6 },
    { key: "c", chance: 0.3 },
  ];

  it("maps a roll to the band it falls in", () => {
    expect(pickWeighted(table, 0).key).toBe("a");
    expect(pickWeighted(table, 0.099).key).toBe("a");
    expect(pickWeighted(table, 0.1).key).toBe("b");
    expect(pickWeighted(table, 0.69).key).toBe("b");
    expect(pickWeighted(table, 0.7).key).toBe("c");
  });

  it("falls back to the last entry for rounding slack", () => {
    expect(pickWeighted(table, 0.9999999999).key).toBe("c");
  });
});
