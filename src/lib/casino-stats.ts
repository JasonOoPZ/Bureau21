import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";

/**
 * Casino lobby numbers, aggregated in Postgres.
 *
 * The casino page used to load every CasinoBet row (the whole table for the
 * public board, plus all of the pilot's own bets) and sum them in JS. That
 * grew with every bet ever placed and ran on every page view.
 */

/** Public board refresh interval, seconds. */
export const CASINO_LEADERBOARD_REVALIDATE_S = 60;

export interface CasinoGameRow {
  game: string;
  bets: number;
  wins: number;
  losses: number;
  wagered: number;
  net: number;
}

export interface PilotCasinoStats {
  totalBets: number;
  wins: number;
  losses: number;
  totalWagered: number;
  totalNet: number;
  averageBet: number;
  favoriteGame: string;
}

/** Fold per-game rows into the stats panel. Null when the pilot never bet. */
export function summarizeCasinoRows(rows: CasinoGameRow[]): PilotCasinoStats | null {
  const totals = rows.reduce(
    (acc, row) => ({
      totalBets: acc.totalBets + row.bets,
      wins: acc.wins + row.wins,
      losses: acc.losses + row.losses,
      totalWagered: acc.totalWagered + row.wagered,
      totalNet: acc.totalNet + row.net,
    }),
    { totalBets: 0, wins: 0, losses: 0, totalWagered: 0, totalNet: 0 }
  );
  if (totals.totalBets === 0) return null;

  const favorite = rows.reduce<CasinoGameRow | null>(
    (best, row) => (best === null || row.bets > best.bets ? row : best),
    null
  );
  return {
    ...totals,
    averageBet: Math.round(totals.totalWagered / totals.totalBets),
    favoriteGame: favorite?.game ?? "—",
  };
}

type RawGameRow = {
  game: string;
  bets: number;
  wins: number;
  losses: number;
  wagered: bigint | number;
  net: bigint | number;
};

/** One grouped query (at most one row per game) on the pilotId index. */
export async function getPilotCasinoStats(pilotId: string): Promise<PilotCasinoStats | null> {
  const rows = await prisma.$queryRaw<RawGameRow[]>`
    SELECT "game",
           COUNT(*)::int AS "bets",
           (COUNT(*) FILTER (WHERE "net" > 0))::int AS "wins",
           (COUNT(*) FILTER (WHERE "net" < 0))::int AS "losses",
           COALESCE(SUM("bet"), 0)::bigint AS "wagered",
           COALESCE(SUM("net"), 0)::bigint AS "net"
    FROM "CasinoBet"
    WHERE "pilotId" = ${pilotId}
    GROUP BY "game"`;

  return summarizeCasinoRows(
    rows.map((row) => ({ ...row, wagered: Number(row.wagered), net: Number(row.net) }))
  );
}

export interface CasinoLeader {
  callsign: string;
  wagered: number;
  net: number;
}

export interface CasinoLeaderboard {
  /** The house earns the inverse of the players' combined net. */
  casinoRevenue: number;
  highRoller: CasinoLeader | null;
  biggestLoser: CasinoLeader | null;
}

async function loadCasinoLeaderboard(): Promise<CasinoLeaderboard> {
  const [total, [topWagered], [topLoser]] = await Promise.all([
    prisma.casinoBet.aggregate({ _sum: { net: true } }),
    prisma.casinoBet.groupBy({
      by: ["pilotId"],
      _sum: { bet: true, net: true },
      orderBy: { _sum: { bet: "desc" } },
      take: 1,
    }),
    prisma.casinoBet.groupBy({
      by: ["pilotId"],
      _sum: { bet: true, net: true },
      orderBy: { _sum: { net: "asc" } },
      take: 1,
    }),
  ]);

  const ids = [topWagered?.pilotId, topLoser?.pilotId].filter((id): id is string => Boolean(id));
  const pilots = ids.length
    ? await prisma.pilotState.findMany({ where: { id: { in: ids } }, select: { id: true, callsign: true } })
    : [];
  const callsignOf = (id: string) => pilots.find((p) => p.id === id)?.callsign ?? "Unknown";

  const toLeader = (row: typeof topWagered | undefined): CasinoLeader | null =>
    row
      ? { callsign: callsignOf(row.pilotId), wagered: row._sum.bet ?? 0, net: row._sum.net ?? 0 }
      : null;

  return {
    casinoRevenue: -(total._sum.net ?? 0),
    highRoller: toLeader(topWagered),
    biggestLoser: toLeader(topLoser),
  };
}

/**
 * Same for every viewer, so it is cached across requests for 60s. The result
 * is JSON-serialised by the cache: keep it to plain numbers and strings.
 */
export const getCasinoLeaderboard = unstable_cache(loadCasinoLeaderboard, ["casino-leaderboard-v1"], {
  revalidate: CASINO_LEADERBOARD_REVALIDATE_S,
  tags: ["casino-leaderboard"],
});
