import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { StarterCharacterPortrait } from "@/components/game/starter-character-portrait";
import { EngageButton } from "@/components/game/engage-button";
import { calculateATK, calculateDEF, xpForLevel, GAME_CONSTANTS, getConfidenceCap, getCombatBonuses } from "@/lib/constants";
import { getStarterCharacter } from "@/lib/starter-characters";
import { getOrCreatePilotState } from "@/lib/game-state";
import { simulateWinChance } from "@/lib/battle-engine";
import { prisma } from "@/lib/prisma";
import { displayMaxLifeForce } from "@/lib/vitals";
import { getServerSession } from "next-auth";
import { redirect, notFound } from "next/navigation";
import { PixelBanner } from "@/components/layout/pixel-banner";

export default async function PilotProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const { id } = await params;

  const pilot = await prisma.pilotState.findFirst({
    where: { userId: id },
    include: { inventory: true, user: { select: { role: true, createdAt: true } } },
  });

  if (!pilot) notFound();

  const character = getStarterCharacter(pilot.characterSlug);

  const equipped = pilot.inventory.filter((i) => i.equipped);
  const weaponItem = equipped.find((i) => i.type === "weapon");
  const shieldItem = equipped.find((i) => i.type === "shield");
  const engineItem = equipped.find((i) => i.type === "engine");
  const armorItem = equipped.find((i) => i.type === "armor");

  const { weaponBonus, armorBonus } = getCombatBonuses(pilot.inventory);
  const atk = calculateATK(pilot.strength, pilot.atkSplit, weaponBonus);
  const def = calculateDEF(pilot.strength, pilot.atkSplit, armorBonus);
  const maxXp = xpForLevel(pilot.level);
  const maxLF = displayMaxLifeForce(pilot);

  const battleLogs = await prisma.battleLog.findMany({
    where: { pilotId: pilot.id },
    select: { result: true, xpGained: true },
  });
  const totalWins = battleLogs.filter((l) => l.result === "win").length;
  const totalLosses = battleLogs.filter((l) => l.result === "loss").length;
  const totalStalemates = battleLogs.filter((l) => l.result === "stalemate").length;

  const now = Date.now();
  const accountAgeDays = Math.floor(
    (now - new Date(pilot.user.createdAt).getTime()) / (1000 * 60 * 60 * 24)
  );

  const isOnline =
    (now - new Date(pilot.lastActionAt).getTime()) / 1000 < 300;

  // ── Snoop Analysis: simulate win chance ──
  const isOwnProfile = pilot.userId === session.user.id;
  let snoopAnalysis: { winPct: number; avgRounds: number; avgLfRemaining: number } | null = null;

  if (!isOwnProfile) {
    const viewer = await getOrCreatePilotState(session.user.id, session.user.name);
    const viewerInventory = await prisma.inventoryItem.findMany({
      where: { pilotId: viewer.id },
      select: { type: true, bonusType: true, bonusAmt: true, equipped: true },
    });

    snoopAnalysis = simulateWinChance(
      {
        callsign: viewer.callsign,
        level: viewer.level,
        lifeForce: viewer.lifeForce,
        strength: viewer.strength,
        speed: viewer.speed,
        confidence: viewer.confidence,
        panic: viewer.panic,
        atkSplit: viewer.atkSplit,
        characterSlug: viewer.characterSlug,
        inventory: viewerInventory,
      },
      {
        callsign: pilot.callsign,
        level: pilot.level,
        lifeForce: pilot.lifeForce,
        strength: pilot.strength,
        speed: pilot.speed,
        confidence: pilot.confidence,
        panic: pilot.panic,
        atkSplit: pilot.atkSplit,
        characterSlug: pilot.characterSlug,
        inventory: pilot.inventory.map((i) => ({ type: i.type, bonusType: i.bonusType, bonusAmt: i.bonusAmt, equipped: i.equipped })),
      }
    );
  }

  const TIER_COLORS: Record<number, string> = {
    1: "text-ink-muted",
    2: "text-accent",
    3: "text-warning",
  };
  const TYPE_ICONS: Record<string, string> = {
    weapon: "⚔",
    shield: "🛡",
    engine: "⚡",
  };

  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen t-main-bg px-3 py-4">
        <div className="mx-auto max-w-3xl space-y-3">
          {/* Breadcrumb */}
          <PixelBanner scene="house" title="Pilot Profile" subtitle={pilot.callsign} />

          {/* Profile card */}
          <div className="grid gap-3 md:grid-cols-[220px_minmax(0,1fr)]">
            {/* LEFT — Portrait */}
            <section className="ui-panel p-4">
              <div className="flex justify-center">
                <StarterCharacterPortrait slug={pilot.characterSlug} size="lg" />
              </div>
              <div className="mt-3 text-center">
                <div className="flex items-center justify-center gap-2">
                  <p className="text-lg font-semibold text-accent">{pilot.callsign}</p>
                  {isOnline && (
                    <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_4px_rgba(52,211,153,0.6)]" />
                  )}
                </div>
                <p className="text-[10px] uppercase tracking-[0.18em] text-ink-faint">
                  {character.title}
                </p>
                <p className="mt-2 text-[11px] leading-relaxed text-ink-muted">
                  {character.summary}
                </p>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-1 border-t border-edge pt-3 text-[11px]">
                <span className="text-ink-faint">Level</span>
                <span className="text-right text-ink-muted">{pilot.level}</span>
                <span className="text-ink-faint">Role</span>
                <span className="text-right capitalize text-ink-muted">{pilot.user.role}</span>
                <span className="text-ink-faint">Sector</span>
                <span className="text-right text-ink-muted">{pilot.currentSector}</span>
                <span className="text-ink-faint">Account Age</span>
                <span className="text-right text-ink-muted">{accountAgeDays}d</span>
                <span className="text-ink-faint">Kills</span>
                <span className="text-right text-ink-muted">{pilot.kills}</span>
                <span className="text-ink-faint">Bounty</span>
                <span className="text-right text-warning">{pilot.bounty} Cr</span>
              </div>
            </section>

            {/* RIGHT — Stats */}
            <div className="space-y-3">
              {/* Combat overview */}
              <section className="ui-panel p-4">
                <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.15em] text-ink-muted underline decoration-slate-700 underline-offset-4">
                  Combat Profile
                </p>
                <div className="grid grid-cols-[1fr_auto_1fr_auto] gap-x-6 gap-y-1 text-[11px]">
                  <span className="font-semibold text-ink-muted">ATK:</span>
                  <span className="text-accent">{atk}</span>
                  <span className="font-semibold text-ink-muted">DEF:</span>
                  <span className="text-accent">{def}</span>

                  <span className="font-semibold text-ink-muted">Strength:</span>
                  <span className="text-ink">{pilot.strength.toFixed(2)}</span>
                  <span className="font-semibold text-ink-muted">Speed:</span>
                  <span className="text-ink">{pilot.speed.toFixed(2)}</span>

                  <span className="font-semibold text-ink-muted">Confidence:</span>
                  <span className="text-ink">{pilot.confidence}/{getConfidenceCap(pilot.characterSlug)}</span>
                  <span className="font-semibold text-ink-muted">Gym Streak:</span>
                  <span className="text-ink">{pilot.gymStreak}d</span>
                </div>
              </section>

              {/* Battle record */}
              <section className="ui-panel p-4">
                <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.15em] text-ink-muted underline decoration-slate-700 underline-offset-4">
                  Battle Record
                </p>
                <div className="grid grid-cols-[1fr_auto_1fr_auto] gap-x-6 gap-y-1 text-[11px]">
                  <span className="font-semibold text-ink-muted">Wins:</span>
                  <span className="text-success">{totalWins}</span>
                  <span className="font-semibold text-ink-muted">Losses:</span>
                  <span className="text-danger">{totalLosses}</span>

                  <span className="font-semibold text-ink-muted">Stalemates:</span>
                  <span className="text-ink">{totalStalemates}</span>
                  <span className="font-semibold text-ink-muted">Total:</span>
                  <span className="text-ink">{battleLogs.length}</span>

                  <span className="font-semibold text-ink-muted">Win Rate:</span>
                  <span className="text-ink">
                    {battleLogs.length > 0 ? Math.round((totalWins / battleLogs.length) * 100) : 0}%
                  </span>
                  <span className="font-semibold text-ink-muted">K/D:</span>
                  <span className="text-ink">
                    {totalLosses > 0 ? (totalWins / totalLosses).toFixed(2) : totalWins.toFixed(2)}
                  </span>
                </div>
              </section>

              {/* Equipped gear */}
              <section className="ui-tile p-3">
                <p className="mb-2 text-[10px] uppercase tracking-[0.15em] text-ink-faint">
                  Equipped Loadout
                </p>
                {[
                  { label: "Weapon", item: weaponItem },
                  { label: "Shield", item: shieldItem },
                  { label: "Engine", item: engineItem },
                ].map(({ label, item }) => (
                  <div
                    key={label}
                    className="mb-1 flex items-center justify-between rounded-chip border border-edge bg-surface-sunken/40 px-2 py-1.5"
                  >
                    <span className="text-[10px] uppercase tracking-wide text-ink-muted">
                      {label}
                    </span>
                    {item ? (
                      <span className={`text-[11px] font-medium ${TIER_COLORS[item.tier]}`}>
                        {TYPE_ICONS[item.type]} {item.name}
                      </span>
                    ) : (
                      <span className="text-[11px] text-ink-muted">— empty —</span>
                    )}
                  </div>
                ))}
              </section>

              {/* Status */}
              <section className="ui-panel p-4">
                <p className="mb-3 text-[10px] uppercase tracking-[0.15em] text-ink-faint">
                  Status
                </p>
                <div className="grid grid-cols-[1fr_auto_1fr_auto] gap-x-6 gap-y-1 text-[11px]">
                  <span className="font-semibold text-ink-muted">Life Force:</span>
                  <span className="text-success">{pilot.lifeForce}/{maxLF}</span>
                  <span className="font-semibold text-ink-muted">XP:</span>
                  <span className="text-accent">{pilot.xp}/{maxXp}</span>

                  <span className="font-semibold text-ink-muted">Gender:</span>
                  <span className="capitalize text-ink">{pilot.gender}</span>
                  <span className="font-semibold text-ink-muted">Status:</span>
                  <span className={isOnline ? "text-success" : "text-ink-muted"}>
                    {isOnline ? "Online" : "Offline"}
                  </span>
                </div>
              </section>

              {/* ── Snoop Analysis ── */}
              {snoopAnalysis && (
                <EngageButton
                  targetCallsign={pilot.callsign}
                  winPct={snoopAnalysis.winPct}
                  avgRounds={snoopAnalysis.avgRounds}
                  avgLfRemaining={snoopAnalysis.avgLfRemaining}
                />
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
