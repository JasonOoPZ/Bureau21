import { DAILY_CONTRACT_TITLE_PREFIX } from "@/lib/daily-contracts";
import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { StarterCharacterPortrait } from "@/components/game/starter-character-portrait";
import { HerbUseButton } from "@/components/game/herb-use-button";
import { StatAllocator } from "@/components/game/stat-allocator";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import { StatTile } from "@/components/ui/stat-tile";
import { actionButtonClass } from "@/components/ui/action-button";
import { cx } from "@/components/ui/cx";
import { loadPilotForPlay } from "@/lib/pilot-sync";
import { calculateATK, calculateDEF, xpForLevel, GAME_CONSTANTS, getConfidenceCap, getCombatBonuses, hpPerPoint, calculateMotivationRegen } from "@/lib/constants";
import { getStarterCharacter } from "@/lib/starter-characters";
import { hktDayStart } from "@/lib/hkt";
import { displayMaxLifeForce } from "@/lib/vitals";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { PixelBanner } from "@/components/layout/pixel-banner";

const TIER_COLORS: Record<number, string> = {
  1: "text-ink",
  2: "text-accent",
  3: "text-warning",
};

const TYPE_ICONS: Record<string, string> = {
  weapon: "⚔",
  shield: "🛡",
  engine: "⚡",
};

/** Sovereigns keep their violet identity; the light theme gets a darker shade so it stays readable on white. */
const SOVEREIGN_TEXT = "text-purple-300 [[data-theme=light]_&]:text-purple-700";

type Tone = "default" | "accent" | "success" | "warning" | "danger" | "sovereign";

const TONE_TEXT: Record<Tone, string> = {
  default: "text-ink",
  accent: "text-accent",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  sovereign: SOVEREIGN_TEXT,
};

const BAR_FILL: Record<string, string> = {
  emerald: "bg-success",
  amber: "bg-warning",
  red: "bg-danger",
  cyan: "bg-accent",
};

const SMALL_LINK = actionButtonClass({ variant: "secondary", size: "sm" });

