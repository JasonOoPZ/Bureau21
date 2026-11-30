import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import { isUniqueViolation } from "@/lib/prisma-errors";
import { requireUser } from "@/lib/require-user";
import { recordSyndicateAction, syndicateLimitResponse } from "@/lib/syndicate-limits";
import { STATION_DISTRICT, districtLockedMessage } from "@/lib/station-locks";
import { NextResponse } from "next/server";
import { z } from "zod";

const joinSchema = z.object({ tag: z.string().min(2).max(6) });

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const limited = await syndicateLimitResponse("join", auth.userId);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const parsed = joinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid tag." }, { status: 400 });
  }

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);
  const districtLocked = districtLockedMessage(STATION_DISTRICT.syndicateRow, pilot.createdAt, new Date());
  if (districtLocked) {
    return NextResponse.json({ error: districtLocked, code: "district_locked" }, { status: 403 });
  }

  const alreadyIn = await prisma.syndicateMember.findUnique({ where: { pilotId: pilot.id } });
  if (alreadyIn) {
    return NextResponse.json({ error: "Leave your current syndicate first." }, { status: 400 });
  }

  const syndicate = await prisma.syndicate.findUnique({
    where: { tag: parsed.data.tag.toUpperCase() },
  });
  if (!syndicate) {
    return NextResponse.json({ error: "No syndicate found with that tag." }, { status: 404 });
  }

  try {
    await prisma.syndicateMember.create({
      data: { syndicateId: syndicate.id, pilotId: pilot.id, role: "member" },
    });
  } catch (error) {
    // A parallel join (or create) claimed this pilot's membership first.
    if (isUniqueViolation(error)) {
      return NextResponse.json({ error: "Leave your current syndicate first." }, { status: 400 });
    }
    throw error;
  }

  await recordSyndicateAction("join", auth.userId);
  return NextResponse.json({ success: true, syndicate });
}
