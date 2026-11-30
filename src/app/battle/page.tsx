import { authOptions } from "@/auth";
import { ActiveCorps } from "@/components/game/active-corps";
import { BattleHub } from "@/components/game/battle-hub";
import { StatAllocator } from "@/components/game/stat-allocator";
import { TopBar } from "@/components/layout/top-bar";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { loadPilotForPlay } from "@/lib/pilot-sync";
import { hpPerPoint } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { PixelBanner } from "@/components/layout/pixel-banner";

export default async function BattlePage({
  searchParams,
}: {
  searchParams: Promise<{ target?: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const params = await searchParams;
  const pilot = await loadPilotForPlay(session.user.id, session.user.name);

  const recentLogs = await prisma.battleLog.findMany({
    where: { pilotId: pilot.id },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: {
      id: true,
      opponentName: true,
      result: true,
      xpGained: true,
      creditsGained: true,
      roundsCount: true,
      createdAt: true,
    },
  });

  const activeHeroes = await prisma.playerHero.findMany({
    where: { pilotId: pilot.id, active: true },
    orderBy: [{ level: "desc" }, { createdAt: "asc" }],
    select: { id: true, heroSlug: true, level: true },
  });

  // Watchlist count — model available after prisma generate
  let watchlistCount = 0;
  try {
    const wlResult = await (prisma as any).watchlist?.count({ where: { pilotId: pilot.id } });
    if (typeof wlResult === "number") watchlistCount = wlResult;
  } catch { /* watchlist table may not exist yet */ }

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-3xl space-y-3">
          <Breadcrumb tone="danger" items={[{ label: "Lobby", href: "/lobby" }, { label: "Battle Arena" }]} />

          {/* ── Combat Arena Banner ── */}
          <PixelBanner scene="battle" title="Battle Arena" subtitle="Tactical Engagement & Target Acquisition Hub" />

          <ActiveCorps heroes={activeHeroes} />

          {/* Stat Allocation */}
          {pilot.unspentPoints > 0 && (
            <StatAllocator
              unspentPoints={pilot.unspentPoints}
              level={pilot.level}
              hpPerPoint={hpPerPoint(pilot.level)}
            />
          )}

          <BattleHub
            initialLogs={recentLogs.map((l) => ({ id: l.id, opponentName: l.opponentName, result: l.result, xpGained: l.xpGained, creditsGained: l.creditsGained, roundsCount: l.roundsCount, createdAt: l.createdAt.toISOString() }))}
            pilotLevel={pilot.level}
            watchlistCount={watchlistCount}
            initialTarget={params.target ?? ""}
          />
        </div>
      </main>
    </>
  );
}
