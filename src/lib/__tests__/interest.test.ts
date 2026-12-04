import { describe, expect, it } from "vitest";
import {
  DAY_MS,
  accruedYield,
  claimYield,
  claimableDays,
  claimedDays,
  elapsedDays,
  maturityPayout,
  type YieldPosition,
} from "@/lib/interest";

const HOUR = 60 * 60 * 1000;

function at(iso: string): Date {
  return new Date(iso);
}

function plus(date: Date, ms: number): Date {
  return new Date(date.getTime() + ms);
}

function position(overrides: Partial<YieldPosition> = {}): YieldPosition {
  const createdAt = overrides.createdAt ?? at("2026-03-10T10:00:00Z");
  return {
    principal: 10_000,
    ratePct: 7,
    termDays: 7,
    createdAt,
    lastClaimedAt: createdAt,
    ...overrides,
  };
}

describe("elapsedDays", () => {
  it("counts whole 24h periods since creation", () => {
    const created = at("2026-03-10T10:00:00Z");
    expect(elapsedDays(created, plus(created, DAY_MS - 1), 7)).toBe(0);
    expect(elapsedDays(created, plus(created, DAY_MS), 7)).toBe(1);
    expect(elapsedDays(created, plus(created, 3 * DAY_MS + 5 * HOUR), 7)).toBe(3);
  });

  it("caps at the term", () => {
    const created = at("2026-03-10T10:00:00Z");
    expect(elapsedDays(created, plus(created, 400 * DAY_MS), 7)).toBe(7);
  });

  it("never goes negative when the instant is before creation (clock skew)", () => {
    const created = at("2026-03-10T10:00:00Z");
    expect(elapsedDays(created, plus(created, -5_000), 7)).toBe(0);
  });

  it("does not depend on any calendar day boundary", () => {
    // Created one minute before UTC midnight, and one minute before HKT midnight.
    for (const iso of ["2026-03-10T23:59:00Z", "2026-03-10T15:59:00Z"]) {
      const created = at(iso);
      expect(elapsedDays(created, plus(created, 2 * 60_000), 7)).toBe(0);
      expect(elapsedDays(created, plus(created, DAY_MS), 7)).toBe(1);
    }
  });
});

describe("claimedDays", () => {
  it("is zero for a fresh position (marker equals creation)", () => {
    expect(claimedDays(position())).toBe(0);
  });

  it("reads a paid-through marker written by claimYield exactly", () => {
    const pos = position();
    expect(claimedDays({ ...pos, lastClaimedAt: plus(pos.createdAt, 3 * DAY_MS) })).toBe(3);
  });

  it("honours legacy markers that counted UTC midnights (never under-counts)", () => {
    // Legacy code: bought 23:00 UTC, claimed at 01:00 UTC next day = 1 day paid
    // although only 2h had elapsed. The new code must treat that day as paid.
    const created = at("2026-03-10T23:00:00Z");
    const pos = position({ createdAt: created, lastClaimedAt: at("2026-03-11T01:00:00Z") });
    expect(claimedDays(pos)).toBe(1);
  });

  it("caps at the term", () => {
    const pos = position();
    expect(claimedDays({ ...pos, lastClaimedAt: plus(pos.createdAt, 30 * DAY_MS) })).toBe(7);
  });

  it("treats a marker before creation as nothing claimed", () => {
    const pos = position();
    expect(claimedDays({ ...pos, lastClaimedAt: plus(pos.createdAt, -1_000) })).toBe(0);
  });
});

describe("claimableDays", () => {
  it("is zero before the first full day has elapsed", () => {
    const pos = position();
    expect(claimableDays(pos, plus(pos.createdAt, DAY_MS - 1))).toBe(0);
  });

  it("is one exactly 24h after creation", () => {
    const pos = position();
    expect(claimableDays(pos, plus(pos.createdAt, DAY_MS))).toBe(1);
  });

  it("accumulates unclaimed days and caps at the term", () => {
    const pos = position();
    expect(claimableDays(pos, plus(pos.createdAt, 4 * DAY_MS + HOUR))).toBe(4);
    expect(claimableDays(pos, plus(pos.createdAt, 100 * DAY_MS))).toBe(7);
  });

  it("subtracts days already claimed", () => {
    const pos = position({ lastClaimedAt: plus(position().createdAt, 2 * DAY_MS) });
    expect(claimableDays(pos, plus(pos.createdAt, 5 * DAY_MS))).toBe(3);
  });

  it("does not create a free day for an in-flight legacy position at deploy", () => {
    // Legacy: created 23:00 UTC, claimed at 01:00 next UTC day (1 day paid).
    const created = at("2026-03-10T23:00:00Z");
    const pos = position({ createdAt: created, lastClaimedAt: at("2026-03-11T01:00:00Z") });
    // 24h after creation the new model has 1 elapsed day, already paid.
    expect(claimableDays(pos, plus(created, DAY_MS))).toBe(0);
    // The next day becomes claimable after 48h, never earlier.
    expect(claimableDays(pos, plus(created, 2 * DAY_MS - 1))).toBe(0);
    expect(claimableDays(pos, plus(created, 2 * DAY_MS))).toBe(1);
  });

  it("never pays more than the term over the life of a legacy position", () => {
    const created = at("2026-03-10T23:00:00Z");
    const pos = position({ createdAt: created, lastClaimedAt: at("2026-03-11T01:00:00Z") });
    expect(claimedDays(pos) + claimableDays(pos, plus(created, 50 * DAY_MS))).toBe(pos.termDays);
  });
});

