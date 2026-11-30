import { prisma } from "@/lib/prisma";
import { rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";

const PREVIEW_MAX_PER_MINUTE = 60;
const MINUTE_MS = 60_000;
const ONLINE_WINDOW_MS = 5 * MINUTE_MS;

/**
 * Public hover-card data for another pilot. Combat stats (strength), the
 * account role and exact activity times are deliberately left out: those are
 * what the paid Info Broker sells. Suspended pilots are not shown.
 */
export async function GET(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const limit = rateLimit(`pilot-preview:${auth.userId}`, PREVIEW_MAX_PER_MINUTE, MINUTE_MS);
  if (limit.limited) {
    return tooManyRequests("Too many lookups. Try again shortly.", limit.retryAfterMs);
  }

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId");
  if (!userId || userId.length > 64)
    return NextResponse.json({ error: "Missing userId." }, { status: 400 });

  const pilot = await prisma.pilotState.findFirst({
    where: { userId, user: { suspended: false } },
    select: {
      callsign: true,
      level: true,
      xp: true,
      kills: true,
      currentSector: true,
      characterSlug: true,
      lastActionAt: true,
      bounty: true,
    },
  });

  if (!pilot)
    return NextResponse.json({ error: "Pilot not found." }, { status: 404 });

  const isOnline = Date.now() - pilot.lastActionAt.getTime() < ONLINE_WINDOW_MS;

  return NextResponse.json(
    {
      callsign: pilot.callsign,
      level: pilot.level,
      xp: pilot.xp,
      kills: pilot.kills,
      sector: pilot.currentSector,
      characterSlug: pilot.characterSlug,
      bounty: pilot.bounty,
      isOnline,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
