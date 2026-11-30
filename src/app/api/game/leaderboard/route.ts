import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/require-user";
import { throttleUser } from "@/lib/rate-limit";
import {
  HALL_OF_FAME_SIZE,
  parseLeaderboardQuery,
  previousSeason,
  seasonLabel,
  seasonOrderBy,
  seasonWhereScored,
  type AllTimeCategory,
  type SeasonCategory,
} from "@/lib/seasons";
import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";

const BOARD_SIZE = 25;
const CACHE_SECONDS = 60;

const ORDER_MAP: Record<AllTimeCategory, Prisma.PilotStateOrderByWithRelationInput[]> = {
  overall: [{ level: "desc" }, { xp: "desc" }, { credits: "desc" }],
  // `kills` counts PvP wins and PvE patrols alike (no column separates them),
  // so this board is labelled "Kills" in the UI, not "PVP". The season board
  // counts real PvP wins only.
  pvp: [{ kills: "desc" }, { level: "desc" }],
  wealth: [{ credits: "desc" }, { level: "desc" }],
  // `xp` is only the remainder within the current level, so level ranks first.
  xp: [{ level: "desc" }, { xp: "desc" }],
};

/**
 * All-time top 25, the same for every viewer, so each category is computed
 * at most once per 60s across requests (unstable_cache keys on the argument).
 * Only `isYou` is per-viewer and is added after the cache.
 */
const getAllTimeTop = unstable_cache(
  async (category: AllTimeCategory) => {
    const pilots = await prisma.pilotState.findMany({
      where: { user: { suspended: false } },
      orderBy: ORDER_MAP[category],
      take: BOARD_SIZE,
      select: {
        callsign: true,
        level: true,
        xp: true,
        credits: true,
        kills: true,
        currentSector: true,
        characterSlug: true,
        userId: true,
      },
    });
    return pilots.map((p, i) => ({
      rank: i + 1,
      callsign: p.callsign,
      userId: p.userId,
      level: p.level,
      xp: p.xp,
      credits: p.credits,
      kills: p.kills,
      sector: p.currentSector,
      characterSlug: p.characterSlug,
    }));
  },
  ["leaderboard-top25-v1"],
  { revalidate: CACHE_SECONDS, tags: ["leaderboard"] }
);

/**
 * Season top 25 for (seasonId, category), cached per pair like the all-time
 * board. A past season never changes, so its cache entry is just reused.
 * Only pilots who scored on the board's stat are listed.
 */
const getSeasonTop = unstable_cache(
  async (seasonId: string, category: SeasonCategory) => {
    const rows = await prisma.seasonStat.findMany({
      where: { seasonId, ...seasonWhereScored(category), pilot: { user: { suspended: false } } },
      orderBy: seasonOrderBy(category),
      take: BOARD_SIZE,
      select: {
        pvpWins: true,
        pvpLosses: true,
        xpEarned: true,
        creditsEarned: true,
        pilot: { select: { callsign: true, userId: true, level: true, characterSlug: true } },
      },
    });
    return rows.map((r, i) => ({
      rank: i + 1,
      callsign: r.pilot.callsign,
      userId: r.pilot.userId,
      level: r.pilot.level,
      characterSlug: r.pilot.characterSlug,
      pvpWins: r.pvpWins,
      pvpLosses: r.pvpLosses,
      xpEarned: r.xpEarned,
      creditsEarned: r.creditsEarned,
    }));
  },
  ["leaderboard-season-top25-v1"],
  { revalidate: CACHE_SECONDS, tags: ["leaderboard"] }
);

function json(body: unknown) {
  return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("leaderboard", auth.userId, 60);
  if (limited) return limited;
  const viewerId = auth.userId;

  const query = parseLeaderboardQuery(new URL(request.url).searchParams);

  if (query.scope === "alltime") {
    const top = await getAllTimeTop(query.category);
    const leaderboard = top.map((row) => ({ ...row, isYou: row.userId === viewerId }));
    return json({ scope: "alltime", category: query.category, leaderboard });
  }

  // Hall of Fame: the previous season's podium on the same board, read from
  // the same cache (the previous season is final, so its entry never moves).
  const lastSeasonId = previousSeason(query.seasonId);
  const [top, lastSeasonTop] = await Promise.all([
    getSeasonTop(query.seasonId, query.category),
    getSeasonTop(lastSeasonId, query.category),
  ]);
  const markYou = <T extends { userId: string }>(row: T) => ({ ...row, isYou: row.userId === viewerId });

  return json({
    scope: "season",
    category: query.category,
    season: { id: query.seasonId, label: seasonLabel(query.seasonId) },
    leaderboard: top.map(markYou),
    hallOfFame: {
      season: { id: lastSeasonId, label: seasonLabel(lastSeasonId) },
      podium: lastSeasonTop.slice(0, HALL_OF_FAME_SIZE).map(markYou),
    },
  });
}
