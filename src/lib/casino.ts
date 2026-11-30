import { z } from "zod";
import { CASINO_PAYOUTS } from "./balance";
import { INT32_MAX, payoutFor } from "./casino-crash";
import { securePick, secureRandom, type Rng } from "./secure-random";

/**
 * Pure game math for the quick casino games (slots, dice, coin flip) and the
 * Underbelly dice. Payout multipliers come from CASINO_PAYOUTS (balance.ts);
 * every game's house edge is 3-6% (casino-edge.test.ts enumerates them).
 * Randomness is the CSPRNG, injectable for tests.
 */

export const CASINO_MIN_BET = 10;
export const CASINO_MAX_BET = 1_000_000;

const betField = z.number().int().min(CASINO_MIN_BET).max(CASINO_MAX_BET);

export const casinoBetSchema = z.discriminatedUnion("game", [
  z.object({ game: z.literal("slots"), bet: betField }),
  z.object({ game: z.literal("dice"), bet: betField, choice: z.enum(["over", "under", "seven"]) }),
  z.object({ game: z.literal("coinflip"), bet: betField, choice: z.enum(["heads", "tails"]) }),
]);

export type CasinoBet = z.infer<typeof casinoBetSchema>;

export interface CasinoResult {
  payout: number;
  label: string;
  [key: string]: unknown;
}

/**
 * How much of `gain` can be added to `balance` without passing INT32_MAX
 * (`credits` is a Postgres Int column). Never negative.
 */
export function creditsHeadroom(balance: number, gain: number): number {
  return Math.max(0, Math.min(gain, INT32_MAX - balance));
}

// ─── Slot Machine ────────────────────────────────────────────────────────────

export const SLOT_SYMBOLS = ["🎰", "💎", "⚡", "🔥", "💀", "🪙"];
export const SLOT_WEIGHTS = [1, 3, 5, 8, 10, 15];
const SLOT_JACKPOTS = CASINO_PAYOUTS.SLOTS_TRIPLE;
const SLOT_PAIR = CASINO_PAYOUTS.SLOTS_PAIR;

function weightedPick(symbols: string[], weights: number[], rng: Rng): string {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < symbols.length; i++) {
    r -= weights[i];
    if (r <= 0) return symbols[i];
  }
  return symbols[symbols.length - 1];
}

export function playSlots(bet: number, rng: Rng = secureRandom) {
  const reels = [0, 1, 2].map(() => weightedPick(SLOT_SYMBOLS, SLOT_WEIGHTS, rng));
  const [a, b, c] = reels;
  if (a === b && b === c) {
    const mult = SLOT_JACKPOTS[a];
    return { reels, payout: payoutFor(bet, mult), label: `JACKPOT! ${a}${b}${c} — ${mult}x` };
  }
  if (a === b || b === c || a === c) {
    return { reels, payout: payoutFor(bet, SLOT_PAIR), label: `Partial match — ${SLOT_PAIR}x` };
  }
  return { reels, payout: 0, label: "No match" };
}

// ─── Dice ─────────────────────────────────────────────────────────────────────

function rollDie(rng: Rng): number {
  return Math.min(6, Math.floor(rng() * 6) + 1);
}

export function playDice(bet: number, choice: "over" | "under" | "seven", rng: Rng = secureRandom) {
  const d1 = rollDie(rng);
  const d2 = rollDie(rng);
  const total = d1 + d2;

  if (choice === "seven") {
    const won = total === 7;
    return { dice: [d1, d2], total, payout: won ? payoutFor(bet, CASINO_PAYOUTS.DICE_SEVEN) : 0, label: won ? `Exactly 7! — ${CASINO_PAYOUTS.DICE_SEVEN}x` : `Rolled ${total} — lose` };
  }
  if (choice === "over") {
    const won = total > 7;
    return { dice: [d1, d2], total, payout: won ? payoutFor(bet, CASINO_PAYOUTS.DICE_OVER_UNDER) : 0, label: won ? `Over 7 (${total}) — ${CASINO_PAYOUTS.DICE_OVER_UNDER}x` : `Rolled ${total} — lose` };
  }
  const won = total < 7;
  return { dice: [d1, d2], total, payout: won ? payoutFor(bet, CASINO_PAYOUTS.DICE_OVER_UNDER) : 0, label: won ? `Under 7 (${total}) — ${CASINO_PAYOUTS.DICE_OVER_UNDER}x` : `Rolled ${total} — lose` };
}

// ─── Coin Flip ────────────────────────────────────────────────────────────────

export function playCoinFlip(bet: number, choice: "heads" | "tails", rng: Rng = secureRandom) {
  const result = rng() < 0.5 ? "heads" : "tails";
  const won = result === choice;
  return { result, payout: won ? payoutFor(bet, CASINO_PAYOUTS.COINFLIP) : 0, label: won ? `${result.toUpperCase()} — ${CASINO_PAYOUTS.COINFLIP}x` : `${result.toUpperCase()} — lose` };
}

export function playCasinoGame(input: CasinoBet, rng: Rng = secureRandom): CasinoResult {
  switch (input.game) {
    case "slots":
      return playSlots(input.bet, rng);
    case "dice":
      return playDice(input.bet, input.choice, rng);
    case "coinflip":
      return playCoinFlip(input.bet, input.choice, rng);
  }
}

// ─── Underbelly ──────────────────────────────────────────────────────────────

/**
 * Settle an Underbelly bet: win with UNDERBELLY_WIN_CHANCE, paid at
 * UNDERBELLY_MULTIPLIER (total return, stake included).
 */
export function playUnderbelly(bet: number, rng: Rng = secureRandom): { won: boolean; payout: number; creditDelta: number } {
  const won = rng() < CASINO_PAYOUTS.UNDERBELLY_WIN_CHANCE;
  const payout = won ? payoutFor(bet, CASINO_PAYOUTS.UNDERBELLY_MULTIPLIER) : 0;
  return { won, payout, creditDelta: payout - bet };
}

// ─── Underbelly dice display ─────────────────────────────────────────────────

/** Underbelly shows a winning roll as 8+ and a losing roll as 7 or less. */
export const UNDERBELLY_WIN_MIN_TOTAL = 8;

const ALL_DICE_PAIRS: ReadonlyArray<readonly [number, number]> = Array.from({ length: 36 }, (_, i) => [
  Math.floor(i / 6) + 1,
  (i % 6) + 1,
] as const);
const WINNING_PAIRS = ALL_DICE_PAIRS.filter(([a, b]) => a + b >= UNDERBELLY_WIN_MIN_TOTAL);
const LOSING_PAIRS = ALL_DICE_PAIRS.filter(([a, b]) => a + b < UNDERBELLY_WIN_MIN_TOTAL);

/**
 * Dice faces to display for an already-decided Underbelly outcome, so the
 * dice always agree with the result (a win is never shown as snake eyes).
 */
export function underbellyDice(won: boolean, rng: Rng = secureRandom): [number, number] {
  const [a, b] = securePick(won ? WINNING_PAIRS : LOSING_PAIRS, rng);
  return [a, b];
}