describe("accruedYield", () => {
  it("pays the full term rate over the whole term", () => {
    const pos = position({ principal: 10_000, ratePct: 7, termDays: 7 });
    expect(accruedYield(pos, 0, 7)).toBe(700);
  });

  it("is linear per day", () => {
    const pos = position({ principal: 10_000, ratePct: 7, termDays: 7 });
    expect(accruedYield(pos, 0, 1)).toBe(100);
    expect(accruedYield(pos, 2, 5)).toBe(300);
  });

  it("is zero for an empty or reversed range", () => {
    const pos = position();
    expect(accruedYield(pos, 3, 3)).toBe(0);
    expect(accruedYield(pos, 4, 2)).toBe(0);
  });

  it("does not lose fractions across many small claims (cumulative rounding)", () => {
    // 2.25% over 14 days on 1,000: 22.5 total, 1.607 per day.
    const pos = position({ principal: 1_000, ratePct: 2.25, termDays: 14 });
    let paid = 0;
    for (let d = 0; d < 14; d++) paid += accruedYield(pos, d, d + 1);
    expect(paid).toBe(Math.floor((1_000 * 2.25) / 100));
    expect(paid).toBe(accruedYield(pos, 0, 14));
  });

  it("clamps the range to the term", () => {
    const pos = position({ principal: 10_000, ratePct: 7, termDays: 7 });
    expect(accruedYield(pos, -3, 99)).toBe(700);
  });

  it("returns whole integers only", () => {
    const pos = position({ principal: 333, ratePct: 1, termDays: 7 });
    expect(Number.isInteger(accruedYield(pos, 0, 3))).toBe(true);
  });
});

describe("claimYield", () => {
  it("returns nothing claimable before a full day", () => {
    const pos = position();
    expect(claimYield(pos, plus(pos.createdAt, HOUR))).toEqual({ days: 0, amount: 0, paidThrough: pos.lastClaimedAt });
  });

  it("pays the claimable days and moves the marker to creation + paid days", () => {
    const pos = position({ principal: 10_000, ratePct: 7, termDays: 7 });
    const result = claimYield(pos, plus(pos.createdAt, 3 * DAY_MS + 5 * HOUR));
    expect(result.days).toBe(3);
    expect(result.amount).toBe(300);
    expect(result.paidThrough).toEqual(plus(pos.createdAt, 3 * DAY_MS));
  });

  it("is idempotent: claiming again from the new marker yields nothing", () => {
    const pos = position();
    const now = plus(pos.createdAt, 3 * DAY_MS + 5 * HOUR);
    const first = claimYield(pos, now);
    const second = claimYield({ ...pos, lastClaimedAt: first.paidThrough }, now);
    expect(second.days).toBe(0);
    expect(second.amount).toBe(0);
  });

  it("strictly advances the marker whenever something is paid (CAS guard stays valid)", () => {
    const created = at("2026-03-10T23:00:00Z");
    const pos = position({ createdAt: created, lastClaimedAt: at("2026-03-11T01:00:00Z") });
    const result = claimYield(pos, plus(created, 2 * DAY_MS));
    expect(result.days).toBe(1);
    expect(result.paidThrough.getTime()).toBeGreaterThan(pos.lastClaimedAt.getTime());
  });

  it("sums to the full term yield however the claims are spaced", () => {
    const pos0 = position({ principal: 1_000, ratePct: 2.25, termDays: 14 });
    let pos = pos0;
    let total = 0;
    for (const hours of [30, 50, 24, 100, 7, 200, 400]) {
      const r = claimYield(pos, plus(pos0.createdAt, hours * HOUR));
      total += r.amount;
      pos = { ...pos, lastClaimedAt: r.paidThrough };
    }
    total += maturityPayout(pos).remainingYield;
    expect(total).toBe(accruedYield(pos0, 0, 14));
  });
});

describe("maturityPayout", () => {
  it("pays every unclaimed day of the term", () => {
    const pos = position({ principal: 10_000, ratePct: 7, termDays: 7 });
    expect(maturityPayout(pos)).toEqual({ remainingDays: 7, remainingYield: 700 });
  });

  it("excludes days already paid", () => {
    const pos = position({ principal: 10_000, ratePct: 7, termDays: 7 });
    const claimed = { ...pos, lastClaimedAt: plus(pos.createdAt, 5 * DAY_MS) };
    expect(maturityPayout(claimed)).toEqual({ remainingDays: 2, remainingYield: 200 });
  });

  it("pays nothing more once the whole term was claimed", () => {
    const pos = position();
    const claimed = { ...pos, lastClaimedAt: plus(pos.createdAt, 7 * DAY_MS) };
    expect(maturityPayout(claimed)).toEqual({ remainingDays: 0, remainingYield: 0 });
  });
});
