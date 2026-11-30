import { getOrCreatePilotState } from "@/lib/game-state";
import { EconomyError, economyErrorResponse, economyTx, guardedPilotUpdate } from "@/lib/economy";
import { prisma } from "@/lib/prisma";
import { isUniqueViolation } from "@/lib/prisma-errors";
import { SYNDICATE_CREATION_COST } from "@/lib/syndicate";
import { recordSyndicateAction, syndicateLimitResponse } from "@/lib/syndicate-limits";
import { requireUser } from "@/lib/require-user";
import { STATION_DISTRICT, districtLockedMessage } from "@/lib/station-locks";
import { NextResponse } from "next/server";
import { z } from "zod";

const createSchema = z.object({
  name: z.string().trim().min(3).max(40),
  tag: z
    .string()
    .min(2)
    .max(6)
    .regex(/^[A-Z0-9]+$/, "Tag must be uppercase letters/numbers only."),
  description: z.string().max(200).optional(),
});

// GET — list syndicates (top 20 by member count)
export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const pilot = await prisma.pilotState.findUnique({
    where: { userId: auth.userId },
    include: { syndicateMember: { include: { syndicate: { include: { members: true } } } } },
  });

  const syndicates = await prisma.syndicate.findMany({
    include: { members: true },
    orderBy: { members: { _count: "desc" } },
    take: 20,
  });

  return NextResponse.json({
    current: pilot?.syndicateMember?.syndicate ?? null,
    currentRole: pilot?.syndicateMember?.role ?? null,
    syndicates: syndicates.map((s) => ({
      id: s.id,
      name: s.name,
      tag: s.tag,
      description: s.description,
      treasury: s.treasury,
      leaderId: s.leaderId,
      memberCount: s.members.length,
    })),
  });
}

// POST — found a new syndicate (costs SYNDICATE_CREATION_COST credits)
export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const limited = await syndicateLimitResponse("create", auth.userId);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? "Invalid input.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);
  const districtLocked = districtLockedMessage(STATION_DISTRICT.syndicateRow, pilot.createdAt, new Date());
  if (districtLocked) {
    return NextResponse.json({ error: districtLocked, code: "district_locked" }, { status: 403 });
  }
  const insufficientCredits = `Founding a syndicate costs ${SYNDICATE_CREATION_COST.toLocaleString()} credits.`;

  // Friendly early exits; the guarded debit and the unique constraints on
  // name, tag and membership below are the real guards.
  if (pilot.credits < SYNDICATE_CREATION_COST) {
    return NextResponse.json({ error: insufficientCredits }, { status: 400 });
  }

  const existing = await prisma.syndicateMember.findUnique({ where: { pilotId: pilot.id } });
  if (existing) {
    return NextResponse.json({ error: "Leave your current syndicate first." }, { status: 400 });
  }

  const { name, tag, description } = parsed.data;
  const conflict = await prisma.syndicate.findFirst({
    where: { OR: [{ name }, { tag }] },
  });
  if (conflict) {
    return NextResponse.json({ error: "That name or tag is already taken." }, { status: 400 });
  }

  try {
    // Debit and create in one transaction: a unique violation (name, tag or
    // membership taken by a parallel request) rolls the debit back too.
    const syndicate = await economyTx(async (tx) => {
      const paid = await guardedPilotUpdate(
        tx,
        auth.userId,
        { credits: { gte: SYNDICATE_CREATION_COST } },
        { credits: { decrement: SYNDICATE_CREATION_COST } }
      );
      if (!paid) throw new EconomyError(insufficientCredits);

      return tx.syndicate.create({
        data: {
          name,
          tag: tag.toUpperCase(),
          description: description ?? "",
          leaderId: pilot.id,
          members: { create: { pilotId: pilot.id, role: "leader" } },
        },
        include: { members: true },
      });
    });

    await recordSyndicateAction("create", auth.userId);
    return NextResponse.json({ syndicate, creditsSpent: SYNDICATE_CREATION_COST });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return NextResponse.json(
        { error: "That name or tag is already taken, or you are already in a syndicate." },
        { status: 400 }
      );
    }
    return economyErrorResponse(error);
  }
}
