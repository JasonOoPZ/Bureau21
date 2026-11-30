import type { Db } from "@/lib/economy";
import { prisma } from "@/lib/prisma";
import { getCurrentSeason } from "@/lib/constants";
import { normalizeSeasonGain, type SeasonGain } from "@/lib/seasons";

/**
 * Season stat writes. One row per (seasonId, pilotId), created on the first
 * gain of the month. Each write is a single INSERT ... ON CONFLICT DO UPDATE
 * that adds a delta, so parallel writers never overwrite each other, and the
 * sum is computed in bigint and clamped to Int32 so a long season can never
 * fail a request with an integer overflow.
 */

export type { SeasonGain };

/**
 * Add `gain` to the pilot's row for the season containing `now`. Use the
 * transaction client when the gain itself is written in a transaction, so a
 * rolled-back action is never counted.
 */
export async function recordSeasonGain(
  db: Db,
  pilotId: string,
  gain: SeasonGain,
  now: Date = new Date()
): Promise<void> {
  const delta = normalizeSeasonGain(gain);
  if (!delta) return;
  const seasonId = getCurrentSeason(now);

  await db.$executeRaw`
    INSERT INTO "SeasonStat" ("seasonId", "pilotId", "pvpWins", "pvpLosses", "xpEarned", "creditsEarned", "updatedAt")
    VALUES (${seasonId}, ${pilotId}, ${delta.pvpWins}, ${delta.pvpLosses}, ${delta.xpEarned}, ${delta.creditsEarned}, ${now})
    ON CONFLICT ("seasonId", "pilotId") DO UPDATE SET
      "pvpWins"       = LEAST("SeasonStat"."pvpWins"::bigint       + EXCLUDED."pvpWins",       2147483647)::int,
      "pvpLosses"     = LEAST("SeasonStat"."pvpLosses"::bigint     + EXCLUDED."pvpLosses",     2147483647)::int,
      "xpEarned"      = LEAST("SeasonStat"."xpEarned"::bigint      + EXCLUDED."xpEarned",      2147483647)::int,
      "creditsEarned" = LEAST("SeasonStat"."creditsEarned"::bigint + EXCLUDED."creditsEarned", 2147483647)::int,
      "updatedAt"     = EXCLUDED."updatedAt"`;
}

/**
 * For gains that were already committed outside a transaction (most single
 * guarded writes). Never throws: the player has already been paid, and a
 * missed leaderboard point must not turn that into an error. Failures are
 * logged.
 */
export async function recordSeasonGainAfterCommit(
  pilotId: string,
  gain: SeasonGain,
  now: Date = new Date()
): Promise<void> {
  try {
    await recordSeasonGain(prisma, pilotId, gain, now);
  } catch (error) {
    console.error("[seasons] season stat not recorded", { pilotId, gain, error });
  }
}
