import { describe, expect, it } from "vitest";
import { PATROL_HULL_BALANCE, SCAN_BALANCE } from "@/lib/balance";
import { isHullTooLowToPatrol, patrolRewardMultiplier, scanFuelCost } from "@/lib/station-actions";
import { FUEL_CAP } from "@/lib/vitals";

describe("scan fuel cost", () => {
  it("burns 1 fuel below the burn chance and nothing at or above it", () => {
    expect(scanFuelCost(() => 0)).toBe(1);
    expect(scanFuelCost(() => SCAN_BALANCE.FUEL_BURN_CHANCE - 1e-9)).toBe(1);
    expect(scanFuelCost(() => SCAN_BALANCE.FUEL_BURN_CHANCE)).toBe(0);
    expect(scanFuelCost(() => 0.99)).toBe(0);
  });

  it("averages 20-30 scans per full tank", () => {
    const scansPerTank = FUEL_CAP / SCAN_BALANCE.FUEL_BURN_CHANCE;
    expect(scansPerTank).toBeGreaterThanOrEqual(20);
    expect(scansPerTank).toBeLessThanOrEqual(30);
  });
});

describe("patrol hull rules", () => {
  it("refuses a patrol below the minimum hull", () => {
    expect(isHullTooLowToPatrol(PATROL_HULL_BALANCE.MIN_HULL - 1)).toBe(true);
    expect(isHullTooLowToPatrol(PATROL_HULL_BALANCE.MIN_HULL)).toBe(false);
    expect(isHullTooLowToPatrol(1)).toBe(true);
  });

  it("pays full rewards at or above the full-reward hull", () => {
    expect(patrolRewardMultiplier(100)).toBe(1);
    expect(patrolRewardMultiplier(PATROL_HULL_BALANCE.FULL_REWARD_HULL)).toBe(1);
  });

  it("scales rewards down linearly to the minimum multiplier at the minimum hull", () => {
    expect(patrolRewardMultiplier(PATROL_HULL_BALANCE.MIN_HULL)).toBe(PATROL_HULL_BALANCE.MIN_REWARD_MULTIPLIER);
    expect(patrolRewardMultiplier(40)).toBeCloseTo(0.7, 10); // halfway between 20 and 60
    expect(patrolRewardMultiplier(5)).toBe(PATROL_HULL_BALANCE.MIN_REWARD_MULTIPLIER);
  });
});
