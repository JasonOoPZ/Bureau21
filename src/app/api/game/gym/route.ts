import { GYM_TRAINING } from "@/lib/balance";
import { GAME_CONSTANTS, computeGymEnergy, getConfidenceCap } from "@/lib/constants";
import { guardedPilotUpdate } from "@/lib/economy";
import { hoursUntilGymReset, resolveGymEnergy } from "@/lib/gym";
import { hktDayNumber } from "@/lib/hkt";
import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { throttleUser } from "@/lib/rate-limit";
import { recordContractProgress } from "@/lib/daily-contracts-store";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";
import { z } from "zod";

/** Costs and gains live in GYM_TRAINING (src/lib/balance.ts). */
const TRAINING_OPTIONS = GYM_TRAINING;

const MAX_GYM_STREAK_DAYS = 30;

type TrainingType = keyof typeof TRAINING_OPTIONS;

const schema = z.object({
  training: z.enum(["strength", "speed", "endurance", "panic_control"]),
});

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("gym", auth.userId);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid training type." }, { status: 400 });
  }

  const training = parsed.data.training as TrainingType;
  const option = TRAINING_OPTIONS[training];

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);

  // Resolve energy (refills at midnight HKT)
  const now = new Date();
  const { energy: currentEnergy, didReset } = resolveGymEnergy(pilot, now);

  if (currentEnergy < option.cost) {
    return NextResponse.json(
      {
        error: `Not enough gym energy. Need ${option.cost}, have ${currentEnergy}. Energy refills at midnight HKT.`,
      },
      { status: 400 }
    );
  }

  // Gym streak counts consecutive HKT calendar days, not sessions: training
  // again on the same day keeps it, the next day extends it, a missed day
  // (or a first visit) starts over.
  const daysSinceLast = pilot.lastGymAt
    ? hktDayNumber(now) - hktDayNumber(pilot.lastGymAt)
    : null;

  let newStreak = pilot.gymStreak;
  if (daysSinceLast === null || daysSinceLast > 1) {
    newStreak = 0; // streak broken
  } else if (daysSinceLast === 1) {
    newStreak = Math.min(pilot.gymStreak + 1, MAX_GYM_STREAK_DAYS);
  }

  const streakBonus = 1 + newStreak * GAME_CONSTANTS.GYM_STREAK_BONUS_PER_DAY;
  const effectiveGain = option.gain * streakBonus;

  // Stat gains are relative so they never overwrite a concurrent change.
  let statGain: Prisma.PilotStateUpdateManyMutationInput;
  if (training === "strength") {
    statGain = { strength: { increment: effectiveGain } };
  } else if (training === "speed") {
    statGain = { speed: { increment: effectiveGain } };
  } else if (training === "endurance") {
    statGain = { endurance: { increment: effectiveGain } };
  } else {
    // Relative, never an absolute 0: a fight loss landing between our read and
    // write only ever raises panic, so decrementing by at most the panic we read
    // can't go below zero and can't erase that loss.
    statGain =
      effectiveGain >= 0
        ? { panic: { increment: effectiveGain } }
        : { panic: { decrement: Math.min(pilot.panic, -effectiveGain) } };
  }

  // Energy (with its daily reset) is derived from (gymEnergy, lastGymEnergyAt).
  // The write is a compare-and-swap on exactly that pair: of N parallel sessions
  // computed from the same snapshot only one is charged and trained; the others
  // are rejected and must retry against the reduced energy.
  const trained = await guardedPilotUpdate(
    prisma,
    auth.userId,
    { gymEnergy: pilot.gymEnergy, lastGymEnergyAt: pilot.lastGymEnergyAt },
    {
      gymEnergy: currentEnergy - option.cost,
      gymStreak: newStreak,
      lastGymAt: now,
      ...(didReset ? { lastGymEnergyAt: now } : {}),
      ...statGain,
    }
  );

  if (!trained) {
    return NextResponse.json(
      { error: "Another training session is still resolving. Try again." },
      { status: 409 }
    );
  }

  await prisma.gymLog.create({
    data: {
      pilotId: pilot.id,
      training,
      gain: effectiveGain,
      energyCost: option.cost,
    },
  });
  // Only after the session was paid for (never throws).
  await recordContractProgress(pilot.id, "gym");

  const gainLabel =
    training === "panic_control"
      ? `Panic reduced by ${Math.abs(effectiveGain).toFixed(3)}`
      : `${option.label} +${effectiveGain.toFixed(3)}`;

  const streakLabel = newStreak > 0 ? ` (${newStreak}-day streak, ×${streakBonus.toFixed(2)} bonus)` : "";

  return NextResponse.json({
    message: `Training complete: ${gainLabel}${streakLabel}.`,
    gymEnergy: currentEnergy - option.cost,
    gymStreak: newStreak,
    training,
    gainApplied: effectiveGain,
  });
}

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);

  const now = new Date();
  const { energy: currentEnergy, didReset } = resolveGymEnergy(pilot, now);

  if (didReset) {
    // Only refill if nobody reset (or trained) since we read the row; otherwise
    // a slow GET would hand back a full bar that a POST already spent.
    await guardedPilotUpdate(
      prisma,
      auth.userId,
      { gymEnergy: pilot.gymEnergy, lastGymEnergyAt: pilot.lastGymEnergyAt },
      { gymEnergy: currentEnergy, lastGymEnergyAt: now }
    );
  }

  const energyBreakdown = computeGymEnergy(pilot.endurance, pilot.gymStreak);

  const hoursUntilReset = hoursUntilGymReset(now);

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const gymLogs = await prisma.gymLog.findMany({
    where: { pilotId: pilot.id, createdAt: { gte: thirtyDaysAgo } },
    orderBy: { createdAt: "desc" },
    select: { training: true, gain: true, energyCost: true, createdAt: true },
  });

  return NextResponse.json({
    gymEnergy: currentEnergy,
    energyBreakdown,
    hoursUntilReset,
    gymStreak: pilot.gymStreak,
    lastGymAt: pilot.lastGymAt,
    strength: pilot.strength,
    speed: pilot.speed,
    endurance: pilot.endurance,
    panic: pilot.panic,
    confidence: pilot.confidence,
    confidenceCap: getConfidenceCap(pilot.characterSlug),
    gymLogs: gymLogs.map((l) => ({
      ...l,
      createdAt: l.createdAt.toISOString(),
    })),
    trainingOptions: Object.entries(TRAINING_OPTIONS).map(([key, val]) => ({
      key,
      label: val.label,
      cost: val.cost,
    })),
  });
}
