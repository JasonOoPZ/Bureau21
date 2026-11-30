import { getCurrentSeason } from "@/lib/constants";

/**
 * Monthly seasons: pure rules (no database, no clock unless passed in).
 *
 * A season is an HKT calendar month, identified as "YYYY-MM"
 * (getCurrentSeason). Nothing closes a season: the month rolls over at
 * midnight HKT on the 1st and new gains land in new rows, so last season's
 * rows are its final standings.
 */

const INT32_MAX = 2_147_483_647;
const SEASON_ID_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

/** What one action adds to a pilot's season row. Missing fields add nothing. */
export interface SeasonGain {
  pvpWins?: number;
  pvpLosses?: number;
  xpEarned?: number;
  creditsEarned?: number;
}

export type SeasonDelta = Required<SeasonGain>;

function clampGain(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value) || value <= 0) return 0;
  return Math.min(INT32_MAX, Math.floor(value));
}

/**
 * Non-negative whole-number deltas, each clamped to Int32. Negative amounts
 * (a lost fight's credits) count as 0: season stats only ever go up. Returns
 * null when there is nothing to write.
 */
export function normalizeSeasonGain(gain: SeasonGain): SeasonDelta | null {
  const delta = {
    pvpWins: clampGain(gain.pvpWins),
    pvpLosses: clampGain(gain.pvpLosses),
    xpEarned: clampGain(gain.xpEarned),
    creditsEarned: clampGain(gain.creditsEarned),
  };
  const empty = delta.pvpWins + delta.pvpLosses + delta.xpEarned + delta.creditsEarned === 0;
  return empty ? null : delta;
}

/**
 * One side of a real PvP battle: a win or a loss, the XP it was granted and
 * the credits it took (a loser's negative credits count as 0).
 */
export function seasonGainForSide(won: boolean, xp: number, credits: number): SeasonGain {
  return {
    pvpWins: won ? 1 : 0,
    pvpLosses: won ? 0 : 1,
    xpEarned: xp,
    creditsEarned: credits,
  };
}

export function isSeasonId(value: unknown): value is string {
  return typeof value === "string" && SEASON_ID_PATTERN.test(value);
}

/** The season before `seasonId` ("2027-01" -> "2026-12"). */
export function previousSeason(seasonId: string): string {
  const match = SEASON_ID_PATTERN.exec(seasonId);
  if (!match) throw new Error(`Not a season id: ${seasonId}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
}

/** "December 2026". */
export function seasonLabel(seasonId: string): string {
  const match = SEASON_ID_PATTERN.exec(seasonId);
  if (!match) throw new Error(`Not a season id: ${seasonId}`);
  return `${MONTH_NAMES[Number(match[2]) - 1]} ${match[1]}`;
}

// ---------------------------------------------------------------------------
// Leaderboard query
// ---------------------------------------------------------------------------

export type LeaderboardScope = "season" | "alltime";
export type SeasonCategory = "pvp" | "xp" | "wealth";
export type AllTimeCategory = "overall" | "pvp" | "wealth" | "xp";

export const SEASON_CATEGORIES: readonly SeasonCategory[] = ["pvp", "xp", "wealth"];
export const ALL_TIME_CATEGORIES: readonly AllTimeCategory[] = ["overall", "pvp", "wealth", "xp"];
export const DEFAULT_SEASON_CATEGORY: SeasonCategory = "pvp";
export const DEFAULT_ALL_TIME_CATEGORY: AllTimeCategory = "overall";

/** SeasonStat column each season board ranks by. */
export const SEASON_RANK_FIELD: Record<SeasonCategory, "pvpWins" | "xpEarned" | "creditsEarned"> = {
  pvp: "pvpWins",
  xp: "xpEarned",
  wealth: "creditsEarned",
};

export type LeaderboardQuery =
  | { scope: "season"; seasonId: string; category: SeasonCategory }
  | { scope: "alltime"; category: AllTimeCategory };

function pick<T extends string>(allowed: readonly T[], value: string | null, fallback: T): T {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

/**
 * Read `?scope=&category=&season=` into a query the route can trust. The
 * default is the current season. A requested season must be a valid id no
 * later than the current one; anything else falls back to the current season.
 */
export function parseLeaderboardQuery(params: URLSearchParams, now: Date = new Date()): LeaderboardQuery {
  const category = params.get("category");
  if (params.get("scope") === "alltime") {
    return { scope: "alltime", category: pick(ALL_TIME_CATEGORIES, category, DEFAULT_ALL_TIME_CATEGORY) };
  }

  const current = getCurrentSeason(now);
  const requested = params.get("season");
  // "YYYY-MM" strings compare correctly as text.
  const seasonId = isSeasonId(requested) && requested <= current ? requested : current;
  return { scope: "season", seasonId, category: pick(SEASON_CATEGORIES, category, DEFAULT_SEASON_CATEGORY) };
}

type SortOrder = "asc" | "desc";
export type SeasonOrderBy = Partial<Record<"pvpWins" | "pvpLosses" | "xpEarned" | "creditsEarned" | "pilotId", SortOrder>>[];

/**
 * Prisma orderBy for a season board. PvP ties go to fewer losses, then more
 * XP; every board ends on pilotId so equal rows keep a stable order.
 */
export function seasonOrderBy(category: SeasonCategory): SeasonOrderBy {
  if (category === "pvp") {
    return [{ pvpWins: "desc" }, { pvpLosses: "asc" }, { xpEarned: "desc" }, { pilotId: "asc" }];
  }
  return [{ [SEASON_RANK_FIELD[category]]: "desc" }, { pilotId: "asc" }];
}

/** Only pilots who scored on this board are listed (no rows of zeros). */
export function seasonWhereScored(category: SeasonCategory): Record<string, { gt: number }> {
  return { [SEASON_RANK_FIELD[category]]: { gt: 0 } };
}

/** Hall of Fame size: last season's podium. */
export const HALL_OF_FAME_SIZE = 3;
