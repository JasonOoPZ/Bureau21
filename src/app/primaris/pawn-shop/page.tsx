import { authOptions } from "@/auth";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { TopBar } from "@/components/layout/top-bar";
import { PawnShopClient } from "@/components/game/pawn-shop-client";
import { getOrCreatePilotState } from "@/lib/game-state";
import { pawnValue } from "@/lib/pawn";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { PixelBanner } from "@/components/layout/pixel-banner";

export default async function PawnShopPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await getOrCreatePilotState(session.user.id, session.user.name);

  const unequippedItems = await prisma.inventoryItem.findMany({
    where: { pilotId: pilot.id, equipped: false },
    orderBy: { tier: "desc" },
  });

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-3xl space-y-3">
          <Breadcrumb items={[{ label: "Primaris", href: "/primaris" }, { label: "Pawn Shop" }]} />
          <PixelBanner scene="pawn-shop" title="Pawn Shop" subtitle="Sell unwanted gear for quick credits." />
          <PawnShopClient
            credits={pilot.credits}
            items={unequippedItems.map((i) => ({
              id: i.id,
              name: i.name,
              type: i.type,
              tier: i.tier,
              bonusType: i.bonusType,
              bonusAmt: i.bonusAmt,
              pawnValue: pawnValue(i),
            }))}
          />
        </div>
      </main>
    </>
  );
}
