import { authOptions } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";

type Category = "overall" | "pvp" | "wealth" | "xp";

const ORDER_MAP: Record<Category, Prisma.PilotStateOrderByWithRelationInput[]> = {
  overall: [{ level: "desc" }, { xp: "desc" }, { credits: "desc" }],
  // `kills` counts PvP wins and PvE patrols alike (no column separates them),
  // so this board is labelled "Kills" in the UI, not "PVP".
  pvp: [{ kills: "desc" }, { level: "desc" }],
  wealth: [{ credits: "desc" }, { level: "desc" }],
  // `xp` is only the remainder within the current level, so level ranks first.
  xp: [{ level: "desc" }, { xp: "desc" }],
};

function isCategory(value: string | null): value is Category {
  // Own keys only: `"toString" in ORDER_MAP` is true.
  return value !== null && Object.prototype.hasOwnProperty.call(ORDER_MAP, value);
}

/**
 * The top 25 is the same for every viewer, so each category is computed at
 * most once per 60s across requests (unstable_cache keys on the argument).
 * Only `isYou` is per-viewer and is added after the cache.
 */
const getTopPilots = unstable_cache(
  async (category: Category) => {
    const pilots = await prisma.pilotState.findMany({
      where: { user: { suspended: false } },
      orderBy: ORDER_MAP[category],
      take: 25,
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
  { revalidate: 60, tags: ["leaderboard"] }
);

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const viewerId = session.user.id;

  const { searchParams } = new URL(request.url);
  const requested = searchParams.get("category");
  const category: Category = isCategory(requested) ? requested : "overall";

  const top = await getTopPilots(category);
  const leaderboard = top.map((row) => ({ ...row, isYou: row.userId === viewerId }));

  return NextResponse.json(
    { leaderboard, category },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
