import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";

export async function POST() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);

  const membership = await prisma.syndicateMember.findUnique({
    where: { pilotId: pilot.id },
    include: { syndicate: { include: { members: true } } },
  });

  if (!membership) {
    return NextResponse.json({ error: "You are not in a syndicate." }, { status: 400 });
  }

  const isLeader = membership.syndicate.leaderId === pilot.id;
  const memberCount = membership.syndicate.members.length;

  if (isLeader && memberCount > 1) {
    return NextResponse.json(
      { error: "Transfer leadership before leaving. You are the only leader." },
      { status: 400 }
    );
  }

  await prisma.syndicateMember.delete({ where: { pilotId: pilot.id } });

  // Disband if last member
  if (memberCount === 1) {
    await prisma.syndicate.delete({ where: { id: membership.syndicateId } });
    return NextResponse.json({ success: true, disbanded: true });
  }

  return NextResponse.json({ success: true, disbanded: false });
}
