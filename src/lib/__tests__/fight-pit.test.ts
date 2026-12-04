import { describe, expect, it } from "vitest";
import { FIGHT_PIT_BALANCE } from "@/lib/balance";
import { simulateWinChance } from "@/lib/battle-engine";
import { GAME_CONSTANTS } from "@/lib/constants";
import { pickPitOpponentLevel, pitEntryFee, pitFighterName, pitOpponent, pitPurse, referencePilot } from "@/lib/fight-pit";
import type { Rng } from "@/lib/secure-random";

/** Seeded PRNG (mulberry32) so the odds checks are deterministic. */
function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("fight pit entry fee", () => {
  it("costs a new pilot at most 10% of the starting credits", () => {
    expect(pitEntryFee(1)).toBe(25);
    expect(pitEntryFee(1)).toBeLessThanOrEqual(GAME_CONSTANTS.STARTING_CREDITS * 0.1);
  });

  it("scales with level", () => {
    expect(pitEntryFee(10)).toBe(115);
    expect(pitEntryFee(30)).toBe(315);
  });
});

describe("fight pit opponents", () => {
  it("are drawn from pilot level -2 to +2, never below level 1", () => {
    expect(pickPitOpponentLevel(10, () => 0)).toBe(8);
    expect(pickPitOpponentLevel(10, () => 0.5)).toBe(10);
    expect(pickPitOpponentLevel(10, () => 0.999999)).toBe(12);
    expect(pickPitOpponentLevel(1, () => 0)).toBe(1);
  });

  it("are a typical pilot of their level with a pit name", () => {
    const opponent = pitOpponent(12);
    expect(opponent.callsign).toBe("Pit Veteran");
    expect(opponent.level).toBe(12);
    expect(opponent.lifeForce).toBe(60);
    expect(pitFighterName(1)).toBe("Scrapyard Berserker");
    expect(pitFighterName(40)).toBe("The Reaper");
  });

  it("pays a purse that scales with the opponent's level", () => {
    expect(pitPurse(10)).toBe(FIGHT_PIT_BALANCE.PURSE_PER_LEVEL * 10);
  });
});

describe("referencePilot", () => {
  it("is a fresh pilot at level 1 (starting stats, starter gear)", () => {
    expect(referencePilot(1)).toMatchObject({
      level: 1,
      lifeForce: 15,
      strength: GAME_CONSTANTS.STARTING_STRENGTH,
      speed: GAME_CONSTANTS.STARTING_SPEED,
      confidence: GAME_CONSTANTS.STARTING_CONFIDENCE,
    });
    expect(referencePilot(1).inventory.map((i) => i.bonusAmt)).toEqual([3, 3]);
  });

  it("carries the best vendor gear for the level", () => {
    expect(referencePilot(10).inventory.map((i) => i.bonusAmt)).toEqual([22, 22]);
  });
});

describe("fight pit is winnable for a new pilot", () => {
  it("a fresh level-1 pilot wins a fair share of pit fights across the opponent range", () => {
    const rng = mulberry32(7);
    const newPilot = referencePilot(1, "Rookie");
    // The five offsets -2..+2 are equally likely; below level 1 clamps to 1.
    const offsets = [0, 0.2, 0.4, 0.6, 0.8].map((roll) => pickPitOpponentLevel(1, () => roll + 0.1));
    expect(offsets).toEqual([1, 1, 1, 2, 3]);
    const odds = offsets.map(
      (level) => simulateWinChance(newPilot, pitOpponent(level), undefined, undefined, 2_000, rng).winPct
    );
    const average = odds.reduce((sum, pct) => sum + pct, 0) / odds.length;
    expect(odds[0]).toBeGreaterThanOrEqual(45);
    expect(average).toBeGreaterThan(25);
  });
});
