import { recordSeasonGainAfterCommit } from "@/lib/season-stats";
import { EXPLORATION_BALANCE, pickWeighted } from "@/lib/balance";
import { guardedPilotUpdate, settleLevelProgression } from "@/lib/economy";
import { explorationXp } from "@/lib/course-effects";
import { getCoursePoints } from "@/lib/course-progress";
import { recordContractProgress } from "@/lib/daily-contracts-store";
import { loadPilotForPlay } from "@/lib/pilot-sync";
import { planMotivationSpend } from "@/lib/vitals";
import { prisma } from "@/lib/prisma";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { secureRandom } from "@/lib/secure-random";
import { NextResponse } from "next/server";

const MOTIVATION_COST = EXPLORATION_BALANCE.MOTIVATION_COST;
const FUEL_COST = EXPLORATION_BALANCE.FUEL_COST;

type ExplorationKey = (typeof EXPLORATION_BALANCE.EVENTS)[number]["key"];

const EVENT_TEXT: Record<ExplorationKey, { text: string; type: string }> = {
  legendary: { text: "Discovered an abandoned station! Massive haul of credits and resources.", type: "legendary" },
  rare: { text: "Found a derelict freighter drifting in the void. Salvaged valuable cargo.", type: "rare" },
  uncommon: { text: "Scanned an asteroid field rich with minerals.", type: "uncommon" },
  common_route: { text: "Mapped a new sector route. Navigation data sold for credits.", type: "common" },
  common_flora: { text: "Found a patch of space-borne flora clinging to a rogue asteroid.", type: "common" },
  empty: { text: "Quiet sector. Nothing of note, but the void is always watching.", type: "empty" },
  miss: { text: "Sensors picked up interference. Wasted fuel chasing ghost signals.", type: "miss" },
};

export async function POST() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("exploration", auth.userId);
  if (limited) return limited;

  // Regenerated fuel is persisted first, so the fuel check is never stale.
  const pilot = await loadPilotForPlay(auth.userId, auth.name);
  const spend = planMotivationSpend(pilot, MOTIVATION_COST);

  if (spend.available < MOTIVATION_COST) {
    return NextResponse.json({ error: `Need ${MOTIVATION_COST} motivation to explore.` }, { status: 400 });
  }

  if (pilot.fuel < FUEL_COST) {
    return NextResponse.json({ error: `Need ${FUEL_COST} fuel to launch an expedition.` }, { status: 400 });
  }

  // Random exploration event (table in EXPLORATION_BALANCE).
  const rolled = pickWeighted(EXPLORATION_BALANCE.EVENTS, secureRandom());
  const event = EVENT_TEXT[rolled.key].text;
  const eventType = EVENT_TEXT[rolled.key].type;
  const creditsGained = rolled.credits;
  // Xenobiology course (#14): up to +10% expedition XP at mastery, on #18's table.
  const xpGained = explorationXp(rolled.xp, await getCoursePoints(pilot.id, "xenobiology"));
  const oreGained = rolled.ore;
  const herbsGained = rolled.herbs;

  // One guarded write: the motivation snapshot must be unchanged
  // (compare-and-swap) and the fuel must still be there, so N parallel
  // expeditions from one snapshot pay for, and reward, exactly one.
  const updated = await guardedPilotUpdate(
    prisma,
    auth.userId,
    { ...spend.guard, fuel: { gte: FUEL_COST } },
    {
      ...spend.data,
      fuel: { decrement: FUEL_COST },
      credits: { increment: creditsGained },
      xp: { increment: xpGained },
      ore: { increment: oreGained },
      herbs: { increment: herbsGained },
    }
  );
  if (!updated) {
    return NextResponse.json(
      { error: "Another action is still resolving. Try again." },
      { status: 409 }
    );
  }

  await recordSeasonGainAfterCommit(updated.id, { xpEarned: xpGained, creditsEarned: creditsGained });
  await settleLevelProgression(prisma, auth.userId);
  await recordContractProgress(pilot.id, "explore");

  return NextResponse.json({
    event,
    eventType,
    creditsGained,
    xpGained,
    oreGained,
    herbsGained,
    motivationLeft: updated.motivation,
    fuelLeft: updated.fuel,
  });
}
