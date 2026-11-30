import { authOptions } from "@/auth";
import { getOrCreateMissions } from "@/lib/game-state";
import { loadPilotForPlay } from "@/lib/pilot-sync";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  // One pilot read (with inventory joined) that also persists passive
  // regeneration, so the console shows current vitals. syncVitals keeps the
  // inventory on the returned row, so no re-fetch is needed afterwards.
  const state = await loadPilotForPlay(session.user.id, session.user.name, {
    inventory: { orderBy: { createdAt: "desc" } },
  });
  // Canonical missions (one per title); the console reads `missions` only.
  const missions = await getOrCreateMissions(state.id);

  return NextResponse.json({ state, missions });
}
