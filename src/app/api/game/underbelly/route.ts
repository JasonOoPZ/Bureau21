import { CASINO_PAYOUTS } from "@/lib/balance";
import { creditsHeadroom, playUnderbelly, underbellyDice } from "@/lib/casino";
import { economyTx, guardedPilotUpdate } from "@/lib/economy";
import { getOrCreatePilotState } from "@/lib/game-state";
import { pilotHasGodCard } from "@/lib/item-data";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { STATION_DISTRICT, districtLockedMessage } from "@/lib/station-locks";
import { NextResponse } from "next/server";
import { z } from "zod";

const UNLOCK_LEVEL = 5;
const MIN_BET = 10;
const MAX_BET = 500;

const schema = z.object({
  bet: z.number().int().min(MIN_BET).max(MAX_BET),
});

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("underbelly", auth.userId);
  if (limited) return limited;

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);
  const districtLocked = districtLockedMessage(STATION_DISTRICT.underbelly, pilot.createdAt, new Date());
  if (districtLocked) {
    return NextResponse.json({ error: districtLocked, code: "district_locked" }, { status: 403 });
  }
  const godCard = await pilotHasGodCard(auth.userId);

  if (!godCard && pilot.level < UNLOCK_LEVEL) {
    return NextResponse.json(
      { error: `Underbelly requires Level ${UNLOCK_LEVEL}. You are Level ${pilot.level}.` },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: `Bet must be between ${MIN_BET} and ${MAX_BET} credits.` },
      { status: 400 }
    );
  }

  const { bet } = parsed.data;

  if (pilot.credits < bet) {
    return NextResponse.json(
      { error: "Insufficient credits for that bet." },
      { status: 400 }
    );
  }

  const { won, payout } = playUnderbelly(bet);

  // The dice are display only, derived from the decided outcome so they always
  // agree with it: a win shows 8 or more, a loss 7 or less.
  const [die1, die2] = underbellyDice(won);
  const diceTotal = die1 + die2;

  // Guarded, relative settle: the stake must still be covered at write time.
  // The payout is clamped to what still fits in the Int32 credits column,
  // measured on the row the stake was taken from (as the casino route does).
  const settled = await economyTx(async (tx) => {
    const staked = await guardedPilotUpdate(tx, auth.userId, { credits: { gte: bet } }, { credits: { decrement: bet } });
    if (!staked) return null;
    const paid = creditsHeadroom(staked.credits, payout);
    if (paid === 0) return { row: staked, paid };
    const row = await guardedPilotUpdate(tx, auth.userId, {}, { credits: { increment: paid } });
    return row ? { row, paid } : null;
  });
  if (!settled) {
    return NextResponse.json(
      { error: "Insufficient credits for that bet." },
      { status: 400 }
    );
  }
  const newCredits = settled.row.credits;
  const creditDelta = settled.paid - bet;

  return NextResponse.json({
    won,
    bet,
    creditDelta,
    newCredits,
    die1,
    die2,
    diceTotal,
    message: won
      ? `Lucky roll! You won ${creditDelta} credits (${CASINO_PAYOUTS.UNDERBELLY_MULTIPLIER}x).`
      : `House wins. You lost ${bet} credits.`,
  });
}
