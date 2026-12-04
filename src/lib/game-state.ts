import type { Mission, Prisma } from "@prisma/client";
import { isUniqueViolation } from "@/lib/prisma-errors";
import { GAME_CONSTANTS, INVENTORY_CAP, xpForLevel } from "@/lib/constants";
import { defaultStarterCharacter } from "@/lib/starter-characters";
import { rollItemDrop } from "@/lib/item-data";
import type { Rng } from "@/lib/secure-random";
import { prisma } from "@/lib/prisma";
import { DAILY_CONTRACT_TITLE_PREFIX } from "@/lib/daily-contracts";
import { starterGearItems } from "@/lib/starter-gear";

export { applyPassiveRegeneration } from "@/lib/vitals";

/** Relations a caller can opt into. Most callers need neither. */
export type PilotInclude = Pick<Prisma.PilotStateInclude, "inventory" | "missions">;

export type PilotWith<I extends PilotInclude> = Prisma.PilotStateGetPayload<{ include: I }>;

/**
 * Create the pilot row for a user. The ONE place a pilot is created lazily, so
 * anything that must happen on creation (starter gear, contracts) hooks here.
 * Throws P2002 when another request created the pilot first.
 */
export async function createPilotState(userId: string, displayName?: string | null): Promise<void> {
  const callsign = (displayName?.trim() || "Rookie Pilot").slice(0, 24);
  await prisma.pilotState.create({
    data: {
      userId,
      callsign,
      characterSlug: defaultStarterCharacter,
      appearanceNeedsSetup: true,
      // Issued at enrollment; only on first creation, so never regranted.
      inventory: { create: starterGearItems() },
    },
    select: { id: true },
  });
}

/**
 * The user's pilot, created on first use.
 *
 * A plain read on the hot path (this runs on almost every game request); the
 * old upsert was a write every call, and it always joined the full inventory
 * and missions. Pass `include` for the relations you actually read, e.g.
 * `getOrCreatePilotState(id, name, { inventory: true })`.
 *
 * Race-safe: two first requests may both miss and both try to create; the
 * loser gets P2002 (unique userId) and re-reads the winner's row.
 */
export async function getOrCreatePilotState<I extends PilotInclude = Record<never, never>>(
  userId: string,
  displayName?: string | null,
  include?: I
): Promise<PilotWith<I>> {
  const find = () =>
    prisma.pilotState.findUnique({ where: { userId }, include }) as Promise<PilotWith<I> | null>;

  const existing = await find();
  if (existing) return existing;

  try {
    await createPilotState(userId, displayName);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
  }

  const created = await find();
  if (!created) throw new Error(`Pilot for user ${userId} could not be created.`);
  return created;
}

export function applyLevelProgression(xp: number, level: number) {
  let currentXp = xp;
  let currentLevel = level;
  let pointsEarned = 0;

  while (currentXp >= xpForLevel(currentLevel)) {
    currentXp -= xpForLevel(currentLevel);
    currentLevel += 1;
    pointsEarned += GAME_CONSTANTS.POINTS_PER_LEVEL;
  }

  return { xp: currentXp, level: currentLevel, pointsEarned };
}

export const COOLDOWN_SECONDS = 2;

export function checkCooldown(lastActionAt: Date, cooldownSec: number = COOLDOWN_SECONDS): boolean {
  const now = new Date();
  const elapsedSeconds = (now.getTime() - lastActionAt.getTime()) / 1000;
  return elapsedSeconds >= cooldownSec;
}

const MISSION_CONFIGS = [
  { title: "Mining Novice", description: "Mine 5 asteroids", action: "mine", count: 5, xp: 100, credits: 75 },
  { title: "Explorer", description: "Jump between 8 sectors", action: "jump", count: 8, xp: 150, credits: 120 },
  { title: "Patrol Duty", description: "Complete 10 patrols", action: "patrol", count: 10, xp: 200, credits: 160 },
];

/** The pilot action that advances a mission, or null for an unknown mission. */
export function missionAction(title: string): string | null {
  return MISSION_CONFIGS.find((config) => config.title === title)?.action ?? null;
}

/** Ranks duplicates of one mission: completed first, then most progress, then oldest. */
function isBetterMission(candidate: Mission, incumbent: Mission): boolean {
  if (candidate.completed !== incumbent.completed) return candidate.completed;
  if (candidate.currentCount !== incumbent.currentCount) {
    return candidate.currentCount > incumbent.currentCount;
  }
  return candidate.createdAt.getTime() < incumbent.createdAt.getTime();
}

