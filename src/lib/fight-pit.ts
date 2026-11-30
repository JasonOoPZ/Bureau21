import { FIGHT_PIT_BALANCE, REFERENCE_BUILD } from "@/lib/balance";
import type { PvpPilotInput } from "@/lib/battle-engine";
import { GAME_CONSTANTS } from "@/lib/constants";
import { ARMOR, WEAPONS, type EquipmentDef } from "@/lib/equipment-data";
import type { Rng } from "@/lib/secure-random";
import { maxLifeForce } from "@/lib/vitals";

/** Pit fighter names by the lowest level they appear at (flavor only). */
const PIT_FIGHTER_NAMES: ReadonlyArray<{ minLevel: number; name: string }> = [
  { minLevel: 1, name: "Scrapyard Berserker" },
  { minLevel: 4, name: "Sewer Rat" },
  { minLevel: 7, name: "Dock Bruiser" },
  { minLevel: 11, name: "Pit Veteran" },
  { minLevel: 15, name: "Iron Jaw" },
  { minLevel: 20, name: "The Reaper" },
];

/** The best vendor item for a slot a pilot of this level could own. */
function bestGearStat(catalog: readonly EquipmentDef[], level: number): number {
  return catalog.reduce((best, item) => (item.lvl <= level && item.stat > best ? item.stat : best), 0);
}

/**
 * A typical pilot of `level` (see REFERENCE_BUILD): the Fight Pit opponent
 * and the pilot model used by the balance simulation.
 */
export function referencePilot(level: number, callsign = `Lv.${level} pilot`): PvpPilotInput {
  const lvl = Math.max(1, Math.floor(level));
  const gained = lvl - 1;
  return {
    callsign,
    level: lvl,
    lifeForce: maxLifeForce({ level: lvl }),
    strength: GAME_CONSTANTS.STARTING_STRENGTH + REFERENCE_BUILD.STRENGTH_PER_LEVEL * gained,
    speed: GAME_CONSTANTS.STARTING_SPEED + REFERENCE_BUILD.SPEED_PER_LEVEL * gained,
    confidence: Math.min(
      GAME_CONSTANTS.CONFIDENCE_CAP,
      GAME_CONSTANTS.STARTING_CONFIDENCE + REFERENCE_BUILD.CONFIDENCE_PER_LEVEL * gained
    ),
    panic: 0,
    atkSplit: REFERENCE_BUILD.ATK_SPLIT,
    inventory: [
      { type: "weapon", bonusType: "atk", bonusAmt: bestGearStat(WEAPONS, lvl), equipped: true },
      { type: "armor", bonusType: "def", bonusAmt: bestGearStat(ARMOR, lvl), equipped: true },
    ],
  };
}

/** Fee to enter the pit at this pilot level. */
export function pitEntryFee(level: number): number {
  return FIGHT_PIT_BALANCE.ENTRY_FEE_BASE + FIGHT_PIT_BALANCE.ENTRY_FEE_PER_LEVEL * Math.max(1, level);
}

/** Opponent level: pilot level plus a uniform offset in the configured band, at least 1. */
export function pickPitOpponentLevel(pilotLevel: number, rng: Rng): number {
  const min = FIGHT_PIT_BALANCE.OPPONENT_LEVEL_MIN_OFFSET;
  const span = FIGHT_PIT_BALANCE.OPPONENT_LEVEL_MAX_OFFSET - min + 1;
  const offset = min + Math.min(span - 1, Math.floor(rng() * span));
  return Math.max(1, pilotLevel + offset);
}

export function pitFighterName(level: number): string {
  let name = PIT_FIGHTER_NAMES[0].name;
  for (const entry of PIT_FIGHTER_NAMES) if (level >= entry.minLevel) name = entry.name;
  return name;
}

/** The pit opponent for a level. */
export function pitOpponent(level: number): PvpPilotInput {
  return referencePilot(level, pitFighterName(level));
}

/** Credits a win pays on top of the refunded fee. */
export function pitPurse(opponentLevel: number): number {
  return FIGHT_PIT_BALANCE.PURSE_PER_LEVEL * opponentLevel;
}
