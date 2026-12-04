import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import { GAME_CONSTANTS } from "@/lib/constants";
import type { Prisma } from "@prisma/client";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";
import { z } from "zod";

const scanSchema = z.object({
  levelMin: z.number().int().min(1).max(500).optional(),
  levelMax: z.number().int().min(1).max(500).optional(),
  minAgeDays: z.number().int().min(0).optional(),
  gender: z.enum(["male", "female"]).optional(),
  sameSector: z.boolean().optional(),
  onlineOnly: z.boolean().optional(),
  excludeWatchlist: z.boolean().optional(),
  excludeStaff: z.boolean().optional(),
  attackableOnly: z.boolean().optional(),
  syndicateFilter: z.string().optional(),
  sortBy: z.enum(["id", "level", "kills"]).optional(),
  page: z.number().int().min(1).optional(),
});

const DAY_MS = 24 * 60 * 60 * 1000;

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("scanner", auth.userId);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const parsed = scanSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid filters." }, { status: 400 });

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);
  const filters = parsed.data;
  const page = filters.page ?? 1;
  const pageSize = GAME_CONSTANTS.SCANNER_PAGE_SIZE;

  // Each filter adds one clause; Prisma ANDs them.
  const and: Prisma.PilotStateWhereInput[] = [{ userId: { not: auth.userId } }];

  // Level range
  if (filters.levelMin) and.push({ level: { gte: filters.levelMin } });
  if (filters.levelMax) and.push({ level: { lte: filters.levelMax } });

  // Account age
  if (filters.minAgeDays) {
    const cutoff = new Date(Date.now() - filters.minAgeDays * DAY_MS);
    and.push({ createdAt: { lte: cutoff } });
  }

  // Gender
  if (filters.gender) {
    and.push({ gender: filters.gender });
  }

  // Same sector
  if (filters.sameSector) {
    and.push({ currentSector: pilot.currentSector });
  }

  // Online (active in last 15 minutes)
  if (filters.onlineOnly) {
    const onlineCutoff = new Date(Date.now() - 15 * 60 * 1000);
    and.push({ lastActionAt: { gte: onlineCutoff } });
  }

  // Attackable only: level 6+ cannot target level 5 or below, and nobody can
  // target a pilot under newbie protection (young and below the level gate).
  if (filters.attackableOnly) {
    if (pilot.level >= 6) and.push({ level: { gte: 6 } });
    const protectionCutoff = new Date(Date.now() - GAME_CONSTANTS.NEWBIE_PROTECTION_DAYS * DAY_MS);
    and.push({
      OR: [
        { level: { gte: GAME_CONSTANTS.NEWBIE_PROTECTION_LEVEL } },
        { createdAt: { lte: protectionCutoff } },
      ],
    });
  }

  // Exclude bureau staff
  if (filters.excludeStaff) {
    and.push({ user: { role: { not: "admin" } } });
  }

  // Exclude watchlisted pilots
  if (filters.excludeWatchlist) {
    const watchlistIds = await prisma.watchlist.findMany({
      where: { pilotId: pilot.id },
      select: { targetPilotId: true },
    });
    if (watchlistIds.length > 0) {
      and.push({ id: { notIn: watchlistIds.map((w) => w.targetPilotId) } });
    }
  }

  // Syndicate filters
  if (filters.syndicateFilter && filters.syndicateFilter !== "any") {
    if (filters.syndicateFilter === "none") {
      and.push({ syndicateMember: { is: null } });
    } else if (filters.syndicateFilter === "not_mine") {
      const mySyndicate = await prisma.syndicateMember.findUnique({
        where: { pilotId: pilot.id },
        select: { syndicateId: true },
      });
      if (mySyndicate) {
        and.push({ syndicateMember: { syndicateId: { not: mySyndicate.syndicateId } } });
      }
    } else {
      // Specific syndicate ID
      and.push({ syndicateMember: { syndicateId: filters.syndicateFilter } });
    }
  }

  const where: Prisma.PilotStateWhereInput = { AND: and };

  // Sort
  let orderBy: Record<string, string> = { level: "asc" };
  if (filters.sortBy === "id") orderBy = { createdAt: "asc" };
  else if (filters.sortBy === "kills") orderBy = { kills: "desc" };

  const [results, total] = await Promise.all([
    prisma.pilotState.findMany({
      where,
      select: {
        id: true,
        userId: true,
        callsign: true,
        level: true,
        gender: true,
        characterSlug: true,
        currentSector: true,
        kills: true,
        lastActionAt: true,
        syndicateMember: {
          select: {
            syndicate: { select: { tag: true, name: true } },
          },
        },
      },
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.pilotState.count({ where }),
  ]);

  const onlineCutoff = new Date(Date.now() - 15 * 60 * 1000);

  return NextResponse.json({
    results: results.map((r) => ({
      id: r.id,
      odId: r.id.slice(-6).toUpperCase(),
      userId: r.userId,
      callsign: r.callsign,
      level: r.level,
      gender: r.gender,
      characterSlug: r.characterSlug,
      sector: r.currentSector,
      kills: r.kills,
      online: r.lastActionAt >= onlineCutoff,
      syndicateTag: r.syndicateMember?.syndicate?.tag ?? null,
      syndicateName: r.syndicateMember?.syndicate?.name ?? null,
    })),
    total,
    page,
    totalPages: Math.ceil(total / pageSize),
  });
}
