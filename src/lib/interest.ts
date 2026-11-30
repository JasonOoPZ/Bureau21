/**
 * Yield maths for fixed-term positions: bank bonds (credits) and wealth
 * investments (sovereigns). Pure functions only; routes own the DB writes.
 *
 * Accrual model: one "day" of yield accrues per full 24h elapsed since the
 * position was created. There is deliberately no calendar boundary (UTC or
 * HKT), so the answer does not depend on the server timezone and changing
 * the game-day boundary can never mint a free day.
 *
 * Claim marker (`lastClaimedAt`): a claim writes the paid-through instant
 * `createdAt + paidDays * 24h` (see {@link claimYield}). Rows written by the
 * previous implementation hold the wall-clock claim time instead, and that
 * code counted UTC midnights crossed, which can be one more than full 24h
 * periods. {@link claimedDays} takes the larger of both readings, so a legacy
 * marker is never under-counted (no double payment) and a new marker reads
 * back exactly (no skipped day).
 */

export const DAY_MS = 24 * 60 * 60 * 1000;

export interface YieldPosition {
  /** Amount locked in the position. */
  principal: number;
  /** Total yield over the full term, in percent of principal. */
  ratePct: number;
  /** Term length in days. */
  termDays: number;
  createdAt: Date;
  /** Claim marker; equals `createdAt` until the first claim. */
  lastClaimedAt: Date;
}

export interface ClaimResult {
  days: number;
  amount: number;
  /** New claim marker to persist (unchanged when nothing is claimable). */
  paidThrough: Date;
}

function clampDays(days: number, termDays: number): number {
  return Math.min(Math.max(0, days), termDays);
}

/** Full 24h periods between `createdAt` and `at`, clamped to [0, termDays]. */
export function elapsedDays(createdAt: Date, at: Date, termDays: number): number {
  return clampDays(Math.floor((at.getTime() - createdAt.getTime()) / DAY_MS), termDays);
}

/** UTC midnights crossed between the two instants (the pre-2026-12 rule). */
function legacyUtcDaysCrossed(createdAt: Date, at: Date): number {
  return Math.floor(at.getTime() / DAY_MS) - Math.floor(createdAt.getTime() / DAY_MS);
}

/** Days of yield already paid, as recorded by the claim marker. */
export function claimedDays(pos: YieldPosition): number {
  const exact = elapsedDays(pos.createdAt, pos.lastClaimedAt, pos.termDays);
  const legacy = clampDays(legacyUtcDaysCrossed(pos.createdAt, pos.lastClaimedAt), pos.termDays);
  return Math.max(exact, legacy);
}

/** Days of yield that can be claimed at `now`. */
export function claimableDays(pos: YieldPosition, now: Date): number {
  return Math.max(0, elapsedDays(pos.createdAt, now, pos.termDays) - claimedDays(pos));
}

/**
 * Whole-unit yield for days `fromDay` (exclusive) to `toDay` (inclusive) of the
 * term. Computed as a difference of cumulative floors, so any split of the
 * term into claims sums to exactly `floor(principal * ratePct / 100)`.
 */
export function accruedYield(pos: YieldPosition, fromDay: number, toDay: number): number {
  const from = clampDays(fromDay, pos.termDays);
  const to = clampDays(toDay, pos.termDays);
  if (to <= from || pos.termDays <= 0) return 0;
  const cumulative = (d: number) => Math.floor((pos.principal * pos.ratePct * d) / (pos.termDays * 100));
  return cumulative(to) - cumulative(from);
}

/** What a yield claim at `now` pays and the marker it must persist. */
export function claimYield(pos: YieldPosition, now: Date): ClaimResult {
  const already = claimedDays(pos);
  const days = claimableDays(pos, now);
  if (days < 1) return { days: 0, amount: 0, paidThrough: pos.lastClaimedAt };
  return {
    days,
    amount: accruedYield(pos, already, already + days),
    paidThrough: new Date(pos.createdAt.getTime() + (already + days) * DAY_MS),
  };
}

/** Unclaimed yield still owed when a matured position is collected. */
export function maturityPayout(pos: YieldPosition): { remainingDays: number; remainingYield: number } {
  const already = claimedDays(pos);
  return {
    remainingDays: pos.termDays - already,
    remainingYield: accruedYield(pos, already, pos.termDays),
  };
}
