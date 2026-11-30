import { describe, expect, it } from "vitest";
import { computeGymEnergy } from "@/lib/constants";
import { GYM_TRAINING } from "@/lib/balance";
import { ARMOR, WEAPONS } from "@/lib/equipment-data";
import { hoursUntilGymReset, projectDailyTraining, resolveGymEnergy } from "@/lib/gym";

// 2026-03-10 23:30 HKT is 15:30 UTC; HKT midnight is 16:00 UTC.
const BEFORE_HKT_MIDNIGHT = new Date("2026-03-10T15:30:00Z");
const AFTER_HKT_MIDNIGHT = new Date("2026-03-10T16:05:00Z");

const pilot = (lastGymEnergyAt: Date, gymEnergy = 3) => ({
  gymEnergy,
  lastGymEnergyAt,
  endurance: 0,
  gymStreak: 0,
});

describe("resolveGymEnergy", () => {
  it("refills at HKT midnight even if the last refill was minutes ago", () => {
    const result = resolveGymEnergy(pilot(BEFORE_HKT_MIDNIGHT), AFTER_HKT_MIDNIGHT);

    expect(result).toEqual({ energy: computeGymEnergy(0, 0).max, didReset: true });
  });

  it("does not refill twice in the same HKT day, however long ago the refill was", () => {
    const morning = new Date("2026-03-10T00:30:00Z"); // 08:30 HKT
    const result = resolveGymEnergy(pilot(morning), BEFORE_HKT_MIDNIGHT);

    expect(result).toEqual({ energy: 3, didReset: false });
  });

  it("refills after several missed days", () => {
    const old = new Date("2026-03-01T00:00:00Z");
    expect(resolveGymEnergy(pilot(old), BEFORE_HKT_MIDNIGHT).didReset).toBe(true);
  });

  it("never reports more than the current max", () => {
    const result = resolveGymEnergy(pilot(BEFORE_HKT_MIDNIGHT, 999), BEFORE_HKT_MIDNIGHT);
    expect(result.energy).toBe(computeGymEnergy(0, 0).max);
  });
});

describe("hoursUntilGymReset", () => {
  it("counts down to the next HKT midnight", () => {
    expect(hoursUntilGymReset(BEFORE_HKT_MIDNIGHT)).toBeCloseTo(0.5);
    expect(hoursUntilGymReset(AFTER_HKT_MIDNIGHT)).toBeCloseTo(24 - 5 / 60);
  });
});

/** Mean vendor stat of a clearance tier for one slot. */
function tierMean(catalog: typeof WEAPONS, tier: string): number {
  const items = catalog.filter((item) => item.tier === tier);
  return items.reduce((sum, item) => sum + item.stat, 0) / items.length;
}

describe("gym gains vs gear (balance target)", () => {
  it("two weeks of daily strength training is about one clearance tier of gear", () => {
    const { sessions, totalGain } = projectDailyTraining(GYM_TRAINING.strength, 14);
    // At a 50/50 split strength turns half into ATK and half into DEF.
    const atkGain = totalGain / 2;
    const weaponTierStep = tierMean(WEAPONS, "GREEN") - tierMean(WEAPONS, "GRAY");
    const armorTierStep = tierMean(ARMOR, "GREEN") - tierMean(ARMOR, "GRAY");

    expect(sessions).toBe(52);
    expect(totalGain).toBeCloseTo(53.4, 1);
    expect(atkGain / weaponTierStep).toBeGreaterThan(0.8);
    expect(atkGain / weaponTierStep).toBeLessThan(1.3);
    expect(atkGain / armorTierStep).toBeGreaterThan(0.8);
    expect(atkGain / armorTierStep).toBeLessThan(1.3);
  });

  it("panic control can take a maxed-out panic of 10 back to 0 in about a week", () => {
    const { totalGain } = projectDailyTraining(GYM_TRAINING.panic_control, 7);
    expect(totalGain).toBeLessThanOrEqual(-10);
  });
});
