import { afterEach, describe, expect, it } from "vitest";
import {
  STANDING_CACHE_MAX,
  STANDING_TTL_MS,
  clearStandingCache,
  getCachedStanding,
  invalidateStanding,
  isStandingFresh,
  needsStandingRead,
  setCachedStanding,
  type StandingSnapshot,
} from "@/lib/standing";

const NOW = 1_800_000_000_000;

function snapshot(checkedAt: number, overrides: Partial<StandingSnapshot> = {}): StandingSnapshot {
  return { name: "Ace", role: "player", blocked: false, fingerprint: "abc", emailVerified: true, checkedAt, ...overrides };
}

afterEach(() => {
  clearStandingCache();
});

describe("isStandingFresh", () => {
  it("trusts a read younger than the TTL", () => {
    expect(isStandingFresh(NOW - (STANDING_TTL_MS - 1), NOW)).toBe(true);
  });

  it("re-reads once the TTL has passed, so revocation lags at most 60s", () => {
    expect(STANDING_TTL_MS).toBeLessThanOrEqual(60_000);
    expect(isStandingFresh(NOW - STANDING_TTL_MS, NOW)).toBe(false);
  });

  it("never trusts a missing, non-finite or future timestamp", () => {
    expect(isStandingFresh(undefined, NOW)).toBe(false);
    expect(isStandingFresh(null, NOW)).toBe(false);
    expect(isStandingFresh(Number.NaN, NOW)).toBe(false);
    expect(isStandingFresh(NOW + 1_000, NOW)).toBe(false);
  });
});

describe("needsStandingRead", () => {
  const fresh = { standingCheckedAt: NOW - 1_000, pwv: "abc" };

  it("skips the database for a recently checked token", () => {
    expect(needsStandingRead(fresh, false, NOW)).toBe(false);
  });

  it("always reads at sign-in", () => {
    expect(needsStandingRead(fresh, true, NOW)).toBe(true);
  });

  it("reads for a token without a password fingerprint", () => {
    expect(needsStandingRead({ standingCheckedAt: NOW - 1_000 }, false, NOW)).toBe(true);
  });

  it("reads for a stale or legacy token", () => {
    expect(needsStandingRead({ pwv: "abc" }, false, NOW)).toBe(true);
    expect(needsStandingRead({ pwv: "abc", standingCheckedAt: NOW - STANDING_TTL_MS }, false, NOW)).toBe(true);
  });
});

describe("standing cache", () => {
  it("returns a fresh entry and drops a stale one", () => {
    setCachedStanding("u1", snapshot(NOW - 1_000));
    expect(getCachedStanding("u1", NOW)?.name).toBe("Ace");
    expect(getCachedStanding("u1", NOW + STANDING_TTL_MS)).toBeNull();
    expect(getCachedStanding("u1", NOW)).toBeNull();
  });

  it("invalidateStanding forces the next request to re-read", () => {
    setCachedStanding("u1", snapshot(NOW));
    invalidateStanding("u1");
    expect(getCachedStanding("u1", NOW)).toBeNull();
  });

  it("stays bounded by evicting the oldest entry", () => {
    for (let i = 0; i < STANDING_CACHE_MAX; i++) setCachedStanding(`u${i}`, snapshot(NOW));
    setCachedStanding("newest", snapshot(NOW));
    expect(getCachedStanding("u0", NOW)).toBeNull();
    expect(getCachedStanding("u1", NOW)).not.toBeNull();
    expect(getCachedStanding("newest", NOW)).not.toBeNull();
  });
});