/**
 * One mission per title. Rows duplicated by the old check-then-insert race are
 * collapsed to a single canonical row (a completed copy wins, so a mission
 * that already paid out can never be progressed and paid a second time).
 */
export function canonicalMissions(missions: Mission[]): Mission[] {
  const byTitle = new Map<string, Mission>();
  for (const mission of missions) {
    const incumbent = byTitle.get(mission.title);
    if (!incumbent || isBetterMission(mission, incumbent)) byTitle.set(mission.title, mission);
  }
  return [...byTitle.values()];
}

/** The one-time missions only; daily contracts share the table (daily-contracts.ts). */
function permanentMissionsOf(pilotId: string) {
  return { pilotId, NOT: { title: { startsWith: DAILY_CONTRACT_TITLE_PREFIX } } };
}

function missingMissionConfigs(missions: Mission[]) {
  const titles = new Set(missions.map((mission) => mission.title));
  return MISSION_CONFIGS.filter((config) => !titles.has(config.title));
}

/**
 * Idempotent mission setup. There is no unique constraint on (pilotId, title),
 * so creation runs in a transaction that first row-locks the pilot: concurrent
 * callers queue on the lock and each re-reads the missions the previous one
 * created, so a mission is inserted at most once.
 */
export async function getOrCreateMissions(pilotId: string): Promise<Mission[]> {
  const existing = await prisma.mission.findMany({ where: permanentMissionsOf(pilotId) });
  if (missingMissionConfigs(existing).length === 0) return canonicalMissions(existing);

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "PilotState" WHERE "id" = ${pilotId} FOR UPDATE`;

    const current = await tx.mission.findMany({ where: permanentMissionsOf(pilotId) });
    const missing = missingMissionConfigs(current);
    if (missing.length === 0) return canonicalMissions(current);

    await tx.mission.createMany({
      data: missing.map((config) => ({
        pilotId,
        title: config.title,
        description: config.description,
        targetCount: config.count,
        rewardXp: config.xp,
        rewardCredits: config.credits,
      })),
    });

    return canonicalMissions(await tx.mission.findMany({ where: permanentMissionsOf(pilotId) }));
  });
}

export interface LootDrop {
  name: string;
  type: string;
  tier: number;
  /** True when the inventory was full and the loot was not stored. */
  lost: boolean;
}

/**
 * Roll for loot after an action. A full inventory loses the NEW item; it
 * never deletes one the pilot already owns. The pilot row is locked so the
 * count and create are atomic against parallel drops and purchases.
 */
export async function tryDropItem(pilotId: string, action: string, rng?: Rng): Promise<LootDrop | null> {
  const template = rollItemDrop(action, rng);
  if (!template) return null;

  const drop = { name: template.name, type: template.type, tier: template.tier };

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "PilotState" WHERE "id" = ${pilotId} FOR UPDATE`;

    const count = await tx.inventoryItem.count({ where: { pilotId } });
    if (count >= INVENTORY_CAP) return { ...drop, lost: true };

    await tx.inventoryItem.create({
      data: {
        pilotId,
        name: template.name,
        type: template.type,
        tier: template.tier,
        bonusType: template.bonusType,
        bonusAmt: template.bonusAmt,
      },
    });
    return { ...drop, lost: false };
  });
}

/** The action-message suffix for a loot drop. */
export function describeLootDrop(drop: LootDrop): string {
  const tierLabel = drop.tier === 3 ? "LEGENDARY" : drop.tier === 2 ? "RARE" : "Common";
  return drop.lost
    ? ` [Inventory full, loot lost: ${tierLabel} — ${drop.name}]`
    : ` [LOOT: ${tierLabel} — ${drop.name}!]`;
}

export function applyEquipmentBonuses(
  inventory: { type: string; bonusType: string; bonusAmt: number; equipped: boolean }[],
  base: { credits: number; xp: number; hullDamage: number; fuelCost: number }
) {
  const equipped = inventory.filter((i) => i.equipped);
  let { credits, xp, hullDamage, fuelCost } = base;

  for (const item of equipped) {
    if (item.bonusType === "credits") credits = Math.round(credits * (1 + item.bonusAmt / 100));
    if (item.bonusType === "xp") xp = Math.round(xp * (1 + item.bonusAmt / 100));
    if (item.bonusType === "hull") hullDamage = Math.max(0, hullDamage - item.bonusAmt);
    if (item.bonusType === "fuel" && fuelCost > 0 && Math.random() < item.bonusAmt / 100) fuelCost = Math.max(0, fuelCost - 1);
  }

  return { credits, xp, hullDamage, fuelCost };
}
