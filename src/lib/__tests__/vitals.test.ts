import { describe, expect, it } from "vitest";
import { GAME_CONSTANTS } from "@/lib/constants";
import {
  CONFIDENCE_MOMENTUM_CAP,
  FUEL_CAP,
  HULL_CAP,
  applyBattleConfidence,
  applyPassiveRegeneration,
  displayMaxLifeForce,
  maxLifeForce,
  planMotivationSpend,
  pvpMinLifeForce,
  regenMotivation,
  resolveDailyConfidence,
  type VitalsState,
} from "@/lib/vitals";

// Aligned to a 120s boundary so the fixed regen clock is easy to reason about.
const T0 = new Date("2026-01-01T00:00:00Z");
const at = (ms: number) => new Date(T0.getTime() + ms);
const MIN = 60_000;

function vitals(overrides: Partial<VitalsState> = {}): VitalsState {
  return { fuel: 0, hull: 0, lifeForce: 0, level: 1, lastFuelRegen: T0, ...overrides };
}

describe("life force limits", () => {
  it("max life force is the starting value until level * 5 exceeds it", () => {
    expect(maxLifeForce({ level: 1 })).toBe(GAME_CONSTANTS.STARTING_LIFE_FORCE);
    expect(maxLifeForce({ level: 3 })).toBe(15);
    expect(maxLifeForce({ level: 4 })).toBe(20);
  });

  it("display max never shows less than what the pilot holds", () => {
    expect(displayMaxLifeForce({ level: 1, lifeForce: 40 })).toBe(40);
    expect(displayMaxLifeForce({ level: 1, lifeForce: 3 })).toBe(15);
  });

  it("pvp minimum is at least the flat floor, else 20% of max rounded up", () => {
    expect(pvpMinLifeForce({ level: 1 })).toBe(GAME_CONSTANTS.PVP_MIN_LIFE_FORCE);
    expect(pvpMinLifeForce({ level: 100 })).toBe(100);
    expect(pvpMinLifeForce({ level: 51 })).toBe(Math.ceil(255 * 0.2));
  });
});

describe("applyPassiveRegeneration", () => {
  it("does nothing and keeps the stamp before the first 30s boundary", () => {
    const state = vitals();
    const result = applyPassiveRegeneration(state, at(29_999));
    expect(result).toEqual({ fuel: 0, hull: 0, lifeForce: 0, lastFuelRegen: T0 });
  });

  it("gains 1 fuel exactly at the 30s boundary", () => {
    const result = applyPassiveRegeneration(vitals(), at(30_000));
    expect(result).toMatchObject({ fuel: 1, hull: 0, lifeForce: 0 });
    expect(result.lastFuelRegen).toEqual(at(30_000));
  });

  it("gains fuel/hull/life force at 30s/60s/120s rates", () => {
    const result = applyPassiveRegeneration(vitals(), at(4 * MIN));
    expect(result).toMatchObject({ fuel: 8, hull: 4, lifeForce: 2 });
  });

  it("counts each boundary once however often it runs (no double count, no loss)", () => {
    let state = vitals();
    for (let ms = 7_000; ms <= 4 * MIN; ms += 7_000) {
      state = { ...state, ...applyPassiveRegeneration(state, at(ms)) };
    }
    const final = applyPassiveRegeneration(state, at(4 * MIN));
    expect(final).toMatchObject({ fuel: 8, hull: 4, lifeForce: 2 });
  });

  it("caps fuel, hull and life force", () => {
    const result = applyPassiveRegeneration(vitals({ fuel: 9, hull: 99, lifeForce: 14 }), at(24 * 60 * MIN));
    expect(result).toMatchObject({ fuel: FUEL_CAP, hull: HULL_CAP, lifeForce: 15 });
  });

  it("never lowers values already above the cap (allocated HP survives)", () => {
    const result = applyPassiveRegeneration(vitals({ fuel: 12, hull: 150, lifeForce: 80 }), at(10 * MIN));
    expect(result).toMatchObject({ fuel: 12, hull: 150, lifeForce: 80 });
  });

  it("gives nothing when the clock goes backwards", () => {
    const result = applyPassiveRegeneration(vitals({ lastFuelRegen: at(10 * MIN) }), at(MIN));
    expect(result).toMatchObject({ fuel: 0, hull: 0, lifeForce: 0 });
    expect(result.lastFuelRegen).toEqual(at(10 * MIN));
  });
});

