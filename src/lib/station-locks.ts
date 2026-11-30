import { GAME_CONSTANTS } from "@/lib/constants";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

/**
 * Day on which each station district opens, by route. `null` means open from
 * day one. This is the single source the Station page and the lobby rail read,
 * so both always agree on what is locked. (UI only: the district routes do not
 * enforce these yet.)
 */
export const STATION_UNLOCK_DAYS: Readonly<Record<string, number | null>> = {
  "/station/armory": null,
  "/station/bazaar": GAME_CONSTANTS.UNLOCK_BAZAAR_DAY,
  "/station/syndicate-row": GAME_CONSTANTS.UNLOCK_SYNDICATE_ROW_DAY,
  "/station/underbelly": GAME_CONSTANTS.UNLOCK_UNDERBELLY_DAY,
  "/station/academy": null,
  "/station/fabrication": GAME_CONSTANTS.UNLOCK_FULL_STATION_DAY,
  "/station/hydroponics": null,
  "/station/docking-bay": null,
  "/station/outer-ring": GAME_CONSTANTS.UNLOCK_FULL_STATION_DAY,
};

export interface DistrictLock {
  locked: boolean;
  unlockDay: number | null;
  /** Whole days until the district opens; 0 when already open. */
  daysRemaining: number;
}

/** Whole days since the account was created (never negative). */
export function getAccountAgeDays(createdAt: Date | string, now: Date): number {
  const ageMs = now.getTime() - new Date(createdAt).getTime();
  return Math.max(0, Math.floor(ageMs / MS_PER_DAY));
}

export function getDistrictLock(unlockDay: number | null, accountAgeDays: number): DistrictLock {
  if (unlockDay === null || accountAgeDays >= unlockDay) {
    return { locked: false, unlockDay, daysRemaining: 0 };
  }
  return { locked: true, unlockDay, daysRemaining: unlockDay - accountAgeDays };
}

/** Lock state for a route; routes that are not station districts are never locked. */
export function getRouteLock(href: string, accountAgeDays: number): DistrictLock {
  const unlockDay = STATION_UNLOCK_DAYS[href];
  return getDistrictLock(unlockDay ?? null, accountAgeDays);
}

export function formatUnlocksIn(daysRemaining: number): string {
  return daysRemaining === 1 ? "Unlocks in 1 day" : `Unlocks in ${daysRemaining} days`;
}
