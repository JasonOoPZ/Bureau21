import { authOptions } from "@/auth";
import { EconomyError, economyErrorResponse, economyTx } from "@/lib/economy";
import { getOrCreatePilotState } from "@/lib/game-state";
import { creditsHeadroom } from "@/lib/casino";
import { pawnValue } from "@/lib/pawn";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({ itemId: z.string().min(1) });

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);

  const item = await prisma.inventoryItem.findFirst({
    where: { id: parsed.data.itemId, pilotId: pilot.id, equipped: false },
  });

  if (!item) {
    return NextResponse.json({ error: "Item not found or is equipped." }, { status: 400 });
  }

  // A share of the catalogue price. Free starter gear, special cards and
  // unknown items are refused, so buy-then-pawn can never mint credits.
  const value = pawnValue(item);
  if (value === null) {
    return NextResponse.json({ error: "The pawn shop won't buy that item." }, { status: 400 });
  }

  try {
    // Deleting the item is the claim: only the request that actually removes it is paid.
    const updated = await economyTx(async (tx) => {
      // Lock the pilot row before touching the item, in the same order as equip,
      // so a concurrent equip and pawn of one item cannot deadlock.
      const locked = await tx.$queryRaw<{ credits: number }[]>`
        SELECT "credits" FROM "PilotState" WHERE "id" = ${pilot.id} FOR UPDATE`;
      if (!locked[0]) throw new EconomyError("Pilot not found.", 404);
      const removed = await tx.inventoryItem.deleteMany({
        where: { id: item.id, pilotId: pilot.id, equipped: false },
      });
      if (removed.count !== 1) throw new EconomyError("Item not found or is equipped.");
      return tx.pilotState.update({
        where: { id: pilot.id },
        data: { credits: { increment: creditsHeadroom(locked[0].credits, value) } },
      });
    });

    return NextResponse.json({
      sold: item.name,
      creditsGained: value,
      credits: updated.credits,
    });
  } catch (error) {
    return economyErrorResponse(error);
  }
}
