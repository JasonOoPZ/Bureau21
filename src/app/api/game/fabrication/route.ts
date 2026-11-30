import { EconomyError, economyErrorResponse, economyTx, guardedPilotUpdate } from "@/lib/economy";
import { getOrCreatePilotState } from "@/lib/game-state";
import { ITEM_TEMPLATES } from "@/lib/item-data";
import { prisma } from "@/lib/prisma";
import { securePick, secureRandom } from "@/lib/secure-random";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { STATION_DISTRICT, districtLockedMessage } from "@/lib/station-locks";
import { NextResponse } from "next/server";
import { z } from "zod";

const MINE_COOLDOWN_MINUTES = 30;
const MINE_ORE_MIN = 3;
const MINE_ORE_MAX = 8;

const CRAFT_RECIPES = [
  { tier: 1, oreCost: 10, label: "Tier 1 Equipment" },
  { tier: 2, oreCost: 25, label: "Tier 2 Equipment" },
  { tier: 3, oreCost: 50, label: "Tier 3 Equipment" },
] as const;

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("mine") }),
  z.object({ action: z.literal("craft"), tier: z.number().int().min(1).max(3) }),
]);

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);
  const state = await prisma.pilotState.findUnique({ where: { userId: auth.userId } });

  const lastFabAt = state?.lastFabAt ?? new Date(0);
  const elapsedMinutes = (Date.now() - lastFabAt.getTime()) / 60000;
  const cooldownRemaining = Math.max(0, Math.ceil(MINE_COOLDOWN_MINUTES - elapsedMinutes));
  const mineReady = cooldownRemaining === 0;

  return NextResponse.json({
    ore: state?.ore ?? 0,
    mineReady,
    cooldownRemaining,
    cooldownMinutes: MINE_COOLDOWN_MINUTES,
    lastFabAt: lastFabAt.toISOString(),
    level: pilot.level,
    credits: pilot.credits,
    recipes: CRAFT_RECIPES,
  });
}

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("fabrication", auth.userId);
  if (limited) return limited;
  const userId = auth.userId;

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const pilot = await getOrCreatePilotState(userId, auth.name);
  const districtLocked = districtLockedMessage(STATION_DISTRICT.fabrication, pilot.createdAt, new Date());
  if (districtLocked) {
    return NextResponse.json({ error: districtLocked, code: "district_locked" }, { status: 403 });
  }

  // MINE action
  if (parsed.data.action === "mine") {
    const now = new Date();
    const cooldownMs = MINE_COOLDOWN_MINUTES * 60_000;
    const oreGain = Math.floor(secureRandom() * (MINE_ORE_MAX - MINE_ORE_MIN + 1)) + MINE_ORE_MIN;

    // Claim the cooldown and pay the ore in one statement: only one of N parallel mines wins.
    const updated = await guardedPilotUpdate(
      prisma,
      userId,
      { lastFabAt: { lte: new Date(now.getTime() - cooldownMs) } },
      { ore: { increment: oreGain }, lastFabAt: now }
    );

    if (!updated) {
      const elapsedMinutes = (now.getTime() - pilot.lastFabAt.getTime()) / 60000;
      const remaining = Math.max(1, Math.ceil(MINE_COOLDOWN_MINUTES - elapsedMinutes));
      return NextResponse.json(
        { error: `Drill is cooling down. Ready in ${remaining} minute${remaining === 1 ? "" : "s"}.` },
        { status: 429 }
      );
    }

    return NextResponse.json({
      action: "mine",
      oreGain,
      ore: updated.ore,
      message: `Mining complete. Extracted ${oreGain} ore from the asteroid belt.`,
    });
  }

  // CRAFT action
  const { tier } = parsed.data;
  const recipe = CRAFT_RECIPES.find((r) => r.tier === tier);
  if (!recipe) return NextResponse.json({ error: "Unknown recipe." }, { status: 400 });

  // Pick a random item template of the given tier
  const eligible = ITEM_TEMPLATES.filter((t) => t.tier === tier);
  if (eligible.length === 0) {
    return NextResponse.json({ error: "No crafting templates available for that tier." }, { status: 500 });
  }
  const template = securePick(eligible);

  try {
    // Spend the ore first (guarded), create the item only if the spend applied.
    const updated = await economyTx(async (tx) => {
      const row = await guardedPilotUpdate(
        tx,
        userId,
        { ore: { gte: recipe.oreCost } },
        { ore: { decrement: recipe.oreCost } }
      );
      if (!row) {
        throw new EconomyError(`Not enough ore. Need ${recipe.oreCost}, you have ${pilot.ore}.`);
      }
      await tx.inventoryItem.create({
        data: {
          pilotId: row.id,
          name: template.name,
          type: template.type,
          tier: template.tier,
          bonusType: template.bonusType,
          bonusAmt: template.bonusAmt,
          equipped: false,
        },
      });
      return row;
    });

    return NextResponse.json({
      action: "craft",
      item: template,
      oreCost: recipe.oreCost,
      ore: updated.ore,
      message: `Fabrication complete! Crafted: ${template.name}.`,
    });
  } catch (error) {
    return economyErrorResponse(error);
  }
}
