import { EconomyError, economyErrorResponse, economyTx, guardedPilotUpdate } from "@/lib/economy";
import { recordContractProgress } from "@/lib/daily-contracts-store";
import { getOrCreatePilotState } from "@/lib/game-state";
import { planMotivationSpend } from "@/lib/vitals";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { throttleUser } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";
import { NextResponse } from "next/server";
import { ITEM_TEMPLATES } from "@/lib/item-data";
import { securePick, secureRandom } from "@/lib/secure-random";

const SALVAGE_MOTIVATION_COST = 10;
const BUSY_ERROR = "Another action is still resolving. Try again.";

export async function POST() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = throttleUser("salvage", auth.userId);
  if (limited) return limited;

  const pilot = await getOrCreatePilotState(auth.userId, auth.name);

  const cost = 200;
  if (pilot.credits < cost) {
    return NextResponse.json({ error: `Need ${cost} credits to salvage.` }, { status: 400 });
  }

  const spend = planMotivationSpend(pilot, SALVAGE_MOTIVATION_COST);

  if (spend.available < SALVAGE_MOTIVATION_COST) {
    return NextResponse.json({ error: "Need 10 motivation to salvage." }, { status: 400 });
  }

  // Random item from templates, weighted toward lower tiers
  const roll = secureRandom();
  let foundItem = false;
  let itemName = "";
  let itemType = "";
  let itemTier = 1;
  let itemBonusType = "";
  let itemBonusAmt = 0;

  if (roll < 0.45) {
    // Found something
    const tierRoll = secureRandom();
    const tier = tierRoll < 0.7 ? 1 : tierRoll < 0.95 ? 2 : 3;
    const eligible = ITEM_TEMPLATES.filter((t) => t.tier === tier);
    const item = eligible.length > 0 ? securePick(eligible) : undefined;
    if (item) {
      foundItem = true;
      itemName = item.name;
      itemType = item.type;
      itemTier = item.tier;
      itemBonusType = item.bonusType;
      itemBonusAmt = item.bonusAmt;
    }
  }

  // The charge is guarded twice: credits must still cover the cost, and the
  // motivation snapshot the regen was computed from must be unchanged
  // (compare-and-swap). N parallel salvages from one snapshot => one charge,
  // one roll; the rest are rejected.
  const chargeGuard: Prisma.PilotStateWhereInput = {
    credits: { gte: cost },
    ...spend.guard,
  };
  const charge: Prisma.PilotStateUpdateManyMutationInput = {
    credits: { decrement: cost },
    ...spend.data,
  };

  if (foundItem) {
    try {
      const charged = await economyTx(async (tx) => {
        const row = await guardedPilotUpdate(tx, auth.userId, chargeGuard, charge);
        if (!row) throw new EconomyError(BUSY_ERROR, 409);
        await tx.inventoryItem.create({
          data: {
            pilotId: pilot.id,
            name: itemName,
            type: itemType,
            tier: itemTier,
            bonusType: itemBonusType,
            bonusAmt: itemBonusAmt,
          },
        });
        return row;
      });
      await recordContractProgress(pilot.id, "salvage");

      return NextResponse.json({
        found: true,
        item: { name: itemName, type: itemType, tier: itemTier, bonusType: itemBonusType, bonusAmt: itemBonusAmt },
        credits: charged.credits,
        motivationLeft: charged.motivation,
      });
    } catch (error) {
      return economyErrorResponse(error);
    }
  }

  const charged = await guardedPilotUpdate(prisma, auth.userId, chargeGuard, charge);
  if (!charged) {
    return NextResponse.json({ error: BUSY_ERROR }, { status: 409 });
  }
  await recordContractProgress(pilot.id, "salvage");

  return NextResponse.json({
    found: false,
    item: null,
    message: "Sifted through wreckage but found nothing useful.",
    credits: charged.credits,
    motivationLeft: charged.motivation,
  });
}
