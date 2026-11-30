import { recordSeasonGainAfterCommit } from "@/lib/season-stats";
import { FISHING_BALANCE, pickWeighted } from "@/lib/balance";
import { adjustCatchRoll } from "@/lib/course-effects";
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

const MOTIVATION_COST = FISHING_BALANCE.MOTIVATION_COST;

export async function POST() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("fishing", auth.userId);
  if (limited) return limited;

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);

  const spend = planMotivationSpend(pilot, MOTIVATION_COST);

  if (spend.available < MOTIVATION_COST) {
    return NextResponse.json({ error: `Need ${MOTIVATION_COST} motivation to fish.` }, { status: 400 });
  }

  // #18's rebalanced catch table (read low-is-rare by pickWeighted); the Void
  // Fishing course (#14) shifts the roll up to 10% toward the rare end.
  const roll = adjustCatchRoll(secureRandom(), await getCoursePoints(pilot.id, "void_fishing"));
  const caught = pickWeighted(FISHING_BALANCE.CATCHES, roll);
  const catchName = caught.name;
  const catchValue = caught.credits;
  const rarity = caught.rarity;

  // Compare-and-swap on the motivation snapshot: N parallel casts computed
  // from the same snapshot pay for, and land, exactly one.
  const updated = await guardedPilotUpdate(prisma, auth.userId, spend.guard, {
    ...spend.data,
    credits: { increment: catchValue },
    fish: { increment: catchValue > 0 ? 1 : 0 },
  });
  if (!updated) {
    return NextResponse.json(
      { error: "Another action is still resolving. Try again." },
      { status: 409 }
    );
  }

  await recordSeasonGainAfterCommit(updated.id, { creditsEarned: catchValue });
  await recordContractProgress(pilot.id, "fish");

  return NextResponse.json({
    catchName,
    catchValue,
    rarity,
    totalFish: updated.fish,
    credits: updated.credits,
    motivationLeft: updated.motivation,
  });
}
