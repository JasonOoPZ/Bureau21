/** Pilot stats the console shows as tiles and reports changes for. */
export interface PilotStatSnapshot {
  level: number;
  xp: number;
  credits: number;
  fuel: number;
  hull: number;
}

export type TrackedStat = "credits" | "xp" | "fuel" | "hull";

export interface StatDelta {
  stat: TrackedStat;
  amount: number;
}

export interface StatChangeSummary {
  deltas: StatDelta[];
  /** New level when the action levelled the pilot up, otherwise null. */
  levelUpTo: number | null;
}

const STAT_ORDER: TrackedStat[] = ["credits", "xp", "fuel", "hull"];

const STAT_UNITS: Record<TrackedStat, string> = {
  credits: "credits",
  xp: "XP",
  fuel: "fuel",
  hull: "% hull",
};

/**
 * Compares the pilot before and after an action. XP is reported only when the
 * level is unchanged: on a level-up the XP bar resets, so a raw before/after
 * difference would be misleading and the level-up banner replaces it.
 */
export function diffPilotStats(before: PilotStatSnapshot, after: PilotStatSnapshot): StatChangeSummary {
  const levelledUp = after.level > before.level;
  const deltas = STAT_ORDER.flatMap((stat): StatDelta[] => {
    if (stat === "xp" && after.level !== before.level) return [];
    const amount = after[stat] - before[stat];
    return amount === 0 ? [] : [{ stat, amount }];
  });
  return { deltas, levelUpTo: levelledUp ? after.level : null };
}

export function formatStatDelta({ stat, amount }: StatDelta): string {
  const sign = amount > 0 ? "+" : "−";
  const unit = STAT_UNITS[stat];
  const value = Math.abs(amount).toLocaleString("en-US");
  return stat === "hull" ? `${sign}${value}${unit}` : `${sign}${value} ${unit}`;
}
