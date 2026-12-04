import { GAME_CONSTANTS, computeGymEnergy } from "./constants";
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

/**
 * Projected gain from training one stat every day for `days` HKT days,
 * spending the whole energy bar on it each day (streak 0 on day 1, +1 per
 * consecutive day). Pins the "two weeks of gym is about one gear tier"
 * balance target (docs/balance.md).
 */
export function projectDailyTraining(
  option: { cost: number; gain: number },
  days: number,
  endurance: number = GAME_CONSTANTS.STARTING_ENDURANCE
): { sessions: number; totalGain: number } {
  let sessions = 0;
  let totalGain = 0;
  for (let streak = 0; streak < days; streak++) {
    const { max } = computeGymEnergy(endurance, streak);
    const today = Math.floor(max / option.cost);
    sessions += today;
    totalGain += today * option.gain * (1 + streak * GAME_CONSTANTS.GYM_STREAK_BONUS_PER_DAY);
  }
  return { sessions, totalGain };
}

/** Hours until the next refill (the next midnight HKT). */
export function hoursUntilGymReset(now: Date = new Date()): number {
  const elapsedToday = (now.getTime() - hktDayStart(now).getTime()) / MS_PER_HOUR;
  return HOURS_PER_DAY - elapsedToday;
}
