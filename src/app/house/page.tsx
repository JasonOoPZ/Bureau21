import { DAILY_CONTRACT_TITLE_PREFIX } from "@/lib/daily-contracts";
import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { HerbUseButton } from "@/components/game/herb-use-button";
import { StatAllocator } from "@/components/game/stat-allocator";
import { loadPilotForPlay } from "@/lib/pilot-sync";
import { calculateATK, calculateDEF, xpForLevel, GAME_CONSTANTS, getCombatBonuses, hpPerPoint, calculateMotivationRegen } from "@/lib/constants";
import { getStarterCharacter } from "@/lib/starter-characters";
import { hktDayStart } from "@/lib/hkt";
import { displayMaxLifeForce } from "@/lib/vitals";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { PixelBanner } from "@/components/layout/pixel-banner";
import { IdentityColumn } from "./_components/identity-column";
import {
  BattleStatsPanel,
  DailyBattleStatsPanel,
  EconomyPanel,
  PersonalStatsPanel,
  PilotStatusPanel,
} from "./_components/stat-sections";
import { ContractsPanel, RecentBattlesPanel } from "./_components/activity-sections";

export default async function HousePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await loadPilotForPlay(session.user.id, session.user.name, { inventory: true });
  const character = getStarterCharacter(pilot.characterSlug);

  const equipped = pilot.inventory.filter((i) => i.equipped);
  const weaponItem = equipped.find((i) => i.type === "weapon");
  const engineItem = equipped.find((i) => i.type === "engine");
  const armorItem = equipped.find((i) => i.type === "armor");

  const { weaponBonus, armorBonus } = getCombatBonuses(pilot.inventory);
  const atk = calculateATK(pilot.strength, pilot.atkSplit, weaponBonus);
  const def = calculateDEF(pilot.strength, pilot.atkSplit, armorBonus);
  const maxXp = xpForLevel(pilot.level);
  const maxLF = displayMaxLifeForce(pilot);
  const currentMotivation = calculateMotivationRegen(pilot.lastMotivationAt, pilot.motivation, GAME_CONSTANTS.MOTIVATION_CAP_FREE);
  const currentHpPerPoint = hpPerPoint(pilot.level);

  const missions = await prisma.mission.findMany({
    where: { pilotId: pilot.id, NOT: { title: { startsWith: DAILY_CONTRACT_TITLE_PREFIX } } },
  });

  // Parallel: recent logs, aggregate stats, and daily stats all at once
  // "Today" is the HKT game day, not the server's local midnight.
  const todayStart = hktDayStart(new Date());

  const [battleLogs, battleAgg, totalXpAgg, totalCreditsAgg, dailyLogs] = await Promise.all([
    prisma.battleLog.findMany({
      where: { pilotId: pilot.id },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.battleLog.groupBy({
      by: ["result"],
      where: { pilotId: pilot.id },
      _count: { result: true },
    }),
    prisma.battleLog.aggregate({
      where: { pilotId: pilot.id },
      _sum: { xpGained: true },
    }),
    prisma.battleLog.aggregate({
      where: { pilotId: pilot.id },
      _sum: { creditsGained: true },
    }),
    prisma.battleLog.findMany({
      where: { pilotId: pilot.id, createdAt: { gte: todayStart } },
      select: { result: true, xpGained: true, creditsGained: true },
    }),
  ]);

  // Extract aggregated battle stats
  const totalWins = battleAgg.find((g) => g.result === "win")?._count.result ?? 0;
  const totalLosses = battleAgg.find((g) => g.result === "loss")?._count.result ?? 0;
  const totalStalemates = battleAgg.find((g) => g.result === "stalemate")?._count.result ?? 0;
  const totalBattles = battleAgg.reduce((s, g) => s + g._count.result, 0);
  const totalXpEarned = totalXpAgg._sum.xpGained ?? 0;
  const totalCreditsEarned = totalCreditsAgg._sum.creditsGained ?? 0;

  // Today's battle stats
  const dailyWins = dailyLogs.filter((l) => l.result === "win").length;
  const dailyLosses = dailyLogs.filter((l) => l.result === "loss").length;
  const dailyXp = dailyLogs.reduce((s, l) => s + l.xpGained, 0);
  const dailyCredits = dailyLogs.reduce((s, l) => s + l.creditsGained, 0);

  const currentTime = new Date();
  const accountAgeDays = Math.floor(
    (currentTime.getTime() - new Date(pilot.createdAt).getTime()) / (1000 * 60 * 60 * 24)
  );

  return (
    <>
      <TopBar session={session} pilot={pilot} />
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-5xl space-y-3">
          <PixelBanner scene="house" title="Character Sheet" subtitle={pilot.callsign} />

          {/* Main grid */}
          <div className="grid gap-3 md:grid-cols-[260px_minmax(0,1fr)]">
            <IdentityColumn
              pilot={pilot}
              character={character}
              role={session.user.role}
              accountAgeDays={accountAgeDays}
              weaponItem={weaponItem}
              armorItem={armorItem}
              engineItem={engineItem}
            />

            <div className="space-y-3">
              <PersonalStatsPanel
                pilot={pilot}
                maxXp={maxXp}
                maxLF={maxLF}
                currentMotivation={currentMotivation}
                accountAgeDays={accountAgeDays}
              />
              <PilotStatusPanel pilot={pilot} maxXp={maxXp} maxLF={maxLF} currentMotivation={currentMotivation} />

              {pilot.unspentPoints > 0 && (
                <StatAllocator
                  unspentPoints={pilot.unspentPoints}
                  level={pilot.level}
                  hpPerPoint={currentHpPerPoint}
                />
              )}

              <HerbUseButton initialHerbs={pilot.herbs ?? 0} initialLf={pilot.lifeForce} maxLf={maxLF} />

              <BattleStatsPanel
                pilot={pilot}
                atk={atk}
                def={def}
                totals={{ wins: totalWins, losses: totalLosses, stalemates: totalStalemates, battles: totalBattles }}
              />
              <DailyBattleStatsPanel
                daily={{ wins: dailyWins, losses: dailyLosses, total: dailyLogs.length, xp: dailyXp, credits: dailyCredits }}
              />
              <EconomyPanel pilot={pilot} totalXpEarned={totalXpEarned} totalCreditsEarned={totalCreditsEarned} />
              <ContractsPanel missions={missions} />
              <RecentBattlesPanel battleLogs={battleLogs} />
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
