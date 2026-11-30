import { authOptions } from "@/auth";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { TopBar } from "@/components/layout/top-bar";
import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { STATION_DISTRICT, districtLockedMessage } from "@/lib/station-locks";
import { PixelBanner } from "@/components/layout/pixel-banner";

const TIER_LABELS: Record<number, string> = { 1: "Common", 2: "Rare", 3: "Legendary" };
const TIER_COLORS: Record<number, string> = {
  1: "text-ink-muted",
  2: "text-accent",
  3: "text-warning",
};
const TYPE_ICONS: Record<string, string> = { weapon: "⚔", shield: "🛡", engine: "⚡" };

// Sell price is 60% of buy price (buy prices: T1=120, T2=300, T3=750)
const SELL_PRICES: Record<number, number> = { 1: 70, 2: 180, 3: 450 };

export default async function BazaarPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await getOrCreatePilotState(session.user.id, session.user.name, { inventory: true });
  // Server-side twin of the Station page lock: a locked district is not reachable by URL.
  if (districtLockedMessage(STATION_DISTRICT.bazaar, pilot.createdAt, new Date())) redirect("/station");

  // Top items for sale from all pilots (marketplace preview)
  const recentItems = await prisma.inventoryItem.findMany({
    orderBy: { createdAt: "desc" },
    take: 12,
    include: { pilot: { select: { callsign: true } } },
  });

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-5xl space-y-3">
          <Breadcrumb items={[{ label: "Lobby", href: "/lobby" }, { label: "Station", href: "/station" }, { label: "Bazaar" }]} />

          <PixelBanner scene="bazaar" title="Bazaar" subtitle="The network marketplace. Browse loot carried by active pilots. Full P2P trading arrives in a future update." />

          {/* Sell your items */}
          <div className="ui-panel p-4">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[10px] uppercase tracking-[0.15em] text-ink-faint">Your Inventory</p>
              <Link href="/inventory" className="text-[10px] text-cyan-600 hover:text-accent">
                Manage →
              </Link>
            </div>
            {pilot.inventory.length === 0 ? (
              <p className="text-[11px] text-ink-muted">No items in inventory. Head to the Armory or earn drops from field ops.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {pilot.inventory.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-chip border border-edge bg-surface-sunken/40 px-2 py-2"
                  >
                    <div>
                      <p className={`text-[11px] font-medium ${TIER_COLORS[item.tier]}`}>
                        {TYPE_ICONS[item.type]} {item.name}
                      </p>
                      <p className="text-[10px] text-ink-muted">
                        {TIER_LABELS[item.tier]} · {item.equipped ? "Equipped" : "Unequipped"}
                      </p>
                    </div>
                    <span className="text-[11px] text-warning">{SELL_PRICES[item.tier]} Cr</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Network marketplace */}
          <div className="ui-panel p-4">
            <p className="mb-3 text-[10px] uppercase tracking-[0.15em] text-ink-faint">
              Network Drop Feed (Latest 12)
            </p>
            {recentItems.length === 0 ? (
              <p className="text-[11px] text-ink-muted">No items in circulation yet.</p>
            ) : (
              <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {recentItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-chip border border-edge/60 bg-surface-sunken/30 px-3 py-2"
                  >
                    <p className={`text-[11px] font-medium ${TIER_COLORS[item.tier]}`}>
                      {TYPE_ICONS[item.type]} {item.name}
                    </p>
                    <p className="text-[10px] text-ink-faint">
                      {TIER_LABELS[item.tier]} · held by {item.pilot.callsign}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
