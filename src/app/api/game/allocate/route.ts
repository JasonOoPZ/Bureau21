import { guardedPilotUpdate } from "@/lib/economy";
import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import { getConfidenceCap } from "@/lib/constants";
import type { Prisma } from "@prisma/client";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";
import { z } from "zod";

/**
 * Stats that stat points can raise. Panic is not one: it is a weakness
 * (raises crits taken), gained from losses and trained down at the gym.
 * Panic already allocated stays where it is.
 */
const ALLOCATABLE_STATS = ["hp", "strength", "speed", "endurance", "confidence"] as const;

const schema = z.object({
  stat: z.enum(ALLOCATABLE_STATS),
  points: z.number().int().min(1).max(100),
});

type Stat = z.infer<typeof schema>["stat"];

const STAT_LABELS: Record<Stat, string> = {
  hp: "Life Force",
  strength: "Strength",
  speed: "Speed",
  endurance: "Endurance",
  confidence: "Confidence",
};

/** Relative stat gain — never an absolute value computed from an earlier read. */
function statIncrement(stat: Stat, amount: number): Prisma.PilotStateUpdateManyMutationInput {
  switch (stat) {
    case "hp":
      // Raises the maximum (so regen refills it) and grants the points now.
      return { lifeForce: { increment: amount }, bonusLifeForce: { increment: amount } };
    case "strength":
      return { strength: { increment: amount } };
    case "speed":
      return { speed: { increment: amount } };
    case "endurance":
      return { endurance: { increment: amount } };
    case "confidence":
      return { confidence: { increment: amount } };
  }
}

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("allocate", auth.userId);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  if ((body as { stat?: unknown } | null)?.stat === "panic") {
    return NextResponse.json(
      { error: "Panic cannot be raised with stat points. Train Panic Control at the gym to lower it." },
      { status: 400 }
    );
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const { stat, points } = parsed.data;

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);

  if (pilot.unspentPoints < points) {
    return NextResponse.json(
      { error: `Not enough points. You have ${pilot.unspentPoints} available.` },
      { status: 400 }
    );
  }

  // Confidence is capped (100 for the boosted character, 50 otherwise): only
  // spend the whole points that actually raise it.
  const confidenceCap = getConfidenceCap(pilot.characterSlug);
  const spend =
    stat === "confidence"
      ? Math.min(points, Math.floor(confidenceCap - pilot.confidence))
      : points;

  if (spend < 1) {
    return NextResponse.json({ error: "Max confidence reached." }, { status: 400 });
  }

  // One statement spends the points and grants the stat. The points check is in
  // the WHERE clause, so five parallel requests (one per stat) can only spend
  // what is really there.
  const guard: Prisma.PilotStateWhereInput = {
    unspentPoints: { gte: spend },
    ...(stat === "confidence"
      ? { confidence: { lte: confidenceCap - spend } }
      : {}),
  };

  const updated = await guardedPilotUpdate(prisma, auth.userId, guard, {
    unspentPoints: { decrement: spend },
    ...statIncrement(stat, spend),
  });

  if (!updated) {
    const fresh = await prisma.pilotState.findUnique({
      where: { userId: auth.userId },
      select: { unspentPoints: true },
    });
    const available = fresh?.unspentPoints ?? 0;
    return NextResponse.json(
      {
        error:
          available < spend
            ? `Not enough points. You have ${available} available.`
            : "Max confidence reached.",
      },
      { status: 400 }
    );
  }

  return NextResponse.json({
    ok: true,
    stat,
    // points actually spent (fewer than requested when clamped by a cap)
    points: spend,
    requested: points,
    gain: `+${spend} ${STAT_LABELS[stat]}`,
    remaining: updated.unspentPoints,
  });
}
