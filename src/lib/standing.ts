/**
 * Account standing cache for the NextAuth `jwt` callback.
 *
 * next-auth v4 runs `callbacks.jwt` on every `getServerSession()`, and the
 * callback used to re-read the user row each time: one query per page render
 * and per API call, on top of the work the request actually does. Standing
 * (name, role, suspended, password fingerprint) changes rarely, so it is now
 * re-read at most once per STANDING_TTL_MS per user.
 *
 * Two layers, both bounded by the same TTL:
 *  - `token.standingCheckedAt` in the JWT. Only helps when next-auth writes the
 *    cookie back (the /api/auth/session endpoint); `getServerSession()` in a
 *    server component or route handler cannot set cookies.
 *  - an in-process map keyed by user id. This is what saves the query for
 *    server components and route handlers on a warm serverless instance.
 *
 * Trade-off: a suspension or password change made on another instance takes
 * effect within STANDING_TTL_MS (60s) instead of on the very next request.
 * Changes made through this instance call `invalidateStanding` and apply at once.
 */

export const STANDING_TTL_MS = 60_000;
/** Upper bound on the in-process cache; the oldest entry is evicted first. */
export const STANDING_CACHE_MAX = 5_000;

export interface StandingSnapshot {
  name: string | null;
  role: string;
  /** Already passed through `isAccessBlocked`. */
  blocked: boolean;
  /** `passwordFingerprint` of the stored hash. */
  fingerprint: string;
  /** `isEmailVerified`: drives the banner only; transfers re-check the DB. */
  emailVerified: boolean;
  /** Epoch ms of the database read this snapshot came from. */
  checkedAt: number;
}

/** True when a standing read at `checkedAt` may still be trusted at `now`. */
export function isStandingFresh(
  checkedAt: number | null | undefined,
  now: number,
  ttlMs: number = STANDING_TTL_MS
): boolean {
  if (typeof checkedAt !== "number" || !Number.isFinite(checkedAt)) return false;
  const age = now - checkedAt;
  // A timestamp from the future (clock skew, tampering) is not trusted.
  return age >= 0 && age < ttlMs;
}

/**
 * Whether the jwt callback must hit the database.
 * Always on sign-in, and for tokens that never got a password fingerprint.
 */
export function needsStandingRead(
  token: { standingCheckedAt?: number; pwv?: string },
  isSignIn: boolean,
  now: number,
  ttlMs: number = STANDING_TTL_MS
): boolean {
  if (isSignIn || token.pwv === undefined) return true;
  return !isStandingFresh(token.standingCheckedAt, now, ttlMs);
}

const cache = new Map<string, StandingSnapshot>();

export function getCachedStanding(userId: string, now: number): StandingSnapshot | null {
  const hit = cache.get(userId);
  if (!hit) return null;
  if (isStandingFresh(hit.checkedAt, now)) return hit;
  cache.delete(userId);
  return null;
}

export function setCachedStanding(userId: string, snapshot: StandingSnapshot): void {
  cache.delete(userId);
  if (cache.size >= STANDING_CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(userId, snapshot);
}

/** Drop the cached standing so this instance re-reads it on the next request. */
export function invalidateStanding(userId: string): void {
  cache.delete(userId);
}

/** Test helper. */
export function clearStandingCache(): void {
  cache.clear();
}
