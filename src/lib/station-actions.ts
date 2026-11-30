import { PATROL_HULL_BALANCE, SCAN_BALANCE } from "@/lib/balance";
import type { Rng } from "@/lib/secure-random";

/** Fuel a scan burns: 1 with probability FUEL_BURN_CHANCE, else 0. */
export function scanFuelCost(rng: Rng): number {
  return rng() < SCAN_BALANCE.FUEL_BURN_CHANCE ? 1 : 0;
}

/** True when the hull is too damaged to fly a patrol. */
export function isHullTooLowToPatrol(hull: number): boolean {
  return hull < PATROL_HULL_BALANCE.MIN_HULL;
}

/**
 * Share of the full patrol reward a ship earns at this hull: 1 at or above
 * FULL_REWARD_HULL, falling linearly to MIN_REWARD_MULTIPLIER at MIN_HULL.
 */
export function patrolRewardMultiplier(hull: number): number {
  const { MIN_HULL, FULL_REWARD_HULL, MIN_REWARD_MULTIPLIER } = PATROL_HULL_BALANCE;
  if (hull >= FULL_REWARD_HULL) return 1;
  if (hull <= MIN_HULL) return MIN_REWARD_MULTIPLIER;
  const t = (hull - MIN_HULL) / (FULL_REWARD_HULL - MIN_HULL);
  return MIN_REWARD_MULTIPLIER + t * (1 - MIN_REWARD_MULTIPLIER);
}