function StatBar({
  label,
  value,
  max,
  color = "cyan",
}: {
  label: string;
  value: number;
  max: number;
  color?: string;
}) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  const barColor = BAR_FILL[color] ?? BAR_FILL.cyan;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[12px]">
        <span className="text-ink-muted">{label}</span>
        <span className="font-mono tabular-nums text-ink">
          {value} / {max}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-sunken ring-1 ring-inset ring-edge">
        <div
          className={`h-2 rounded-full ${barColor} motion-safe:transition-all`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

interface StatEntry {
  label: string;
  value: ReactNode;
  tone?: Tone;
  className?: string;
}

/** Two-column label/value readout used by the stat panels. */
function StatGrid({ entries, columns = 4 }: { entries: StatEntry[]; columns?: 2 | 4 }) {
  return (
    <div
      className={cx(
        "grid gap-x-6 gap-y-1.5 text-[12px]",
        columns === 4 ? "grid-cols-[1fr_auto] sm:grid-cols-[1fr_auto_1fr_auto]" : "grid-cols-2",
      )}
    >
      {entries.map(({ label, value, tone = "default", className }) => (
        <div key={label} className="contents">
          <span className="font-semibold text-ink-muted">{label}</span>
          <span className={cx("font-mono tabular-nums", TONE_TEXT[tone], className)}>{value}</span>
        </div>
      ))}
    </div>
  );
}

export default async function HousePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const pilot = await loadPilotForPlay(session.user.id, session.user.name, { inventory: true });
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
      <main className="min-h-screen bg-black px-3 py-4">
        <div className="mx-auto max-w-5xl space-y-3">
          {/* Breadcrumb */}
          <PixelBanner scene="house" title="Character Sheet" subtitle={pilot.callsign} />

          {/* Main grid */}
          <div className="grid gap-3 md:grid-cols-[260px_minmax(0,1fr)]">
            {/* LEFT — Portrait + identity */}
            <div className="space-y-3">
              <Panel variant="raised" glow padding="md">
                <div className="flex justify-center">
                  <StarterCharacterPortrait slug={pilot.characterSlug} size="lg" />
                </div>
                <div className="mt-3 text-center">
                  <p className="font-display text-lg font-semibold tracking-[0.04em] text-accent">{pilot.callsign}</p>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-ink-faint">
                    {character.title}
                  </p>
                  <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">
                    {character.summary}
                  </p>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-1 border-t border-edge pt-3 text-[12px]">
                  <span className="text-ink-faint">Role</span>
                  <span className="text-right capitalize text-ink">{session.user.role}</span>
                  <span className="text-ink-faint">Sector</span>
                  <span className="text-right text-ink">{pilot.currentSector}</span>
                  <span className="text-ink-faint">Account Age</span>
                  <span className="text-right text-ink">{accountAgeDays}d</span>
                  <span className="text-ink-faint">Kills</span>
                  <span className="text-right text-ink">{pilot.kills}</span>
                  <span className="text-ink-faint">Bounty</span>
                  <span className="text-right text-warning">{pilot.bounty} Cr</span>
                </div>
              </Panel>

              {/* Equipment */}
              <Panel padding="sm">
                <SectionHeader level={3} title="Equipped Loadout" className="mb-2" />
                <ul className="space-y-1.5">
                  {[
                    { label: "Weapon", item: weaponItem },
                    { label: "Armor", item: armorItem },
                    { label: "Engine", item: engineItem },
                  ].map(({ label, item }) => (
                    <li
                      key={label}
                      className="flex items-center justify-between gap-2 rounded-control border border-edge bg-surface-sunken/60 px-2.5 py-2"
                    >
                      <span className="text-[11px] uppercase tracking-wide text-ink-muted">
                        {label}
                      </span>
                      {item ? (
                        <span className={`truncate text-[12px] font-medium ${TIER_COLORS[item.tier] ?? "text-ink"}`}>
                          {TYPE_ICONS[item.type]} {item.name}
                        </span>
                      ) : (
                        <span className="text-[12px] text-ink-faint">— empty —</span>
                      )}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/inventory"
                  className={actionButtonClass({ variant: "secondary", size: "sm", block: true, className: "mt-3" })}
                >
                  Manage Inventory →
                </Link>
              </Panel>
            </div>

            {/* RIGHT */}
            <div className="space-y-3">
              {/* Personal Stats */}
              <Panel>
                <SectionHeader title="Personal Stats" className="mb-3" />
                <StatGrid
                  entries={[
                    { label: "Level:", value: pilot.level },
                    { label: "Experience:", value: `${pilot.xp}/${maxXp}` },
                    { label: "Life Force:", value: `${pilot.lifeForce}/${maxLF}` },
                    { label: "Motivation:", value: `${currentMotivation}/${GAME_CONSTANTS.MOTIVATION_CAP_FREE}` },
                    { label: "Credits:", value: pilot.credits.toLocaleString("en-US"), tone: "warning" },
                    { label: "Sovereigns:", value: pilot.tokens.toLocaleString("en-US"), tone: "sovereign" },
                    { label: "Account Age:", value: `${accountAgeDays} days` },
                    { label: "Sector:", value: pilot.currentSector },
                    { label: "Kills:", value: pilot.kills },
                    { label: "Bounty:", value: `${pilot.bounty} Cr`, tone: "warning" },
                    { label: "Fuel:", value: `${pilot.fuel}/10` },
                    { label: "Hull:", value: `${pilot.hull}/100` },
                    { label: "Herbs:", value: pilot.herbs ?? 0, tone: "success" },
                    { label: "Ore:", value: pilot.ore },
                    { label: "Gym Streak:", value: `${pilot.gymStreak}d` },
                    { label: "Gender:", value: pilot.gender, className: "capitalize" },
                  ]}
                />
              </Panel>

              {/* Progress bars */}
              <Panel>
                <SectionHeader level={3} title="Pilot Status" className="mb-3" />
                <div className="space-y-3">
                  <StatBar
                    label={`Level ${pilot.level} — XP`}
                    value={pilot.xp}
                    max={maxXp}
                    color="cyan"
                  />
                  <StatBar
                    label="Life Force"
                    value={pilot.lifeForce}
                    max={maxLF}
                    color="emerald"
                  />
                  <StatBar
                    label="Motivation"
                    value={currentMotivation}
                    max={GAME_CONSTANTS.MOTIVATION_CAP_FREE}
                    color="amber"
                  />
                </div>
              </Panel>

              {/* Stat Allocation */}
              {pilot.unspentPoints > 0 && (
                <StatAllocator
                  unspentPoints={pilot.unspentPoints}
                  level={pilot.level}
                  hpPerPoint={currentHpPerPoint}
                />
              )}

              {/* Consumables */}
              <HerbUseButton
                initialHerbs={pilot.herbs ?? 0}
                initialLf={pilot.lifeForce}
                maxLf={maxLF}
              />

              {/* Battle Stats */}
              <Panel>
                <SectionHeader
                  title="Battle Stats"
                  className="mb-3 items-center"
                  action={
                    <Link href="/battle" className={SMALL_LINK}>
                      → Battle Arena
                    </Link>
                  }
                />
                <StatGrid
                  entries={[
                    { label: "ATK/DEF Split:", value: `${pilot.atkSplit}%` },
                    { label: "Battle Timer:", value: `${GAME_CONSTANTS.BATTLE_GAUGE_DEFAULT_MINUTES} min` },
                    { label: "ATK:", value: atk, tone: "accent" },
                    { label: "DEF:", value: def, tone: "accent" },
                    { label: "Strength:", value: pilot.strength.toFixed(2) },
                    { label: "Speed:", value: pilot.speed.toFixed(2) },
                    { label: "Endurance:", value: pilot.endurance.toFixed(4) },
                    { label: "Panic:", value: pilot.panic.toFixed(4) },
                    { label: "Confidence:", value: `${pilot.confidence}/${getConfidenceCap(pilot.characterSlug)}` },
                    { label: "Battles:", value: `${totalWins}/${totalLosses}/${totalStalemates}/${totalBattles}` },
                  ]}
                />
                <div className="mt-3 border-t border-edge pt-3">
                  <Link href="/gym" className={SMALL_LINK}>
                    → Train at Gym
                  </Link>
                </div>
              </Panel>

              {/* Daily Battle Stats */}
              <Panel>
                <SectionHeader title="Daily Battle Stats" className="mb-3" />
                <StatGrid
                  entries={[
                    { label: "Wins:", value: dailyWins, tone: "success" },
                    { label: "Losses:", value: dailyLosses, tone: "danger" },
                    { label: "Total Today:", value: dailyLogs.length },
                    { label: "Success Rate:", value: `${dailyLogs.length > 0 ? Math.round((dailyWins / dailyLogs.length) * 100) : 0}%` },
                    { label: "EXP Earned:", value: dailyXp, tone: "accent" },
                    { label: "Credits Earned:", value: dailyCredits, tone: "warning" },
                  ]}
                />
              </Panel>

              {/* Economy */}
              <Panel>
                <SectionHeader
                  level={3}
                  title="Economy"
                  className="mb-3 items-center"
                  action={
                    <Link href="/bank" className={SMALL_LINK}>
                      → Bank
                    </Link>
                  }
                />
                <div className="grid grid-cols-2 gap-2">
                  <StatTile
                    label="Credits"
                    value={pilot.credits.toLocaleString("en-US")}
                    tone="warning"
                    className="border-warning/40 bg-warning/10 py-3 text-center"
                    valueClassName="mt-1 text-2xl font-bold"
                  />
                  <StatTile
                    label="Sovereigns"
                    value={pilot.tokens.toLocaleString("en-US")}
                    className="border-purple-500/40 bg-purple-500/10 py-3 text-center"
                    valueClassName={`mt-1 text-2xl font-bold ${SOVEREIGN_TEXT}`}
                  />
                </div>
                <div className="mt-3">
                  <StatGrid
                    columns={2}
                    entries={[
                      { label: "Total XP Earned:", value: totalXpEarned.toLocaleString("en-US"), tone: "accent" },
                      { label: "Total Credits Earned:", value: totalCreditsEarned.toLocaleString("en-US"), tone: "warning" },
                    ]}
                  />
                </div>
              </Panel>

              {/* Missions */}
              <Panel>
                <SectionHeader level={3} title="Active Contracts" className="mb-2" />
                {missions.length === 0 ? (
                  <p className="text-[12px] text-ink-muted">No active contracts.</p>
                ) : (
                  missions.map((m) => (
                    <div key={m.id} className="mb-3 last:mb-0">
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <span className={m.completed ? "text-success" : "text-ink"}>
                          {m.completed ? "✓ " : ""}
                          {m.title}
                        </span>
                        <span className="font-mono tabular-nums text-ink-faint">
                          {m.currentCount}/{m.targetCount}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface-sunken ring-1 ring-inset ring-edge">
                        <div
                          className={`h-1.5 rounded-full ${
                            m.completed ? "bg-success" : "bg-accent"
                          } motion-safe:transition-all`}
                          style={{
                            width: `${Math.min(
                              100,
                              (m.currentCount / m.targetCount) * 100
                            )}%`,
                          }}
                        />
                      </div>
                      {!m.completed && (
                        <p className="mt-1 text-[11px] text-ink-muted">
                          {m.description} · +{m.rewardXp} XP, +{m.rewardCredits} Cr
                        </p>
                      )}
                    </div>
                  ))
                )}
              </Panel>

              {/* Battle history */}
              {battleLogs.length > 0 && (
                <Panel>
                  <SectionHeader
                    level={3}
                    title="Recent Battles"
                    className="mb-2 items-center"
                    action={
                      <Link href="/battle" className={SMALL_LINK}>
                        → Fight
                      </Link>
                    }
                  />
                  <ul className="space-y-1.5">
                    {battleLogs.map((log) => (
                      <li
                        key={log.id}
                        className="flex items-center justify-between gap-2 rounded-control border border-edge bg-surface-sunken/60 px-2.5 py-2"
                      >
                        <div className="min-w-0">
                          <span
                            className={`mr-2 rounded-chip px-1.5 py-0.5 text-[11px] font-bold uppercase ${
                              log.result === "win"
                                ? "bg-success/10 text-success"
                                : "bg-danger/10 text-danger"
                            }`}
                          >
                            {log.result}
                          </span>
                          <span className="text-[12px] text-ink">
                            vs {log.opponentName}
                          </span>
                        </div>
                        <div className="shrink-0 text-right font-mono text-[11px] text-ink-faint">
                          +{log.xpGained} XP · {log.roundsCount}r
                        </div>
                      </li>
                    ))}
                  </ul>
                </Panel>
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
