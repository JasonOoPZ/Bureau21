import { prisma } from "@/lib/prisma";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ itemId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("inventory-discard", auth.userId);
  if (limited) return limited;

  const { itemId } = await params;
  const pilot = await prisma.pilotState.findUnique({ where: { userId: auth.userId } });
  if (!pilot) return NextResponse.json({ error: "Pilot not found." }, { status: 404 });

  const item = await prisma.inventoryItem.findFirst({
    where: { id: itemId, pilotId: pilot.id },
  });

  if (!item) {
    return NextResponse.json({ error: "Item not found." }, { status: 404 });
  }

  if (item.equipped) {
    return NextResponse.json({ error: "Unequip the item before discarding." }, { status: 400 });
  }

  await prisma.inventoryItem.delete({ where: { id: itemId } });

  return NextResponse.json({ success: true });
}
