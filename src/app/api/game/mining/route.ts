import { recordSeasonGainAfterCommit } from "@/lib/season-stats";
import { MINING_BALANCE, pickWeighted } from "@/lib/balance";
import { mineOreYield } from "@/lib/course-effects";
import { getCoursePoints } from "@/lib/course-progress";
import { recordContractProgress } from "@/lib/daily-contracts-store";
import { getOrCreatePilotState } from "@/lib/game-state";
import { guardedPilotUpdate } from "@/lib/economy";
import { planMotivationSpend } from "@/lib/vitals";
import { prisma } from "@/lib/prisma";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { secureRandom } from "@/lib/secure-random";
import { NextResponse } from "next/server";

const MOTIVATION_COST = MINING_BALANCE.MOTIVATION_COST;

/** Uniform integer in [min, max]. */
function rollBetween(min: number, max: number): number {
  return min + Math.floor(secureRandom() * (max - min + 1));
}

export async function POST() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("mining", auth.userId);
  if (limited) return limited;

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);

  const spend = planMotivationSpend(pilot, MOTIVATION_COST);

  if (spend.available < MOTIVATION_COST) {
    return NextResponse.json({ error: `Need ${MOTIVATION_COST} motivation to mine.` }, { status: 400 });
  }

  const found = pickWeighted(MINING_BALANCE.FINDS, secureRandom());
  const baseOre = rollBetween(MINING_BALANCE.ORE_MIN, MINING_BALANCE.ORE_MAX) + found.ore;
  // Asteroid Mining course: up to +10% ore at mastery (#14), on #18's rebalanced yield.
  const totalOre = mineOreYield(baseOre, await getCoursePoints(pilot.id, "asteroid_mining"));
  const contractCredits =
    rollBetween(MINING_BALANCE.CONTRACT_CREDITS_MIN, MINING_BALANCE.CONTRACT_CREDITS_MAX) + found.credits;
  const find =
    found.ore > 0 ? `${found.text} +${found.ore} ore and +${found.credits} credits bonus.` : found.text;

  // Compare-and-swap on the motivation snapshot: N parallel digs computed
  // from the same snapshot pay for, and yield, exactly one.
  const updated = await guardedPilotUpdate(prisma, auth.userId, spend.guard, {
    ...spend.data,
    ore: { increment: totalOre },
    credits: { increment: contractCredits },
  });
  if (!updated) {
    return NextResponse.json(
      { error: "Another action is still resolving. Try again." },
      { status: 409 }
    );
  }

  await recordSeasonGainAfterCommit(updated.id, { creditsEarned: contractCredits });
  await recordContractProgress(pilot.id, "dig");

  return NextResponse.json({
    oreGained: totalOre,
    creditsGained: contractCredits,
    credits: updated.credits,
    find,
    totalOre: updated.ore,
    motivationLeft: updated.motivation,
  });
}
