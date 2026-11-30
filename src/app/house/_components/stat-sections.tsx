import Link from "next/link";
import { Panel } from "@/components/ui/panel";
import { SectionHeader } from "@/components/ui/section-header";
import { StatTile } from "@/components/ui/stat-tile";
import { GAME_CONSTANTS, getConfidenceCap } from "@/lib/constants";
import { SMALL_LINK, SOVEREIGN_TEXT, StatBar, StatGrid, type HousePilot } from "./house-ui";

export function PersonalStatsPanel({
  pilot,
  maxXp,
  maxLF,
  currentMotivation,
  accountAgeDays,
}: {
  pilot: HousePilot;
  maxXp: number;
  maxLF: number;
  currentMotivation: number;
  accountAgeDays: number;
}) {
  return (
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
  );
}

export function PilotStatusPanel({
  pilot,
  maxXp,
  maxLF,
  currentMotivation,
}: {
  pilot: HousePilot;
  maxXp: number;
  maxLF: number;
  currentMotivation: number;
}) {
  return (
    <Panel>
      <SectionHeader level={3} title="Pilot Status" className="mb-3" />
      <div className="space-y-3">
        <StatBar label={`Level ${pilot.level} — XP`} value={pilot.xp} max={maxXp} color="cyan" />
        <StatBar label="Life Force" value={pilot.lifeForce} max={maxLF} color="emerald" />
        <StatBar
          label="Motivation"
          value={currentMotivation}
          max={GAME_CONSTANTS.MOTIVATION_CAP_FREE}
          color="amber"
        />
      </div>
    </Panel>
  );
}

export interface BattleTotals {
  wins: number;
  losses: number;
  stalemates: number;
  battles: number;
}

export function BattleStatsPanel({
  pilot,
  atk,
  def,
  totals,
}: {
  pilot: HousePilot;
  atk: number;
  def: number;
  totals: BattleTotals;
}) {
  return (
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
          { label: "Battles:", value: `${totals.wins}/${totals.losses}/${totals.stalemates}/${totals.battles}` },
        ]}
      />
      <div className="mt-3 border-t border-edge pt-3">
        <Link href="/gym" className={SMALL_LINK}>
          → Train at Gym
        </Link>
      </div>
    </Panel>
  );
}

export interface DailyBattleStats {
  wins: number;
  losses: number;
  total: number;
  xp: number;
  credits: number;
}

export function DailyBattleStatsPanel({ daily }: { daily: DailyBattleStats }) {
  return (
    <Panel>
      <SectionHeader title="Daily Battle Stats" className="mb-3" />
      <StatGrid
        entries={[
          { label: "Wins:", value: daily.wins, tone: "success" },
          { label: "Losses:", value: daily.losses, tone: "danger" },
          { label: "Total Today:", value: daily.total },
          { label: "Success Rate:", value: `${daily.total > 0 ? Math.round((daily.wins / daily.total) * 100) : 0}%` },
          { label: "EXP Earned:", value: daily.xp, tone: "accent" },
          { label: "Credits Earned:", value: daily.credits, tone: "warning" },
        ]}
      />
    </Panel>
  );
}

export function EconomyPanel({
  pilot,
  totalXpEarned,
  totalCreditsEarned,
}: {
  pilot: HousePilot;
  totalXpEarned: number;
  totalCreditsEarned: number;
}) {
  return (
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
  );
}
