import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const NOW = new Date("2026-01-01T12:00:00Z");

// The limiter keeps its store in module state, so each test loads a fresh copy.
async function loadRateLimit() {
  vi.resetModules();
  const { rateLimit } = await import("@/lib/rate-limit");
  return rateLimit;
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("rateLimit", () => {
  it("allows requests up to the maximum and counts down the remainder", async () => {
    const rateLimit = await loadRateLimit();

    expect(rateLimit("user", 3, 60_000)).toEqual({ limited: false, remaining: 2, retryAfterMs: 0 });
    expect(rateLimit("user", 3, 60_000)).toEqual({ limited: false, remaining: 1, retryAfterMs: 0 });
    expect(rateLimit("user", 3, 60_000)).toEqual({ limited: false, remaining: 0, retryAfterMs: 0 });
  });

  it("limits the request after the maximum and says when to retry", async () => {
    const rateLimit = await loadRateLimit();
    rateLimit("user", 2, 60_000);
    vi.advanceTimersByTime(10_000);
    rateLimit("user", 2, 60_000);

    const result = rateLimit("user", 2, 60_000);

    // The oldest request leaves the window 50s from now.
    expect(result).toEqual({ limited: true, remaining: 0, retryAfterMs: 50_000 });
  });

  it("does not count rejected requests against the window", async () => {
    const rateLimit = await loadRateLimit();
    rateLimit("user", 1, 60_000);
    rateLimit("user", 1, 60_000); // rejected
    rateLimit("user", 1, 60_000); // rejected

    vi.advanceTimersByTime(60_000);

    expect(rateLimit("user", 1, 60_000).limited).toBe(false);
  });

  it("allows requests again once the window has slid past the old ones", async () => {
    const rateLimit = await loadRateLimit();
    rateLimit("user", 1, 60_000);

    vi.advanceTimersByTime(59_999);
    expect(rateLimit("user", 1, 60_000).limited).toBe(true);

    vi.advanceTimersByTime(1);
    expect(rateLimit("user", 1, 60_000).limited).toBe(false);
  });

  it("tracks each key separately", async () => {
    const rateLimit = await loadRateLimit();
    rateLimit("alice", 1, 60_000);

    expect(rateLimit("bob", 1, 60_000).limited).toBe(false);
    expect(rateLimit("alice", 1, 60_000).limited).toBe(true);
  });

  it("a short-window caller's cleanup does not erase a long-window caller's history", async () => {
    const rateLimit = await loadRateLimit();
    // Registration allows 5 attempts per 15 minutes per IP.
    for (let i = 0; i < 5; i++) rateLimit("register:1.2.3.4", 5, 900_000);
    expect(rateLimit("register:1.2.3.4", 5, 900_000).limited).toBe(true);

    // Two minutes later any player hits a 60s-window endpoint, triggering the
    // periodic cleanup. Each key must expire against its own window.
    vi.advanceTimersByTime(120_000);
    rateLimit("bank:someone-else", 30, 60_000);

    // The registration limit still holds for the remaining 13 minutes.
    expect(rateLimit("register:1.2.3.4", 5, 900_000).limited).toBe(true);
  });
});

describe("throttleUser", () => {
  it("returns null under the budget and a 429 with Retry-After once it is spent", async () => {
    vi.resetModules();
    const { throttleUser } = await import("@/lib/rate-limit");

    expect(throttleUser("armory", "u1", 2, 60_000)).toBeNull();
    expect(throttleUser("armory", "u1", 2, 60_000)).toBeNull();
    const limited = throttleUser("armory", "u1", 2, 60_000);

    expect(limited?.status).toBe(429);
    expect(limited?.headers.get("Retry-After")).toBe("60");
  });

  it("keeps scopes and users apart", async () => {
    vi.resetModules();
    const { throttleUser } = await import("@/lib/rate-limit");
    throttleUser("armory", "u1", 1, 60_000);

    expect(throttleUser("pawn", "u1", 1, 60_000)).toBeNull();
    expect(throttleUser("armory", "u2", 1, 60_000)).toBeNull();
    expect(throttleUser("armory", "u1", 1, 60_000)?.status).toBe(429);
  });
});

describe("claimRetryAfterMs", () => {
  it("returns the time left until the existing claim expires", async () => {
    const { claimRetryAfterMs } = await import("@/lib/rate-limit");
    const now = NOW.getTime();
    expect(claimRetryAfterMs(new Date(now + 1_200), now, 3_000)).toBe(1_200);
  });

  it("never returns a negative wait for a claim that has just expired", async () => {
    const { claimRetryAfterMs } = await import("@/lib/rate-limit");
    const now = NOW.getTime();
    expect(claimRetryAfterMs(new Date(now - 50), now, 3_000)).toBe(0);
  });

  it("falls back to the full window when the claim row is gone", async () => {
    const { claimRetryAfterMs } = await import("@/lib/rate-limit");
    expect(claimRetryAfterMs(null, NOW.getTime(), 3_000)).toBe(3_000);
  });

  it("caps the wait at the window, even if the stored expiry is further out", async () => {
    const { claimRetryAfterMs } = await import("@/lib/rate-limit");
    const now = NOW.getTime();
    expect(claimRetryAfterMs(new Date(now + 60_000), now, 3_000)).toBe(3_000);
  });
});
