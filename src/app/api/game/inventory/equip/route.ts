import { isUniqueViolation } from "@/lib/prisma-errors";
import { EconomyError, economyErrorResponse, economyTx, type Db } from "@/lib/economy";
import { prisma } from "@/lib/prisma";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import type { InventoryItem } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  itemId: z.string().min(1),
  equip: z.boolean(),
});

/**
 * Equip or unequip one item. The pilot row is locked first, so parallel
 * requests run one after another: each one unequips everything else of the
 * item's type and then equips the item, and only one item per type can end
 * up equipped. The database enforces the same rule
 * (InventoryItem_one_equipped_per_slot) for any writer that skips the lock.
 */
async function setEquipped(tx: Db, userId: string, itemId: string, equip: boolean): Promise<InventoryItem> {
  const locked = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "PilotState" WHERE "userId" = ${userId} FOR UPDATE`;
  const pilotId = locked[0]?.id;
  if (!pilotId) throw new EconomyError("Pilot not found.", 404);

  const item = await tx.inventoryItem.findFirst({ where: { id: itemId, pilotId } });
  if (!item) throw new EconomyError("Item not found.", 404);

  if (equip) {
    await tx.inventoryItem.updateMany({
      where: { pilotId, type: item.type, equipped: true, id: { not: item.id } },
      data: { equipped: false },
    });
  }

  // updateMany, not update: if the item was pawned mid-request this is a clean 404, not a P2025 500.
  const changed = await tx.inventoryItem.updateMany({ where: { id: item.id, pilotId }, data: { equipped: equip } });
  if (changed.count !== 1) throw new EconomyError("Item not found.", 404);
  return { ...item, equipped: equip };
}

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("equip", auth.userId);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const { itemId, equip } = parsed.data;

  let updated: InventoryItem;
  try {
    updated = await economyTx((tx) => setEquipped(tx, auth.userId, itemId, equip));
  } catch (error) {
    // InventoryItem_one_equipped_per_slot: another writer equipped an item of
    // this type between our unequip and equip. Nothing was changed.
    if (isUniqueViolation(error)) {
      return NextResponse.json(
        { error: "Another item was equipped in that slot at the same time. Try again." },
        { status: 409 }
      );
    }
    return economyErrorResponse(error);
  }

  const inventory = await prisma.inventoryItem.findMany({
    where: { pilotId: updated.pilotId },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ item: updated, inventory });
}
