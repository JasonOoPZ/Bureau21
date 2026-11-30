/**
 * BALANCE KNOBS — every tunable number from the balance pass lives here.
 *
 * Pure data, no imports from server code, so client components, routes and
 * tests can all read the same values. docs/balance.md explains each number
 * (before/after, the target economy and the simulation that tuned combat).
 * Change a number here and re-run `npx vitest run` — the edge and simulation
 * tests will say if it left its intended band.
 */

/* ── 1. Station actions (src/app/api/game/action/route.ts) ─────────────── */

export const SCAN_BALANCE = {
  /**
   * Fuel is an integer and the tank holds 10 (FUEL_CAP), so a scan burns 1
   * fuel with this probability: on average 1 / 0.4 = 25 scans per full tank.
   * Sustained, fuel regen (1 per 30s) allows ~5 scans/minute instead of 30.
   */
  FUEL_BURN_CHANCE: 0.4,
  /** Fuel the tank must hold to scan at all. */
  MIN_FUEL: 1,
} as const;

export const PATROL_HULL_BALANCE = {
  /** Patrol is refused below this hull. */
  MIN_HULL: 20,
  /** At or above this hull a patrol pays full credits and XP. */
  FULL_REWARD_HULL: 60,
  /** Reward multiplier at MIN_HULL; linear from here up to 1.0 at FULL_REWARD_HULL. */
  MIN_REWARD_MULTIPLIER: 0.4,
} as const;

/* ── 2. Combat simulator (src/app/api/game/battle/simulator/route.ts) ─── */

export const SIMULATOR_BALANCE = {
  /** Credits per session = level x this (was 405). */
  CREDIT_MULTIPLIER: 30,
  /** XP per session = level x this. */
  XP_MULTIPLIER: 6,
  /** Level gamble: 1 in this many rolls wins a level. */
  LEVEL_CHANCE: 100,
  /** Level gamble needs XP >= this share of the current level's requirement. */
  LEVEL_GAMBLE_MIN_XP_RATIO: 0.5,
} as const;

/* ── 3. Casino payouts (src/lib/casino.ts, casino-crash.ts, underbelly) ─ */

/**
 * Multipliers are the total return (stake included) and must have at most
 * 2 decimals (payouts are computed in integer hundredths). Blackjack keeps
 * its standard Vegas rules and 3:2 payout; its edge depends on play (~0.6%
 * with perfect basic strategy), so it is the one game outside the band.
 */
export const CASINO_PAYOUTS = {
  /** Dice over 7 / under 7 (15 of 36 rolls win). EV 0.9583, edge 4.17%. */
  DICE_OVER_UNDER: 2.3,
  /** Dice exactly 7 (6 of 36 rolls win). EV 0.9583, edge 4.17%. */
  DICE_SEVEN: 5.75,
  /** Coin flip (1 in 2). EV 0.96, edge 4%. */
  COINFLIP: 1.92,
  /** Slots: any two reels matching. Slots EV 0.9476, edge 5.24% overall. */
  SLOTS_PAIR: 1.4,
  /** Slots: three of a kind, by symbol (rarest first). */
  SLOTS_TRIPLE: { "🎰": 75, "💎": 30, "⚡": 15, "🔥": 6, "💀": 4, "🪙": 2 } as Record<string, number>,
  /** Underbelly back-room dice: win chance and payout. EV 0.954, edge 4.6%. */
  UNDERBELLY_WIN_CHANCE: 0.45,
  UNDERBELLY_MULTIPLIER: 2.12,
  /** Void Runner (crash): P(crash >= m) = (1 - edge) / m, so every cash-out target returns 97%. */
  CRASH_HOUSE_EDGE: 0.03,
} as const;

/** Every wager game must keep its house edge inside this band (tests enforce it). */
export const CASINO_EDGE_BAND = { MIN: 0.03, MAX: 0.06 } as const;

/* ── 4/5. PvP combat (src/lib/battle-engine.ts) ─────────────────────────── */

/**
 * Tuned with the seeded simulation (balance-simulation.test.ts) for: equal
 * levels ~50% in 5-10 rounds, +1 level ~75-85% on average, +3 levels 95%+.
 * Luck (crits, dodges, variance) keeps small gaps winnable; the level edge
 * keeps big gaps decisive at high levels, where gear steps are small.
 */
