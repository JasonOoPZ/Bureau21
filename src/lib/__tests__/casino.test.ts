import { describe, expect, it } from "vitest";
import {
  casinoBetSchema,
  creditsHeadroom,
  playCoinFlip,
  playDice,
  playSlots,
  underbellyDice,
} from "@/lib/casino";
import { INT32_MAX } from "@/lib/casino-crash";

/** An rng that replays a fixed sequence. */
const seq = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};

describe("casinoBetSchema", () => {
  it("accepts a valid slots bet", () => {
    expect(casinoBetSchema.safeParse({ game: "slots", bet: 10 }).success).toBe(true);
  });

  it("requires a matching choice for dice and coinflip", () => {
    expect(casinoBetSchema.safeParse({ game: "dice", bet: 10 }).success).toBe(false);
    expect(casinoBetSchema.safeParse({ game: "dice", bet: 10, choice: "heads" }).success).toBe(false);
    expect(casinoBetSchema.safeParse({ game: "dice", bet: 10, choice: "seven" }).success).toBe(true);
    expect(casinoBetSchema.safeParse({ game: "coinflip", bet: 10, choice: "tails" }).success).toBe(true);
  });

  it("rejects fractional, tiny, huge and non-numeric bets", () => {
    for (const bet of [9, 10.5, 1_000_001, "100", null]) {
      expect(casinoBetSchema.safeParse({ game: "slots", bet }).success).toBe(false);
    }
  });

  it("rejects unknown games", () => {
    expect(casinoBetSchema.safeParse({ game: "roulette", bet: 10 }).success).toBe(false);
  });
});

describe("creditsHeadroom", () => {
  it("pays the full amount when it fits in an Int32", () => {
    expect(creditsHeadroom(1_000, 500)).toBe(500);
  });

  it("caps the payout so the balance never passes INT32_MAX", () => {
    expect(creditsHeadroom(INT32_MAX - 10, 50_000_000)).toBe(10);
    expect(creditsHeadroom(INT32_MAX, 1)).toBe(0);
  });

  it("never returns a negative amount", () => {
    expect(creditsHeadroom(100, -5)).toBe(0);
  });
});

describe("casino games with an injected rng", () => {
  it("slots: three of the rarest symbol is the 50x jackpot", () => {
    const result = playSlots(100, () => 0);
    expect(result.reels).toEqual(["🎰", "🎰", "🎰"]);
    expect(result.payout).toBe(5_000);
  });

  it("dice: the shown dice are the dice that decided the bet", () => {
    // 0.5 -> 4, 0.5 -> 4: total 8 wins "over"
    const result = playDice(100, "over", seq(0.5, 0.5));
    expect(result.dice).toEqual([4, 4]);
    expect(result.total).toBe(8);
    expect(result.payout).toBe(190);
  });

  it("coinflip: pays 1.95x on a matching call", () => {
    expect(playCoinFlip(100, "heads", () => 0.1).payout).toBe(195);
    expect(playCoinFlip(100, "heads", () => 0.9).payout).toBe(0);
  });
});

describe("underbellyDice", () => {
  it("always shows 8 or more on a win and 7 or less on a loss", () => {
    for (let i = 0; i < 500; i++) {
      const win = underbellyDice(true);
      const loss = underbellyDice(false);
      expect(win[0] + win[1]).toBeGreaterThanOrEqual(8);
      expect(loss[0] + loss[1]).toBeLessThanOrEqual(7);
      for (const die of [...win, ...loss]) {
        expect(die).toBeGreaterThanOrEqual(1);
        expect(die).toBeLessThanOrEqual(6);
      }
    }
  });

  it("is driven by the injected rng", () => {
    expect(underbellyDice(true, () => 0)).toEqual([2, 6]);
    expect(underbellyDice(false, () => 0)).toEqual([1, 1]);
  });
});
