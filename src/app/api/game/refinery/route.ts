import { authOptions } from "@/auth";
import { guardedPilotUpdate } from "@/lib/economy";
import { refineryCredits } from "@/lib/course-effects";
import { getCoursePoints } from "@/lib/course-progress";
import { recordContractProgress } from "@/lib/daily-contracts-store";
import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";

const CREDITS_PER_ORE = 3;

const schema = z.object({ amount: z.number().int().min(1).max(9999) });

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid amount." }, { status: 400 });
  }

  const { amount } = parsed.data;
  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);
  // Ore Smelting course: up to +10% credits per ore at mastery.
  const totalCredits = refineryCredits(amount, CREDITS_PER_ORE, await getCoursePoints(pilot.id, "smelting"));

  // The ore check lives in the WHERE clause: parallel sells cannot spend the same ore twice.
  const updated = await guardedPilotUpdate(
    prisma,
    session.user.id,
    { ore: { gte: amount } },
    { ore: { decrement: amount }, credits: { increment: totalCredits } }
  );

  if (!updated) {
    return NextResponse.json({ error: `Not enough ore. Have ${pilot.ore}.` }, { status: 400 });
  }

  await recordContractProgress(pilot.id, "refine");

  return NextResponse.json({
    oreUsed: amount,
    creditsGained: totalCredits,
    oreLeft: updated.ore,
    credits: updated.credits,
  });
}
