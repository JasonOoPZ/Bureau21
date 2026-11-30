import { GAME_CONSTANTS } from "@/lib/constants";
import { getOrCreatePilotState } from "@/lib/game-state";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";
import { z } from "zod";

const updateSchema = z.object({
  autoHerbs: z.boolean().optional(),
  hideBattleLogs: z.boolean().optional(),
  battleCooldown: z
    .number()
    .int()
    .min(GAME_CONSTANTS.PVP_MIN_DEFENDER_COOLDOWN_MINUTES)
    .max(GAME_CONSTANTS.BATTLE_GAUGE_MAX_MINUTES)
    .optional(),
  combatStimUse: z.enum(["never", "attack_only", "defend_only", "attack_or_defend"]).optional(),
  atkSplit: z
    .number()
    .int()
    .min(GAME_CONSTANTS.ATK_SPLIT_MIN)
    .max(GAME_CONSTANTS.ATK_SPLIT_MAX)
    .optional(),
});

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);

  return NextResponse.json({
    autoHerbs: pilot.autoHerbs,
    hideBattleLogs: pilot.hideBattleLogs,
    battleCooldown: pilot.battleCooldown,
    combatStimUse: pilot.combatStimUse,
    atkSplit: pilot.atkSplit,
  });
}

export async function PUT(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("battle-settings", auth.userId);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: `Invalid settings. ATK split must be ${GAME_CONSTANTS.ATK_SPLIT_MIN}-${GAME_CONSTANTS.ATK_SPLIT_MAX}.`,
      },
      { status: 400 }
    );
  }

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);

  const data: Prisma.PilotStateUpdateInput = {};
  if (parsed.data.autoHerbs !== undefined) data.autoHerbs = parsed.data.autoHerbs;
  if (parsed.data.hideBattleLogs !== undefined) data.hideBattleLogs = parsed.data.hideBattleLogs;
  if (parsed.data.battleCooldown !== undefined) data.battleCooldown = parsed.data.battleCooldown;
  if (parsed.data.combatStimUse !== undefined) data.combatStimUse = parsed.data.combatStimUse;
  if (parsed.data.atkSplit !== undefined) data.atkSplit = parsed.data.atkSplit;

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "No changes." }, { status: 400 });
  }

  await prisma.pilotState.update({
    where: { id: pilot.id },
    data,
  });

  return NextResponse.json({ ok: true, ...parsed.data });
}
