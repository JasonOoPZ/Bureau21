import { getOrCreateMissions } from "@/lib/game-state";
import { loadPilotForPlay } from "@/lib/pilot-sync";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  // One pilot read (with inventory joined) that also persists passive
  // regeneration, so the console shows current vitals. syncVitals keeps the
  // inventory on the returned row, so no re-fetch is needed afterwards.
  const state = await loadPilotForPlay(auth.userId, auth.name, {
    inventory: { orderBy: { createdAt: "desc" } },
  });
  // Canonical missions (one per title); the console reads `missions` only.
  const missions = await getOrCreateMissions(state.id);

  return NextResponse.json({ state, missions });
}
