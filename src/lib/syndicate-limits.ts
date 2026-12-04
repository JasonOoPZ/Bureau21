import { isRateLimited, recordRateLimitHit, tooManyRequests } from "@/lib/rate-limit";
import { syndicateLimitKeys, type SyndicateAction } from "@/lib/syndicate";

/**
 * Durable (Postgres, cross-instance) daily limits for syndicate membership
 * changes. Checked up front and recorded only after the action succeeded, so a
 * rejected create (no credits, name taken) does not burn the day's budget.
 * Check and record are separate statements: truly simultaneous requests can
 * overshoot by a request or two, which is fine for an anti-churn cap.
 */
export async function syndicateLimitResponse(action: SyndicateAction, userId: string): Promise<Response | null> {
  for (const { key, max, windowMs } of syndicateLimitKeys(action, userId)) {
    const state = await isRateLimited(key, max, windowMs);
    if (state.limited) {
      return tooManyRequests("Too many syndicate changes today. Try again later.", state.retryAfterMs);
    }
  }
  return null;
}

export async function recordSyndicateAction(action: SyndicateAction, userId: string): Promise<void> {
  try {
    await Promise.all(
      syndicateLimitKeys(action, userId).map(({ key, windowMs }) => recordRateLimitHit(key, windowMs))
    );
  } catch (error) {
    // The action already happened; failing the response now would only confuse the player.
    console.error("[syndicate] could not record rate-limit hit", { action, userId, error });
  }
}
