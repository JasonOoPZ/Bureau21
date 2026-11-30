import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { InventoryClient } from "@/components/game/inventory-client";
import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PixelBanner } from "@/components/layout/pixel-banner";
import { actionButtonClass } from "@/components/ui/action-button";

export default async function InventoryPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);
  const items = await prisma.inventoryItem.findMany({
    where: { pilotId: pilot.id },
    orderBy: [{ equipped: "desc" }, { tier: "desc" }, { createdAt: "desc" }],
  });

  const serialized = items.map((i) => ({
    id: i.id,
    name: i.name,
    type: i.type,
    tier: i.tier,
    bonusType: i.bonusType,
    bonusAmt: i.bonusAmt,
    equipped: i.equipped,
  }));

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-4xl space-y-3">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="ui-panel flex items-center gap-1 px-2 text-[12px]">
            <Link
              href="/lobby"
              className="inline-flex min-h-[44px] items-center rounded-control px-2 text-ink-muted transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            >
              ← Lobby
            </Link>
            <span aria-hidden="true" className="text-ink-faint">/</span>
            <span aria-current="page" className="px-2 font-semibold text-accent">Inventory</span>
          </nav>

          {/* Header */}
          <PixelBanner scene="inventory" title="Gear Room" subtitle={`Equip one weapon, one shield, and one engine. Slots: ${items.length}/20.`}>
            <Link
              href="/station/armory"
              className={actionButtonClass({ variant: "primary", size: "sm" })}
            >
              Visit Armory →
            </Link>
          </PixelBanner>

          <InventoryClient initialItems={serialized} slotMax={20} pilotCallsign={pilot.callsign} pilotId={pilot.id} />
        </div>
      </main>
    </>
  );
}
