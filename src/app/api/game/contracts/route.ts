import { authOptions } from "@/auth";
import { claimDailyContract, getDailyContracts } from "@/lib/daily-contracts-store";
import { economyErrorResponse } from "@/lib/economy";
import { getOrCreatePilotState } from "@/lib/game-state";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";

const claimSchema = z.object({ missionId: z.string().min(1).max(64) });

/** Today's daily contracts (created on first view of the HKT day). */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);
  return NextResponse.json({ dailyContracts: await getDailyContracts(pilot.id) });
}

/** Claim a completed daily contract. Idempotent: a contract pays once. */
export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = claimSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);

  try {
    const claimed = await claimDailyContract(session.user.id, pilot.id, parsed.data.missionId);
    return NextResponse.json({
      message: `${claimed.name} complete: +${claimed.rewardCredits} credits, +${claimed.rewardXp} XP.`,
      dailyContracts: await getDailyContracts(pilot.id),
    });
  } catch (error) {
    return economyErrorResponse(error);
  }
}
