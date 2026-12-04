import { computeGymEnergy } from "./constants";
import { hktDayNumber, hktDayStart } from "./hkt";

const MS_PER_HOUR = 60 * 60 * 1000;
const HOURS_PER_DAY = 24;

export interface GymEnergyState {
  gymEnergy: number;
  lastGymEnergyAt: Date;
  endurance: number;
  gymStreak: number;
}

/**
 * Current gym energy. It refills to max once per HKT calendar day, at
 * midnight HKT like every other daily mechanic, so visiting the gym never
 * moves the refill time.
 */
export function resolveGymEnergy(pilot: GymEnergyState, now: Date = new Date()): { energy: number; didReset: boolean } {
  const { max } = computeGymEnergy(pilot.endurance, pilot.gymStreak);
  if (hktDayNumber(now) > hktDayNumber(pilot.lastGymEnergyAt)) {
    return { energy: max, didReset: true };
  }
  return { energy: Math.min(pilot.gymEnergy, max), didReset: false };
}

/** Hours until the next refill (the next midnight HKT). */
export function hoursUntilGymReset(now: Date = new Date()): number {
  const elapsedToday = (now.getTime() - hktDayStart(now).getTime()) / MS_PER_HOUR;
  return HOURS_PER_DAY - elapsedToday;
}
