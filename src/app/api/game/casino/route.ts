import { casinoBetSchema, creditsHeadroom, playCasinoGame } from "@/lib/casino";
import { EconomyError, economyErrorResponse, economyTx, guardedPilotUpdate } from "@/lib/economy";
import { rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";

const CASINO_MAX_PER_MINUTE = 60;
const MINUTE_MS = 60_000;

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const userId = auth.userId;

  const limit = rateLimit(`casino:${userId}`, CASINO_MAX_PER_MINUTE, MINUTE_MS);
  if (limit.limited) {
    return tooManyRequests("Too many bets. Slow down.", limit.retryAfterMs);
  }

  const body = await request.json().catch(() => null);
  const parsed = casinoBetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid bet. Bets are 10 to 1,000,000 credits with a valid game and choice." },
      { status: 400 }
    );
  }
  const { game, bet } = parsed.data;

  const result = playCasinoGame(parsed.data);

  try {
    // Debit the stake first (guarded, and it row-locks the pilot), then pay
    // out whatever still fits in the Int32 credits column. Both writes are
    // deltas, so concurrent balance changes elsewhere are never overwritten.
    const settled = await economyTx(async (tx) => {
      const staked = await guardedPilotUpdate(
        tx,
        userId,
        { credits: { gte: bet } },
        { credits: { decrement: bet } }
      );
      if (!staked) throw new EconomyError("Not enough credits.");

      const payout = creditsHeadroom(staked.credits, result.payout);
      const paid =
        payout > 0
          ? await guardedPilotUpdate(tx, userId, {}, { credits: { increment: payout } })
          : staked;
      if (!paid) throw new EconomyError("Pilot not found.", 404);

      await tx.casinoBet.create({
        data: { pilotId: staked.id, game, bet, payout, net: payout - bet },
      });
      return { payout, credits: paid.credits };
    });

    const netChange = settled.payout - bet;
    return NextResponse.json({
      ...result,
      payout: settled.payout,
      bet,
      net_change: netChange,
      new_credits: settled.credits,
    });
  } catch (error) {
    return economyErrorResponse(error);
  }
}
