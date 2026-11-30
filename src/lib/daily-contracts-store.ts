import type { Mission } from "@prisma/client";
import {
  dailyContractDayPrefix,
  dailyContractTitle,
  dailyContractViews,
  missingDailyTemplates,
  pickDailyContracts,
  picksForAction,
  type ContractAction,
  type DailyContractView,
} from "@/lib/daily-contracts";
import { EconomyError, economyTx, guardedPilotUpdate, settleLevelProgression } from "@/lib/economy";
import { INT32_MAX } from "@/lib/casino-crash";
import { hktDateKey } from "@/lib/hkt";
import { prisma } from "@/lib/prisma";

/**
 * Daily contract persistence on the existing Mission table (see
 * daily-contracts.ts for the title scheme and row semantics).
 */

function todaysRows(pilotId: string, dateKey: string): Promise<Mission[]> {
  return prisma.mission.findMany({
    where: { pilotId, title: { startsWith: dailyContractDayPrefix(dateKey) } },
  });
}

/**
 * Idempotently create today's contract rows. Mission has no unique
 * constraint on (pilotId, title), so creation row-locks the pilot first:
 * concurrent callers queue and re-read, so each title is inserted once.
 */
async function ensureTodaysRows(pilotId: string, dateKey: string): Promise<Mission[]> {
  const picks = pickDailyContracts(pilotId, dateKey);
  const existing = await todaysRows(pilotId, dateKey);
  if (missingDailyTemplates(existing, picks, dateKey).length === 0) return existing;

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "PilotState" WHERE "id" = ${pilotId} FOR UPDATE`;
    const prefix = dailyContractDayPrefix(dateKey);
    const current = await tx.mission.findMany({ where: { pilotId, title: { startsWith: prefix } } });
    const missing = missingDailyTemplates(current, picks, dateKey);
    if (missing.length === 0) return current;

    await tx.mission.createMany({
      data: missing.map((t) => ({
        pilotId,
        title: dailyContractTitle(dateKey, t.key),
        description: t.description,
        targetCount: t.target,
        rewardXp: t.rewardXp,
        rewardCredits: t.rewardCredits,
      })),
    });
    return tx.mission.findMany({ where: { pilotId, title: { startsWith: prefix } } });
  });
}

/** Today's contracts for the lobby, creating them on first view of the day. */
export async function getDailyContracts(pilotId: string, now: Date = new Date()): Promise<DailyContractView[]> {
  const dateKey = hktDateKey(now);
  const rows = await ensureTodaysRows(pilotId, dateKey);
  return dailyContractViews(rows, pickDailyContracts(pilotId, dateKey), dateKey);
}

/**
 * Advance today's contracts that this action counts toward. Call only after
 * the action itself has been applied. The increment is guarded on
 * currentCount < target, so progress never runs past the goal.
 *
 * Never throws: a progress hiccup must not fail an action the pilot has
 * already been charged for. Failures are logged.
 */
export async function recordContractProgress(
  pilotId: string,
  action: ContractAction,
  now: Date = new Date()
): Promise<void> {
  try {
    const dateKey = hktDateKey(now);
    const matched = picksForAction(pickDailyContracts(pilotId, dateKey), action);
    if (matched.length === 0) return;

    await ensureTodaysRows(pilotId, dateKey);
    for (const template of matched) {
      await prisma.mission.updateMany({
        where: {
          pilotId,
          title: dailyContractTitle(dateKey, template.key),
          completed: false,
          currentCount: { lt: template.target },
        },
        data: { currentCount: { increment: 1 } },
      });
    }
  } catch (error) {
    console.error("[daily-contracts] progress not recorded", { pilotId, action, error });
  }
}

export interface ClaimResult {
  rewardXp: number;
  rewardCredits: number;
  name: string;
}

/**
 * Pay out one of today's completed contracts exactly once. The claim is a
 * compare-and-swap on completed = false inside the same transaction as the
 * payout, so a double click (or N parallel requests) pays once.
 */
export async function claimDailyContract(
  userId: string,
  pilotId: string,
  missionId: string,
  now: Date = new Date()
): Promise<ClaimResult> {
  const dateKey = hktDateKey(now);
  const prefix = dailyContractDayPrefix(dateKey);

  const result = await economyTx(async (tx) => {
    const row = await tx.mission.findFirst({
      where: { id: missionId, pilotId, title: { startsWith: prefix } },
    });
    if (!row) throw new EconomyError("Contract not found or expired.", 404);
    if (row.completed) throw new EconomyError("Contract already claimed.", 409);
    if (row.currentCount < row.targetCount) throw new EconomyError("Contract not complete yet.", 400);

    const claimed = await tx.mission.updateMany({
      where: { id: row.id, pilotId, completed: false, currentCount: { gte: row.targetCount } },
      data: { completed: true },
    });
    if (claimed.count !== 1) throw new EconomyError("Contract already claimed.", 409);

    // Credits are an Int32 column: a reward that would pass the limit saturates
    // at INT32_MAX instead of failing the claim (same rule as the casino).
    const xp = { increment: row.rewardXp };
    const paid =
      (await guardedPilotUpdate(
        tx,
        userId,
        { id: pilotId, credits: { lte: INT32_MAX - row.rewardCredits } },
        { credits: { increment: row.rewardCredits }, xp }
      )) ?? (await guardedPilotUpdate(tx, userId, { id: pilotId }, { credits: INT32_MAX, xp }));
    if (!paid) throw new EconomyError("Pilot not found.", 404);

    const view = dailyContractViews([row], pickDailyContracts(pilotId, dateKey), dateKey)[0];
    return { rewardXp: row.rewardXp, rewardCredits: row.rewardCredits, name: view?.name ?? "Daily contract" };
  });

  await settleLevelProgression(prisma, userId);
  return result;
}