describe("regenMotivation", () => {
  const REGEN = GAME_CONSTANTS.MOTIVATION_REGEN_MINUTES * MIN;

  it("is unchanged before one full interval", () => {
    const state = { motivation: 10, lastMotivationAt: T0 };
    expect(regenMotivation(state, at(REGEN - 1))).toEqual(state);
  });

  it("adds one per interval and keeps the partial interval", () => {
    const result = regenMotivation({ motivation: 10, lastMotivationAt: T0 }, at(3 * REGEN + 5 * MIN));
    expect(result).toEqual({ motivation: 13, lastMotivationAt: at(3 * REGEN) });
  });

  it("stops at the cap and resets the stamp to now", () => {
    const result = regenMotivation({ motivation: 499, lastMotivationAt: T0 }, at(10 * REGEN), 500);
    expect(result).toEqual({ motivation: 500, lastMotivationAt: at(10 * REGEN) });
  });

  it("does not reduce motivation above the cap", () => {
    const result = regenMotivation({ motivation: 900, lastMotivationAt: T0 }, at(10 * REGEN), 500);
    expect(result.motivation).toBe(900);
  });
});

describe("planMotivationSpend", () => {
  const REGEN = GAME_CONSTANTS.MOTIVATION_REGEN_MINUTES * MIN;

  it("guards on the exact snapshot and writes regen minus cost", () => {
    const pilot = { motivation: 10, lastMotivationAt: T0 };
    const plan = planMotivationSpend(pilot, 4, at(2 * REGEN));
    expect(plan).toEqual({
      available: 12,
      remaining: 8,
      guard: { motivation: 10, lastMotivationAt: T0 },
      data: { motivation: 8, lastMotivationAt: at(2 * REGEN) },
    });
  });

  it("reports a negative remainder so callers can reject an unaffordable spend", () => {
    const plan = planMotivationSpend({ motivation: 2, lastMotivationAt: T0 }, 5, at(0));
    expect(plan.remaining).toBe(-3);
  });

  it("produces identical guards for parallel requests from one snapshot (only one can apply)", () => {
    const pilot = { motivation: 10, lastMotivationAt: T0 };
    const a = planMotivationSpend(pilot, 1, at(REGEN));
    const b = planMotivationSpend(pilot, 1, at(REGEN + 1));
    expect(a.guard).toEqual(b.guard);
  });
});

describe("resolveDailyConfidence", () => {
  it("keeps momentum within the same HKT day", () => {
    // 2026-01-01 16:00Z = 2026-01-02 00:00 HKT; both instants below are 01-02 HKT.
    const result = resolveDailyConfidence(7.3, new Date("2026-01-01T16:00:00Z"), new Date("2026-01-02T15:59:59Z"));
    expect(result).toEqual({ confidence: 7.3, didReset: false });
  });

  it("drops only the fractional momentum at HKT midnight", () => {
    const result = resolveDailyConfidence(7.3, new Date("2026-01-01T15:59:59Z"), new Date("2026-01-01T16:00:00Z"));
    expect(result).toEqual({ confidence: 7, didReset: true });
  });

  it("never resets below the floor", () => {
    const result = resolveDailyConfidence(2.5, new Date("2026-01-01T00:00:00Z"), new Date("2026-01-03T00:00:00Z"));
    expect(result.confidence).toBe(GAME_CONSTANTS.CONFIDENCE_FLOOR);
  });
});

describe("applyBattleConfidence", () => {
  it("adds win momentum", () => {
    expect(applyBattleConfidence(5, true, 50)).toBeCloseTo(5.05);
  });

  it("caps momentum below a whole point (battles never mint permanent confidence)", () => {
    expect(applyBattleConfidence(5 + CONFIDENCE_MOMENTUM_CAP - 0.01, true, 50)).toBeCloseTo(5 + CONFIDENCE_MOMENTUM_CAP);
    expect(applyBattleConfidence(5 + CONFIDENCE_MOMENTUM_CAP, true, 50)).toBeCloseTo(5 + CONFIDENCE_MOMENTUM_CAP);
  });

  it("respects the pilot cap", () => {
    expect(applyBattleConfidence(50, true, 50)).toBe(50);
    expect(applyBattleConfidence(49.9, true, 50)).toBeCloseTo(49.95);
    expect(applyBattleConfidence(20.5, true, 20)).toBe(20.5); // above cap: never lowered
  });

  it("a loss removes momentum but never dips into the whole part", () => {
    expect(applyBattleConfidence(5.05, false, 50)).toBeCloseTo(5.0375);
    expect(applyBattleConfidence(7.005, false, 50)).toBe(7);
    expect(applyBattleConfidence(7, false, 50)).toBe(7);
  });

  it("never drops below the floor on a loss", () => {
    expect(applyBattleConfidence(3, false, 50)).toBe(GAME_CONSTANTS.CONFIDENCE_FLOOR);
  });
});
