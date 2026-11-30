/**
 * University course effects. Pure helpers; the routes look up the pilot's
 * StudyProgress points and pass them in.
 *
 * Every bonus scales linearly with points, from 0 at 0 points to the cap at
 * mastery (1,000 points). Caps are deliberately small:
 *
 *   asteroid_mining  +10% ore per asteroid mining shift   (/api/game/mining)
 *   void_fishing     catch roll shifted 10% toward rarer   (/api/game/fishing)
 *   smelting         +10% credits per ore at the refinery  (/api/game/refinery)
 *   xenobiology      +10% XP from expeditions              (/api/game/exploration)
 *
 * Every other course is "Coming soon" and cannot be studied.
 */

export const COURSE_MASTERY_POINTS = 1000;

/** OWNER REVIEW: bonus at mastery, as a fraction. Keep each at or below 0.15. */
export const COURSE_EFFECT_MAX = {
  asteroid_mining: 0.1,
  void_fishing: 0.1,
  smelting: 0.1,
  xenobiology: 0.1,
} as const;

export type ActiveCourseSlug = keyof typeof COURSE_EFFECT_MAX;

export const ACTIVE_COURSE_SLUGS = Object.keys(COURSE_EFFECT_MAX) as ActiveCourseSlug[];

export function isCourseActive(slug: string): slug is ActiveCourseSlug {
  return Object.prototype.hasOwnProperty.call(COURSE_EFFECT_MAX, slug);
}

/** Bonus fraction for a course at the given points (0 for unwired courses). */
export function courseBonus(slug: string, points: number): number {
  if (!isCourseActive(slug)) return 0;
  const progress = Math.min(1, Math.max(0, points / COURSE_MASTERY_POINTS));
  return COURSE_EFFECT_MAX[slug] * progress;
}

/**
 * Asteroid Mining: extra ore. Yields are small integers, so the fractional
 * part of the bonus is paid with that probability (expected value is exact).
 */
export function mineOreYield(baseOre: number, points: number, random: () => number = Math.random): number {
  const extra = baseOre * courseBonus("asteroid_mining", points);
  const whole = Math.floor(extra);
  const fraction = extra - whole;
  return baseOre + whole + (fraction > 0 && random() < fraction ? 1 : 0);
}

/** Void Fishing: the catch table is read low-is-rare, so scale the roll down. */
export function adjustCatchRoll(roll: number, points: number): number {
  return roll * (1 - courseBonus("void_fishing", points));
}

/** Ore Smelting: refinery payout for `ore` units, rounded down. */
export function refineryCredits(ore: number, creditsPerOre: number, points: number): number {
  return Math.floor(ore * creditsPerOre * (1 + courseBonus("smelting", points)));
}

/** Xenobiology: expedition XP, rounded down. */
export function explorationXp(baseXp: number, points: number): number {
  return Math.floor(baseXp * (1 + courseBonus("xenobiology", points)));
}