export const PVP_COMBAT = {
  /**
   * Damage per hit = DAMAGE_SCALE x ATK x ATK / (ATK + DEF) x variance x level edge.
   * i.e. ATK x K / (K + DEF) with K = the striker's own ATK, so the formula
   * scales with level: evenly matched pilots hit for 0.3 x ATK / 2.
   */
  DAMAGE_SCALE: 0.3,
  /** Variance: damage is multiplied by a uniform factor in [1 - V, 1 + V]. */
  DAMAGE_VARIANCE: 0.6,
  MIN_DAMAGE: 1,
  /**
   * What a level is worth in combat beyond its stats: +8% damage per level
   * the striker is above the target (-8% per level below), capped at 30%.
   */
  LEVEL_EDGE_PER_LEVEL: 0.08,
  /** Cap on the level edge either way. */
  LEVEL_EDGE_MAX: 0.3,
  MAX_ROUNDS: 20,
  BASE_CRIT_CHANCE: 0.25,
  /** Extra crit chance at full confidence (scales with confidence / cap). */
  CONFIDENCE_CRIT_MAX: 0.08,
  CRIT_MULTIPLIER: 3,
  /** Dodge chance = DODGE_PER_SPEED_RATIO x (defender speed / striker speed), capped. */
  DODGE_PER_SPEED_RATIO: 0.25,
  DODGE_MAX: 0.4,
  /** Each point of panic adds this to the chance of TAKING a critical hit. */
  PANIC_CRIT_PER_POINT: 0.015,
  /** Ceiling on the crit chance panic can add. */
  PANIC_CRIT_MAX: 0.15,
} as const;

export const PANIC_BALANCE = {
  /** Panic never rises above this (panic x 0.015 = +15% crits taken at the cap). */
  MAX: 10,
  /** Panic gained by the loser of a PvP or Fight Pit fight. */
  PER_LOSS: 0.25,
} as const;

/* ── 5. Gym (src/app/api/game/gym/route.ts) ─────────────────────────────── */

/**
 * Gains are 3x the old values (panic control 15x). Two weeks of daily
 * strength training from a fresh streak is 52 sessions x 0.9 x streak bonus
 * = +53.4 strength, i.e. about +27 ATK and +27 DEF at a 50/50 split: one
 * clearance tier of gear (GRAY to GREEN vendor average is +25.5 per slot).
 * Pinned by gym.test.ts; the math is in docs/balance.md.
 */
export const GYM_TRAINING = {
  strength: { cost: 8, gain: 0.9, label: "Strength" },
  speed: { cost: 8, gain: 0.9, label: "Speed" },
  endurance: { cost: 5, gain: 0.06, label: "Endurance" },
  /** Panic is bad: this lowers it (floored at 0). */
  panic_control: { cost: 10, gain: -0.75, label: "Panic Control" },
} as const;

/* ── 6. Fight Pit (src/app/api/game/fight-pit/route.ts) ─────────────────── */

export const FIGHT_PIT_BALANCE = {
  MOTIVATION_COST: 15,
  /** Opponents are drawn from pilot level + [MIN_OFFSET, MAX_OFFSET], never below 1. */
  OPPONENT_LEVEL_MIN_OFFSET: -2,
  OPPONENT_LEVEL_MAX_OFFSET: 2,
  /** Entry fee = BASE + PER_LEVEL x pilot level (level 1: 25 = 8% of the 300 starting credits). */
  ENTRY_FEE_BASE: 15,
  ENTRY_FEE_PER_LEVEL: 10,
  /** A win refunds the fee and pays PURSE_PER_LEVEL x opponent level. */
  PURSE_PER_LEVEL: 30,
  WIN_XP_PER_LEVEL: 15,
  LOSS_XP_PER_LEVEL: 3,
  MIN_LIFE_FORCE: 5,
  /** Fights simulated to estimate the win odds shown to the pilot. */
  ODDS_SIMULATIONS: 200,
} as const;

/**
 * The build a typical pilot has at a level: used for Fight Pit opponents and
 * the balance simulation. Of the 8 stat points per level: 3 strength, 1 speed,
 * 1 confidence (the rest go to HP / endurance, which a fight at full natural
 * LF does not see). Gear is the best vendor weapon and armor for the level.
 */
