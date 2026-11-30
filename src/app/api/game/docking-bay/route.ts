import { recordSeasonGainAfterCommit } from "@/lib/season-stats";
import { guardedPilotUpdate, settleLevelProgression } from "@/lib/economy";
import { getOrCreatePilotState } from "@/lib/game-state";
import { pilotHasGodCard } from "@/lib/item-data";
import { prisma } from "@/lib/prisma";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";
import { z } from "zod";

const COOLDOWN_MINUTES = 60;

const JOBS = [
  { id: "courier", label: "Courier Run", description: "Deliver a priority data-package to the outer docks.", levelReq: 1, creditReward: 60, xpReward: 20, durationLabel: "1 hr" },
  { id: "hauler",  label: "Cargo Hauler", description: "Transport bulk freight across three sector waypoints.", levelReq: 5, creditReward: 150, xpReward: 50, durationLabel: "1 hr" },
  { id: "contractor", label: "Independent Contractor", description: "Execute a classified retrieval contract for an unknown client.", levelReq: 10, creditReward: 300, xpReward: 100, durationLabel: "1 hr" },
] as const;

type JobId = "courier" | "hauler" | "contractor";
const schema = z.object({ jobId: z.enum(["courier", "hauler", "contractor"]) });

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);
  const godCard = await pilotHasGodCard(auth.userId);
  const state = await prisma.pilotState.findUnique({ where: { userId: auth.userId } });

  const lastDockAt = state?.lastDockAt ?? new Date(0);
  const elapsedMinutes = (Date.now() - lastDockAt.getTime()) / 60000;
  const cooldownRemaining = Math.max(0, Math.ceil(COOLDOWN_MINUTES - elapsedMinutes));
  const ready = cooldownRemaining === 0;

  return NextResponse.json({
    jobs: JOBS.map((j) => ({ ...j, available: godCard || pilot.level >= j.levelReq })),
    ready,
    cooldownRemaining,
    cooldownMinutes: COOLDOWN_MINUTES,
    lastDockAt: lastDockAt.toISOString(),
    level: pilot.level,
    credits: pilot.credits,
    xp: pilot.xp,
  });
}

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("docking-bay", auth.userId);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid job selection." }, { status: 400 });
  }

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);
  const godCardPost = await pilotHasGodCard(auth.userId);
  const state = await prisma.pilotState.findUnique({ where: { userId: auth.userId } });

  const lastDockAt = state?.lastDockAt ?? new Date(0);
  const elapsedMinutes = (Date.now() - lastDockAt.getTime()) / 60000;

  if (elapsedMinutes < COOLDOWN_MINUTES) {
    const remaining = Math.ceil(COOLDOWN_MINUTES - elapsedMinutes);
    return NextResponse.json(
      { error: `You are already on assignment. Return in ${remaining} minute${remaining === 1 ? "" : "s"}.` },
      { status: 429 }
    );
  }

  const job = JOBS.find((j) => j.id === parsed.data.jobId);
  if (!job) return NextResponse.json({ error: "Unknown job." }, { status: 400 });

  if (!godCardPost && pilot.level < job.levelReq) {
    return NextResponse.json(
      { error: `${job.label} requires Level ${job.levelReq}.` },
      { status: 403 }
    );
  }

  // Claim the cooldown and pay the contract in one statement: of N parallel
  // requests only the one that still sees an expired cooldown is paid.
  const now = new Date();
  const paid = await guardedPilotUpdate(
    prisma,
    auth.userId,
    { lastDockAt: { lte: new Date(now.getTime() - COOLDOWN_MINUTES * 60_000) } },
    {
      credits: { increment: job.creditReward },
      xp: { increment: job.xpReward },
      lastDockAt: now,
    }
  );
  if (!paid) {
    return NextResponse.json(
      { error: "You are already on assignment." },
      { status: 429 }
    );
  }
  await recordSeasonGainAfterCommit(paid.id, { xpEarned: job.xpReward, creditsEarned: job.creditReward }, now);

  // Level-ups (and their stat points) are awarded by a compare-and-swap on level.
  const settled = await settleLevelProgression(prisma, auth.userId);
  const progressed = { level: settled?.level ?? paid.level };

  return NextResponse.json({
    job,
    creditGain: job.creditReward,
    xpGain: job.xpReward,
    newLevel: progressed.level,
    leveledUp: progressed.level > pilot.level,
    message: `Contract complete: ${job.label}. +${job.creditReward} credits, +${job.xpReward} XP.`,
  });
}
