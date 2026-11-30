import { recordSeasonGainAfterCommit } from "@/lib/season-stats";
import { FIGHT_PIT_BALANCE } from "@/lib/balance";
import { panicGainOnLoss, resolvePvpBattle, simulateWinChance, type PvpPilotInput } from "@/lib/battle-engine";
import { guardedPilotUpdate, settleLevelProgression } from "@/lib/economy";
import { pickPitOpponentLevel, pitEntryFee, pitOpponent, pitPurse } from "@/lib/fight-pit";
import { recordContractProgress } from "@/lib/daily-contracts-store";
import { loadPilotForPlay } from "@/lib/pilot-sync";
import { planMotivationSpend } from "@/lib/vitals";
import { prisma } from "@/lib/prisma";
import { secureRandom } from "@/lib/secure-random";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";

export async function POST() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("fight-pit", auth.userId);
  if (limited) return limited;

  // Regenerated Life Force is persisted first, so the fight uses current LF.
  const pilot = await loadPilotForPlay(auth.userId, auth.name, { inventory: true });
  const spend = planMotivationSpend(pilot, FIGHT_PIT_BALANCE.MOTIVATION_COST);

  if (spend.available < FIGHT_PIT_BALANCE.MOTIVATION_COST) {
    return NextResponse.json(
      { error: `Need ${FIGHT_PIT_BALANCE.MOTIVATION_COST} motivation to enter the pit.` },
      { status: 400 }
    );
  }

  if (pilot.lifeForce < FIGHT_PIT_BALANCE.MIN_LIFE_FORCE) {
    return NextResponse.json({ error: "Too injured to fight. Recover life force first." }, { status: 400 });
  }

  const entryFee = pitEntryFee(pilot.level);
  if (pilot.credits < entryFee) {
    return NextResponse.json({ error: `Need ${entryFee} credits entry fee.` }, { status: 400 });
  }

  // An opponent within two levels of the pilot, fought with the PvP engine.
  const opponentLevel = pickPitOpponentLevel(pilot.level, secureRandom);
  const opponent = pitOpponent(opponentLevel);
  const fighter: PvpPilotInput = {
    callsign: pilot.callsign,
    level: pilot.level,
    lifeForce: pilot.lifeForce,
    // Allocated HP (#9) is part of the pilot's maximum in the pit too.
    bonusLifeForce: pilot.bonusLifeForce,
    strength: pilot.strength,
    speed: pilot.speed,
    confidence: pilot.confidence,
    panic: pilot.panic,
    atkSplit: pilot.atkSplit,
    characterSlug: pilot.characterSlug,
    inventory: pilot.inventory,
  };

  const odds = simulateWinChance(fighter, opponent, undefined, undefined, FIGHT_PIT_BALANCE.ODDS_SIMULATIONS, secureRandom);
  const outcome = resolvePvpBattle(fighter, opponent, undefined, undefined, secureRandom);
  const won = outcome.winner === "attacker";

  // The engine's credit purse is PvP-only; the pit pays its own purse.
  const purse = won ? pitPurse(opponentLevel) : 0;
  const creditsDelta = purse + (won ? 0 : -entryFee);
  const xpReward = won
    ? opponentLevel * FIGHT_PIT_BALANCE.WIN_XP_PER_LEVEL
    : opponentLevel * FIGHT_PIT_BALANCE.LOSS_XP_PER_LEVEL;
  // The engine never leaves a fighter below 1 LF.
  const lfLost = Math.max(0, pilot.lifeForce - outcome.attackerLfAfter);

  // One guarded write. The motivation snapshot and the Life Force the fight
  // was simulated with must both be unchanged (compare-and-swap), and the entry
  // fee must still be covered: N parallel fights from one snapshot resolve
  // exactly one. LF is written as the damage taken, never as an absolute.
  const updated = await guardedPilotUpdate(
    prisma,
    auth.userId,
    { ...spend.guard, lifeForce: pilot.lifeForce, credits: { gte: entryFee } },
    {
      ...spend.data,
      credits: { increment: creditsDelta },
      xp: { increment: xpReward },
      lifeForce: { decrement: lfLost },
      panic: { increment: won ? 0 : panicGainOnLoss(pilot.panic) },
    }
  );
  if (!updated) {
    return NextResponse.json(
      { error: "Another action is still resolving. Try again." },
      { status: 409 }
    );
  }

  // Fight Pit bouts are against the house, not players: XP and net winnings
  // count for the season, wins do not count as PvP.
  await recordSeasonGainAfterCommit(updated.id, { xpEarned: xpReward, creditsEarned: creditsDelta });
  await settleLevelProgression(prisma, auth.userId);
  if (won) await recordContractProgress(pilot.id, "pit_win");

  return NextResponse.json({
    won,
    opponent: opponent.callsign,
    opponentLevel,
    /** Estimated win chance against this opponent (both at full LF), in percent. */
    winChance: odds.winPct,
    rounds: outcome.rounds.map((r) =>
      r.dodged
        ? `R${r.round}: ${r.defender} dodges ${r.attacker}.`
        : `R${r.round}: ${r.attacker} hits ${r.defender} for ${r.damage} damage${r.crit ? " [CRIT]" : ""}.`
    ),
    // Gross credits returned on a win: the fee back plus the purse.
    creditsReward: won ? entryFee + purse : 0,
    entryFee,
    netCredits: creditsDelta,
    xpReward,
    lfLost,
    lfRemaining: updated.lifeForce,
    credits: updated.credits,
    motivationLeft: updated.motivation,
  });
}