export const REFERENCE_BUILD = {
  STRENGTH_PER_LEVEL: 3,
  SPEED_PER_LEVEL: 1,
  CONFIDENCE_PER_LEVEL: 1,
  ATK_SPLIT: 50,
} as const;

/* ── 8. Motivation activities: target 6-7 credits per motivation ──────── */

export interface WeightedOutcome {
  /** Probability of this outcome; a table's chances sum to 1. */
  chance: number;
}

export const SMUGGLER_BALANCE = {
  MOTIVATION_COST: 25,
  /** Fine when busted: FINE_RATIO of credits on hand, at most FINE_MAX. */
  FINE_RATIO: 0.1,
  FINE_MAX: 150,
  OUTCOMES: [
    { key: "busted", chance: 0.1, credits: 0 },
    { key: "close_call", chance: 0.15, credits: 50 },
    { key: "standard", chance: 0.3, credits: 125 },
    { key: "express", chance: 0.25, credits: 200 },
    { key: "vip", chance: 0.15, credits: 300 },
    { key: "jackpot", chance: 0.05, credits: 600 },
  ],
} as const;

export const FISHING_BALANCE = {
  MOTIVATION_COST: 10,
  /** Rarest first. */
  CATCHES: [
    { name: "Void Leviathan Fragment", rarity: "legendary", chance: 0.01, credits: 1200 },
    { name: "Prismatic Eel", rarity: "rare", chance: 0.04, credits: 400 },
    { name: "Nebula Jellyfish", rarity: "uncommon", chance: 0.07, credits: 200 },
    { name: "Astral Carp", rarity: "common", chance: 0.13, credits: 100 },
    { name: "Drift Minnow", rarity: "common", chance: 0.2, credits: 40 },
    { name: "Space Plankton", rarity: "junk", chance: 0.25, credits: 15 },
    { name: "Nothing", rarity: "miss", chance: 0.3, credits: 0 },
  ],
} as const;

export const MINING_BALANCE = {
  MOTIVATION_COST: 15,
  /** Ore per dig: uniform in [MIN, MAX], plus a find bonus. Ore sells for 3 cr at the refinery. */
  ORE_MIN: 1,
  ORE_MAX: 5,
  /**
   * Mining also pays an assay contract in credits, uniform in [MIN, MAX] plus
   * a find bonus. Paid in credits rather than more ore so Fabrication (which
   * spends ore) is not flooded.
   */
  CONTRACT_CREDITS_MIN: 60,
  CONTRACT_CREDITS_MAX: 90,
  FINDS: [
    { key: "rare_vein", chance: 0.02, ore: 50, credits: 250, text: "Struck a rare vein!" },
    { key: "rich_deposit", chance: 0.08, ore: 10, credits: 60, text: "Rich deposit!" },
    { key: "fragments", chance: 0.1, ore: 0, credits: 0, text: "Found some crystalline fragments." },
    { key: "standard", chance: 0.8, ore: 0, credits: 0, text: "Standard extraction." },
  ],
} as const;

export const EXPLORATION_BALANCE = {
  MOTIVATION_COST: 20,
  FUEL_COST: 5,
  EVENTS: [
    { key: "legendary", chance: 0.03, credits: 1500, xp: 100, ore: 20, herbs: 0 },
    { key: "rare", chance: 0.07, credits: 600, xp: 50, ore: 0, herbs: 0 },
    { key: "uncommon", chance: 0.1, credits: 0, xp: 25, ore: 15, herbs: 0 },
    { key: "common_route", chance: 0.15, credits: 225, xp: 30, ore: 0, herbs: 0 },
    { key: "common_flora", chance: 0.15, credits: 0, xp: 15, ore: 0, herbs: 5 },
    { key: "empty", chance: 0.2, credits: 0, xp: 10, ore: 0, herbs: 0 },
    { key: "miss", chance: 0.3, credits: 0, xp: 5, ore: 0, herbs: 0 },
  ],
} as const;

/** Refinery price, used to value ore in the parity math. */
export const CREDITS_PER_ORE = 3;

/**
 * Pick an outcome from a table whose chances sum to 1, using one uniform
 * roll in [0, 1). Falls back to the last entry for rounding slack.
 */
export function pickWeighted<T extends WeightedOutcome>(table: readonly T[], roll: number): T {
  let cumulative = 0;
  for (const entry of table) {
    cumulative += entry.chance;
    if (roll < cumulative) return entry;
  }
  return table[table.length - 1];
}
