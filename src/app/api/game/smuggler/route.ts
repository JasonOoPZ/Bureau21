import { recordSeasonGainAfterCommit } from "@/lib/season-stats";
import { pickWeighted, SMUGGLER_BALANCE } from "@/lib/balance";
import { guardedPilotUpdate } from "@/lib/economy";
import { recordContractProgress } from "@/lib/daily-contracts-store";
import { getOrCreatePilotState } from "@/lib/game-state";
import { planMotivationSpend } from "@/lib/vitals";
import { prisma } from "@/lib/prisma";
import { secureRandom } from "@/lib/secure-random";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";

const RUN_MOTIVATION_COST = SMUGGLER_BALANCE.MOTIVATION_COST;

type SmugglerOutcomeKey = (typeof SMUGGLER_BALANCE.OUTCOMES)[number]["key"];

const OUTCOME_TEXT: Record<SmugglerOutcomeKey, string> = {
  busted: "Intercepted by station security! Cargo confiscated and fined.",
  close_call: "Narrow escape from a patrol sweep. Delivered the goods, barely.",
  standard: "Clean delivery. Contact paid in full, no questions asked.",
  express: "Express delivery bonus! Contact was impressed with the speed.",
  vip: "High-value cargo delivered to a VIP client. Premium payout.",
  jackpot: "Black-market auction item delivered to an off-station buyer. Massive payday!",
};

export async function POST() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("smuggler", auth.userId);
  if (limited) return limited;

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);

  const spend = planMotivationSpend(pilot, RUN_MOTIVATION_COST);

  if (spend.available < RUN_MOTIVATION_COST) {
    return NextResponse.json(
      { error: `Need ${RUN_MOTIVATION_COST} motivation for a smuggling run.` },
      { status: 400 }
    );
  }

  // Risk/reward cargo delivery (table in SMUGGLER_BALANCE).
  const result = pickWeighted(SMUGGLER_BALANCE.OUTCOMES, secureRandom());
  const success = result.key !== "busted";
  const outcome = OUTCOME_TEXT[result.key];
  const creditsGained = success
    ? result.credits
    : -Math.min(SMUGGLER_BALANCE.FINE_MAX, Math.floor(pilot.credits * SMUGGLER_BALANCE.FINE_RATIO));

  // Motivation regen is derived from (motivation, lastMotivationAt). The write
  // is a compare-and-swap on exactly that pair, so of N parallel runs computed
  // from the same snapshot only one applies; the rest must retry and pay again.
  const updated = await guardedPilotUpdate(
    prisma,
    auth.userId,
    {
      ...spend.guard,
      // a fine may never push the balance below zero
      ...(creditsGained < 0 ? { credits: { gte: -creditsGained } } : {}),
    },
    {
      ...spend.data,
      credits: { increment: creditsGained },
    }
  );

  if (!updated) {
    return NextResponse.json(
      { error: "Another action is still resolving. Try again." },
      { status: 409 }
    );
  }

  // A bust's fine is negative and counts as 0.
  await recordSeasonGainAfterCommit(updated.id, { creditsEarned: creditsGained });
  if (success) await recordContractProgress(pilot.id, "smuggle");

  return NextResponse.json({
    outcome,
    success,
    creditsGained,
    credits: updated.credits,
    motivationLeft: updated.motivation,
  });
}
