import { createHash } from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * Two limiters live here.
 *
 * 1. `rateLimit` - in-memory sliding window. Per serverless instance, so on
 *    Vercel an attacker spread over N warm instances gets N times the budget
 *    and a cold start forgets everything. Fine for cheap per-user gameplay
 *    throttles, NOT for brute-force protection.
 *
 * 2. `durableRateLimit` - Postgres-backed, shared by every instance. Used
 *    for login, registration, password reset, quickposts and board posts and
 *    votes. One `RateLimitHit` row per hit, keyed by a SHA-256 hash and
 *    expiring with its window.
 *
 * 3. `tryClaim` / `claimOnce` - an atomic "at most once per window" claim
 *    (the chat cooldown). It needs a UNIQUE column to make concurrent claims
 *    lose, which `RateLimitHit` does not have, so claims stay in the NextAuth
 *    `VerificationToken` table under the `rl:` identifier prefix (one row per
 *    key, replaced once expired). Board votes no longer use it (#9: BoardVote).
 */

export interface RateLimitResult {
  limited: boolean;
  remaining: number;
  retryAfterMs: number;
}

interface RateLimitEntry {
  timestamps: number[];
  /** The window this key was last checked with. Expiry is per key. */
  windowMs: number;
}

const store = new Map<string, RateLimitEntry>();

// Sweep stale entries at most once per minute.
const CLEANUP_INTERVAL_MS = 60_000;
let lastCleanup = Date.now();

/**
 * Each key is expired against ITS OWN window. (The sweep used to apply the
 * current caller's window to every key, so a 60s bank call wiped the 15 min
 * registration history and that limit reset after about a minute.)
 */
function cleanup(now: number) {
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;
  lastCleanup = now;
  for (const [key, entry] of store) {
    const cutoff = now - entry.windowMs;
    entry.timestamps = entry.timestamps.filter((t) => t > cutoff);
    if (entry.timestamps.length === 0) store.delete(key);
  }
}

/**
 * In-memory limiter. Check-and-record in one call.
 * @param key - Unique identifier (e.g. `bank:<userId>`)
 * @param maxRequests - Maximum requests allowed in the window
 * @param windowMs - Time window in milliseconds
 */
export function rateLimit(key: string, maxRequests: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  cleanup(now);

  const cutoff = now - windowMs;

  let entry = store.get(key);
  if (!entry) {
    entry = { timestamps: [], windowMs };
    store.set(key, entry);
  }

  entry.windowMs = windowMs;
  entry.timestamps = entry.timestamps.filter((t) => t > cutoff);

  if (entry.timestamps.length >= maxRequests) {
    const oldestInWindow = entry.timestamps[0];
    const retryAfterMs = oldestInWindow + windowMs - now;
    return {
      limited: true,
      remaining: 0,
      retryAfterMs: Math.max(0, retryAfterMs),
    };
  }

  entry.timestamps.push(now);
  return {
    limited: false,
    remaining: maxRequests - entry.timestamps.length,
    retryAfterMs: 0,
  };
}

// ── Durable (Postgres) limiter ──────────────────────────────────────────────

/** Roughly one call in 25 also deletes expired limiter rows. */
const DURABLE_SWEEP_CHANCE = 0.04;

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** Keys contain emails and IPs; only their hash is stored. */
function durableKey(key: string): string {
  return sha256(key);
}

/** VerificationToken identifier for a claim key (hashed; keys can hold ids). */
function durableIdentifier(key: string): string {
  return `rl:${sha256(key)}`;
}

function sweepExpired(): void {
  if (Math.random() >= DURABLE_SWEEP_CHANCE) return;
  prisma.rateLimitHit
    .deleteMany({ where: { expires: { lt: new Date() } } })
    .catch((error) => console.error("[rate-limit] sweep failed", error));
}

/** Count live hits for a key without recording one. */
export async function isRateLimited(key: string, maxRequests: number, windowMs: number): Promise<RateLimitResult> {
  const now = new Date();
  const live = { key: durableKey(key), expires: { gt: now } };

  const count = await prisma.rateLimitHit.count({ where: live });
  if (count < maxRequests) {
    return { limited: false, remaining: maxRequests - count, retryAfterMs: 0 };
  }

  const oldest = await prisma.rateLimitHit.findFirst({
    where: live,
    orderBy: { expires: "asc" },
    select: { expires: true },
  });
  const retryAfterMs = oldest ? Math.max(0, oldest.expires.getTime() - now.getTime()) : windowMs;
  return { limited: true, remaining: 0, retryAfterMs };
}

/** Record one hit for a key. It stops counting after `windowMs`. */
export async function recordRateLimitHit(key: string, windowMs: number): Promise<void> {
  await prisma.rateLimitHit.create({
    data: { key: durableKey(key), expires: new Date(Date.now() + windowMs) },
  });
  sweepExpired();
}

/**
 * Shared sliding-window limiter: check, then record when allowed.
 *
 * Check and record are two statements, so K truly simultaneous requests can
 * overshoot the limit by up to K-1. That is acceptable for throttling; where
 * exactly-once matters use a unique constraint (as board votes do).
 *
 * If the database is unreachable it degrades to the in-memory limiter rather
 * than failing open.
 */
export async function durableRateLimit(key: string, maxRequests: number, windowMs: number): Promise<RateLimitResult> {
  try {
    const state = await isRateLimited(key, maxRequests, windowMs);
    if (state.limited) return state;
    await recordRateLimitHit(key, windowMs);
    return { limited: false, remaining: state.remaining - 1, retryAfterMs: 0 };
  } catch (error) {
    console.error("[rate-limit] durable limiter failed, using in-memory fallback", error);
    return rateLimit(key, maxRequests, windowMs);
  }
}

/**
 * Atomic "at most once per window" claim, e.g. one vote per user per post.
 * The row's token is derived from the key and `token` is UNIQUE, so the
 * database rejects a second concurrent claim.
 * Returns true when this call won the claim.
 */
export async function claimOnce(key: string, windowMs: number): Promise<boolean> {
  return (await tryClaim(key, windowMs)).claimed;
}

export interface ClaimResult {
  claimed: boolean;
  /** When not claimed: how long until the holder's claim expires. 0 when claimed. */
  retryAfterMs: number;
}

/**
 * Time left on an existing claim, clamped to [0, windowMs]. Falls back to the
 * whole window when the row vanished between the failed insert and the read.
 */
export function claimRetryAfterMs(expires: Date | null, now: number, windowMs: number): number {
  if (!expires) return windowMs;
  return Math.min(windowMs, Math.max(0, expires.getTime() - now));
}

/**
 * `claimOnce` that also reports the time remaining when the claim is held.
 * The extra read only runs on the rejected path (one indexed lookup by the
 * unique token).
 */
export async function tryClaim(key: string, windowMs: number): Promise<ClaimResult> {
  const identifier = durableIdentifier(key);
  const token = sha256(`once:${key}`);

  await prisma.verificationToken.deleteMany({ where: { token, expires: { lt: new Date() } } });
  try {
    await prisma.verificationToken.create({
      data: { identifier, token, expires: new Date(Date.now() + windowMs) },
    });
    return { claimed: true, retryAfterMs: 0 };
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
  }

  const held = await prisma.verificationToken
    .findUnique({ where: { token }, select: { expires: true } })
    .catch((error: unknown) => {
      console.error("[rate-limit] could not read claim expiry", error);
      return null;
    });
  return { claimed: false, retryAfterMs: claimRetryAfterMs(held?.expires ?? null, Date.now(), windowMs) };
}

/** Release a claim taken with `claimOnce` (the guarded action did not happen). */
export async function releaseClaim(key: string): Promise<void> {
  await prisma.verificationToken.deleteMany({ where: { token: sha256(`once:${key}`) } });
}

/** Default budget for a state-changing gameplay route: far above human click speed. */
export const GAMEPLAY_MAX_PER_MINUTE = 30;
const GAMEPLAY_WINDOW_MS = 60_000;

/**
 * Per-user in-memory throttle for gameplay POST/DELETE routes. Returns a 429
 * response when limited, otherwise null:
 *
 *   const limited = throttleUser("armory", auth.userId);
 *   if (limited) return limited;
 *
 * In-memory is enough here: these routes already guard every balance write,
 * so the throttle only caps scripted request floods per instance.
 */
export function throttleUser(
  scope: string,
  userId: string,
  maxRequests: number = GAMEPLAY_MAX_PER_MINUTE,
  windowMs: number = GAMEPLAY_WINDOW_MS
): Response | null {
  const result = rateLimit(`${scope}:${userId}`, maxRequests, windowMs);
  return result.limited ? tooManyRequests("Too many requests. Slow down.", result.retryAfterMs) : null;
}

export function tooManyRequests(message: string, retryAfterMs: number): Response {
  return Response.json(
    { error: message },
    { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil(retryAfterMs / 1000))) } }
  );
}
