import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const verificationToken = vi.hoisted(() => ({
  count: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
  deleteMany: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: { verificationToken } }));

import { Prisma } from "@prisma/client";
import {
  claimOnce,
  clientIp,
  durableRateLimit,
  isRateLimited,
  recordRateLimitHit,
  releaseClaim,
  tooManyRequests,
} from "@/lib/rate-limit";

const NOW = new Date("2026-01-01T12:00:00Z");

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  for (const fn of Object.values(verificationToken)) fn.mockReset();
  verificationToken.deleteMany.mockResolvedValue({ count: 0 });
  verificationToken.create.mockResolvedValue({});
  // Never trigger the probabilistic sweep unless a test asks for it.
  vi.spyOn(Math, "random").mockReturnValue(0.99);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("isRateLimited", () => {
  it("counts only live rows for a hashed identifier (no raw key stored)", async () => {
    verificationToken.count.mockResolvedValue(1);
    const result = await isRateLimited("login:alice@example.com", 3, 60_000);

    expect(result).toEqual({ limited: false, remaining: 2, retryAfterMs: 0 });
    const where = verificationToken.count.mock.calls[0][0].where;
    expect(where.identifier).toMatch(/^rl:[0-9a-f]{64}$/);
    expect(where.identifier).not.toContain("alice");
    expect(where.expires).toEqual({ gt: NOW });
  });

  it("is limited at the maximum and retries when the oldest hit expires", async () => {
    verificationToken.count.mockResolvedValue(3);
    verificationToken.findFirst.mockResolvedValue({ expires: new Date(NOW.getTime() + 42_000) });
    await expect(isRateLimited("k", 3, 60_000)).resolves.toEqual({ limited: true, remaining: 0, retryAfterMs: 42_000 });
  });

  it("falls back to the full window if the oldest row vanished", async () => {
    verificationToken.count.mockResolvedValue(5);
    verificationToken.findFirst.mockResolvedValue(null);
    await expect(isRateLimited("k", 3, 60_000)).resolves.toMatchObject({ limited: true, retryAfterMs: 60_000 });
  });

  it("uses the same identifier for the same key and different ones for different keys", async () => {
    verificationToken.count.mockResolvedValue(0);
    await isRateLimited("a", 1, 1_000);
    await isRateLimited("a", 1, 1_000);
    await isRateLimited("b", 1, 1_000);
    const ids = verificationToken.count.mock.calls.map((c) => c[0].where.identifier);
    expect(ids[0]).toBe(ids[1]);
    expect(ids[0]).not.toBe(ids[2]);
  });
});

describe("recordRateLimitHit", () => {
  it("stores a row that expires after the window", async () => {
    await recordRateLimitHit("k", 60_000);
    const data = verificationToken.create.mock.calls[0][0].data;
    expect(data.identifier).toMatch(/^rl:/);
    expect(data.expires).toEqual(new Date(NOW.getTime() + 60_000));
    expect(data.token).toMatch(/^[0-9a-f]{48}$/);
    expect(verificationToken.deleteMany).not.toHaveBeenCalled();
  });

  it("occasionally sweeps expired limiter rows, scoped to the rl: prefix", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    await recordRateLimitHit("k", 60_000);
    expect(verificationToken.deleteMany).toHaveBeenCalledWith({
      where: { identifier: { startsWith: "rl:" }, expires: { lt: NOW } },
    });
  });
});

describe("durableRateLimit", () => {
  it("records a hit when allowed", async () => {
    verificationToken.count.mockResolvedValue(0);
    await expect(durableRateLimit("k", 2, 60_000)).resolves.toEqual({ limited: false, remaining: 1, retryAfterMs: 0 });
    expect(verificationToken.create).toHaveBeenCalledTimes(1);
  });

  it("does not record a hit when limited", async () => {
    verificationToken.count.mockResolvedValue(2);
    verificationToken.findFirst.mockResolvedValue({ expires: new Date(NOW.getTime() + 1_000) });
    await expect(durableRateLimit("k", 2, 60_000)).resolves.toMatchObject({ limited: true });
    expect(verificationToken.create).not.toHaveBeenCalled();
  });

  it("degrades to the in-memory limiter (not fail-open) when the database is down", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    verificationToken.count.mockRejectedValue(new Error("db down"));
    const key = `outage-${Math.random()}`;
    expect((await durableRateLimit(key, 1, 60_000)).limited).toBe(false);
    expect((await durableRateLimit(key, 1, 60_000)).limited).toBe(true);
  });
});

describe("claimOnce / releaseClaim", () => {
  it("wins the first claim with a key-derived unique token", async () => {
    await expect(claimOnce("vote:u1:post1", 60_000)).resolves.toBe(true);
    const data = verificationToken.create.mock.calls[0][0].data;
    expect(data.token).toMatch(/^[0-9a-f]{64}$/);
    expect(data.expires).toEqual(new Date(NOW.getTime() + 60_000));
    // An expired claim for the same token is cleared first so it can be re-won.
    expect(verificationToken.deleteMany).toHaveBeenCalledWith({ where: { token: data.token, expires: { lt: NOW } } });
  });

  it("loses on a unique violation (concurrent or repeated claim)", async () => {
    verificationToken.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "6" })
    );
    await expect(claimOnce("k", 60_000)).resolves.toBe(false);
  });

  it("rethrows any other database error", async () => {
    verificationToken.create.mockRejectedValue(new Error("db down"));
    await expect(claimOnce("k", 60_000)).rejects.toThrow("db down");
  });

  it("release deletes the same token the claim created", async () => {
    await claimOnce("k", 60_000);
    const token = verificationToken.create.mock.calls[0][0].data.token;
    verificationToken.deleteMany.mockClear();
    await releaseClaim("k");
    expect(verificationToken.deleteMany).toHaveBeenCalledWith({ where: { token } });
  });
});

describe("clientIp", () => {
  it("takes the first x-forwarded-for entry", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }))).toBe("1.2.3.4");
  });

  it("falls back to x-real-ip, then 'unknown'", () => {
    expect(clientIp({ "x-real-ip": " 5.6.7.8 " })).toBe("5.6.7.8");
    expect(clientIp({})).toBe("unknown");
    expect(clientIp(null)).toBe("unknown");
  });

  it("reads array-valued header records", () => {
    expect(clientIp({ "x-forwarded-for": ["9.9.9.9", "1.1.1.1"] })).toBe("9.9.9.9");
  });
});

describe("tooManyRequests", () => {
  it("answers 429 with Retry-After in whole seconds (min 1)", async () => {
    const res = tooManyRequests("Slow down.", 1_500);
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("2");
    expect(await res.json()).toEqual({ error: "Slow down." });
    expect(tooManyRequests("x", 0).headers.get("Retry-After")).toBe("1");
  });
});
