/**
 * Syndicate rules shared by the create / join / leave routes. Pure: no
 * database or Next imports.
 *
 * Founding used to be free and unlimited, so one pilot could loop
 * create -> leave (disband) -> create to squat names and tags, or churn rows.
 * Founding now costs credits (debited in the same transaction as the
 * create), and membership changes are capped per user per day by the
 * durable (cross-instance) limiter.
 */

export const SYNDICATE_CREATION_COST = 1_000;

/** Syndicates one pilot may found per day. */
export const SYNDICATE_CREATE_MAX_PER_DAY = 2;
/** Create + join + leave actions per pilot per day, combined. */
export const SYNDICATE_MEMBERSHIP_MAX_PER_DAY = 8;

const DAY_MS = 24 * 60 * 60_000;

export type SyndicateAction = "create" | "join" | "leave";

export interface SyndicateLimit {
  key: string;
  max: number;
  windowMs: number;
}

/** Every durable limit an action must pass, most specific first. */
export function syndicateLimitKeys(action: SyndicateAction, userId: string): SyndicateLimit[] {
  const membership = { key: `syndicate:membership:${userId}`, max: SYNDICATE_MEMBERSHIP_MAX_PER_DAY, windowMs: DAY_MS };
  if (action !== "create") return [membership];
  return [{ key: `syndicate:create:${userId}`, max: SYNDICATE_CREATE_MAX_PER_DAY, windowMs: DAY_MS }, membership];
}
