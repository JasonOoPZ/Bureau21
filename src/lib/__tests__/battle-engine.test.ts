import { afterEach, describe, expect, it, vi } from "vitest";
import {
  baseDamage,
  dodgeChance,
  levelDamageMultiplier,
  panicCritChance,
  panicGainOnLoss,
  resolvePvpBattle,
  simulateWinChance,
  type PvpPilotInput,
} from "@/lib/battle-engine";
import type { HeroBonuses } from "@/lib/hero-data";
import type { Rng } from "@/lib/secure-random";

/**
 * Randomness, in draw order:
 *   0. only when speeds are equal: who strikes first (>= 0.5 -> attacker)
 *   per strike: 1. dodge (r < dodgeChance), 2. variance (0.5 -> x1.0),
 *               3. crit (r < crit chance)
 * A constant 0.5 is the neutral roll: attacker first, no dodge, no variance, no crit.
 * Neutral damage = round(0.3 x ATK x ATK / (ATK + DEF)), at least 1 (same-level
 * fighters, so no level edge).
 */
const NEUTRAL = 0.5;

function pilot(overrides: Partial<PvpPilotInput> = {}): PvpPilotInput {
  return {
    callsign: "Pilot",
    level: 1,
    lifeForce: 15,
    strength: 20, // 50/50 split -> ATK 10, DEF 10; neutral hit on a peer = 2
    speed: 5,
    confidence: 5,
    atkSplit: 50,
    inventory: [],
    ...overrides,
  };
}

/** ATK 180, DEF 20 (90% split): a neutral hit on DEF 10 deals 51, one-shotting 15 LF. */
function glassCannon(overrides: Partial<PvpPilotInput> = {}): PvpPilotInput {
  return pilot({ callsign: "Cannon", strength: 200, atkSplit: 90, ...overrides });
}

function heroBonuses(overrides: Partial<HeroBonuses> = {}): HeroBonuses {
  return { atkPct: 0, defPct: 0, speedFlat: 0, maxLfPct: 0, confidenceFlat: 0, xpPct: 0, ...overrides };
}

function fixRandom(value: number) {
  vi.spyOn(Math, "random").mockReturnValue(value);
}

/** Returns the given rolls in order, then repeats the last one. */
function seq(...values: number[]): Rng {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("baseDamage (ratio formula)", () => {
  it("is 0.3 x ATK x ATK / (ATK + DEF)", () => {
    expect(baseDamage(10, 10)).toBeCloseTo(1.5, 10);
    expect(baseDamage(180, 10)).toBeCloseTo(51.16, 2);
  });

  it("scales with level: evenly matched pilots always hit for 15% of ATK", () => {
    expect(baseDamage(37, 37)).toBeCloseTo(5.55, 10);
    expect(baseDamage(370, 370)).toBeCloseTo(55.5, 10);
  });

  it("is 0 with no ATK and never negative", () => {
    expect(baseDamage(0, 50)).toBe(0);
    expect(baseDamage(0, 0)).toBe(0);
    expect(baseDamage(-5, 10)).toBe(0);
  });
});

describe("levelDamageMultiplier", () => {
  it("adds 8% damage per level of lead and removes 8% per level behind, capped at 30%", () => {
    expect(levelDamageMultiplier(10, 10)).toBe(1);
    expect(levelDamageMultiplier(11, 10)).toBeCloseTo(1.08, 10);
    expect(levelDamageMultiplier(10, 13)).toBeCloseTo(0.76, 10);
    expect(levelDamageMultiplier(30, 10)).toBeCloseTo(1.3, 10);
    expect(levelDamageMultiplier(1, 50)).toBeCloseTo(0.7, 10);
  });

  it("applies to a strike between pilots of different levels", () => {
    fixRandom(NEUTRAL);

    // 0.3 x 180 x 180 / 190 = 51.2, x 1.16 for a 2-level lead = 59.4
    const outcome = resolvePvpBattle(glassCannon({ level: 3 }), pilot({ level: 1, lifeForce: 500 }));

    expect(outcome.rounds[0].damage).toBe(59);
  });
});

describe("resolvePvpBattle damage", () => {
  it("deals the ratio-formula damage with neutral rolls", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(glassCannon(), pilot({ callsign: "Target" }));

    expect(outcome.rounds[0]).toMatchObject({
      round: 1,
      attacker: "Cannon",
      defender: "Target",
      damage: 51,
      crit: false,
      defenderLfAfter: 0,
    });
  });

  it("evenly matched pilots chip a meaningful share, not 1 point", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(pilot({ callsign: "A" }), pilot({ callsign: "D" }));

    expect(outcome.rounds[0].damage).toBe(2);
  });

  it("deals at least 1 damage when DEF dwarfs ATK", () => {
    fixRandom(NEUTRAL);
    const attacker = pilot({ callsign: "Weak", strength: 2 }); // ATK 1
    const defender = pilot({ callsign: "Wall", strength: 200 }); // DEF 100

    const outcome = resolvePvpBattle(attacker, defender);

    expect(outcome.rounds[0].damage).toBe(1);
    expect(outcome.rounds[0].defenderLfAfter).toBe(14);
  });

  it("applies variance as a x0.4 to x1.6 multiplier", () => {
    const low = resolvePvpBattle(glassCannon(), pilot(), undefined, undefined, seq(NEUTRAL, 0.9, 0, 0.9));
    const high = resolvePvpBattle(glassCannon(), pilot(), undefined, undefined, seq(NEUTRAL, 0.9, 0.999999, 0.9));

    expect(low.rounds[0].damage).toBe(20); // 51.2 x 0.4
    expect(high.rounds[0].damage).toBe(82); // 51.2 x 1.6
  });

  it("triples damage on a crit, after variance is applied", () => {
    const outcome = resolvePvpBattle(glassCannon(), pilot(), undefined, undefined, seq(NEUTRAL, 0.9, NEUTRAL, 0));

    expect(outcome.rounds[0]).toMatchObject({ damage: 153, crit: true });
  });

  it("adds equipped weapon and armor bonuses, and ignores unequipped items", () => {
    fixRandom(NEUTRAL);
    const attacker = pilot({
      callsign: "Armed",
      inventory: [
        { type: "weapon", bonusType: "atk", bonusAmt: 5, equipped: true },
        { type: "weapon", bonusType: "atk", bonusAmt: 100, equipped: false },
      ],
    });
    const defender = pilot({
      callsign: "Plated",
      inventory: [{ type: "armor", bonusType: "def", bonusAmt: 2, equipped: true }],
    });

    const outcome = resolvePvpBattle(attacker, defender);

    // ATK 15 against DEF 12: 0.3 x 225 / 27 = 2.5, rounds to 3
    expect(outcome.rounds[0].damage).toBe(3);
  });

  it("applies hero ATK and DEF percentage bonuses", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(
      pilot({ callsign: "Buffed" }),
      pilot({ callsign: "Guarded" }),
      heroBonuses({ atkPct: 100 }), // ATK 10 -> 20
      heroBonuses({ defPct: 50 }) // DEF 10 -> 15
    );

    // 0.3 x 400 / 35 = 3.4
    expect(outcome.rounds[0].damage).toBe(3);
  });
});

describe("speed: dodging", () => {
  it("gives 25% dodge at equal speed, rising with the speed ratio, capped at 40%", () => {
    expect(dodgeChance(5, 5)).toBeCloseTo(0.25, 10);
    expect(dodgeChance(5, 6)).toBeCloseTo(0.3, 10);
    expect(dodgeChance(10, 5)).toBeCloseTo(0.125, 10);
    expect(dodgeChance(5, 50)).toBe(0.4);
    expect(dodgeChance(50, 5)).toBeCloseTo(0.025, 10);
  });

  it("never divides by a zero striker speed", () => {
    expect(dodgeChance(0, 1)).toBeCloseTo(0.25, 10);
  });

  it("a dodged strike deals no damage and is logged as a dodge", () => {
    const outcome = resolvePvpBattle(
      glassCannon(),
      pilot({ callsign: "Target" }),
      undefined,
      undefined,
      seq(NEUTRAL, 0, NEUTRAL, 0.9, 0.9)
    );

    expect(outcome.rounds[0]).toMatchObject({ damage: 0, dodged: true, defenderLfAfter: 15 });
    expect(outcome.logText).toContain("Target dodges Cannon's strike.");
  });
});

describe("panic: critical hits taken", () => {
  it("adds 1.5% crit chance taken per panic point, capped at +15%", () => {
    expect(panicCritChance(0)).toBe(0);
    expect(panicCritChance(4)).toBeCloseTo(0.06, 10);
    expect(panicCritChance(50)).toBeCloseTo(0.15, 10);
    expect(panicCritChance(-3)).toBe(0);
  });

  it("turns a near-miss crit roll into a crit against a panicked target", () => {
    // Crit roll 0.3: base 25% + 0.8% confidence misses; +15% from panic 10 hits.
    const rolls = () => seq(NEUTRAL, 0.9, NEUTRAL, 0.3);
    const calm = resolvePvpBattle(glassCannon(), pilot({ lifeForce: 500 }), undefined, undefined, rolls());
    const panicked = resolvePvpBattle(glassCannon(), pilot({ lifeForce: 500, panic: 10 }), undefined, undefined, rolls());

    expect(calm.rounds[0].crit).toBe(false);
    expect(panicked.rounds[0].crit).toBe(true);
  });

  it("raises panic by 0.25 per loss, never past 10", () => {
    expect(panicGainOnLoss(0)).toBe(0.25);
    expect(panicGainOnLoss(9.9)).toBeCloseTo(0.1, 10);
    expect(panicGainOnLoss(10)).toBe(0);
    expect(panicGainOnLoss(25)).toBe(0);
  });
});

describe("resolvePvpBattle turn order", () => {
  it("decides an exact speed tie with a coin flip", () => {
    const heads = resolvePvpBattle(pilot({ callsign: "A" }), pilot({ callsign: "D" }), undefined, undefined, seq(0.5, 0.9));
    const tails = resolvePvpBattle(pilot({ callsign: "A" }), pilot({ callsign: "D" }), undefined, undefined, seq(0.4, 0.9));

    expect(heads.rounds[0].attacker).toBe("A");
    expect(tails.rounds[0].attacker).toBe("D");
  });

  it("lets the defender strike first when the defender is faster", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(pilot({ callsign: "A" }), pilot({ callsign: "D", speed: 6 }));

    expect(outcome.rounds[0].attacker).toBe("D");
  });

  it("counts hero flat speed toward turn order", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(
      pilot({ callsign: "A" }),
      pilot({ callsign: "D" }),
      undefined,
      heroBonuses({ speedFlat: 1 })
    );

    expect(outcome.rounds[0].attacker).toBe("D");
  });

  it("ends the fight before the loser can strike back", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(glassCannon(), glassCannon({ callsign: "Slow", speed: 1 }));

    expect(outcome.totalRounds).toBe(1);
    expect(outcome.winner).toBe("attacker");
    expect(outcome.attackerLfAfter).toBe(15);
  });
});

describe("resolvePvpBattle life force", () => {
  it("floors the loser's reported life force at 1 instead of 0", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(glassCannon(), pilot());

    expect(outcome.winner).toBe("attacker");
    expect(outcome.defenderLfAfter).toBe(1);
  });

  it("floors the attacker's life force at 1 when the attacker loses", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(pilot({ speed: 1 }), glassCannon());

    expect(outcome.winner).toBe("defender");
    expect(outcome.attackerLfAfter).toBe(1);
  });

  it("does not clamp starting life force above the level max (allocated HP is kept)", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(pilot(), pilot({ lifeForce: 999 }));

    // Level 1 max is 15, but the pilot fights with all 999; the first hit of 2 leaves 997.
    expect(outcome.rounds[0].defenderLfAfter).toBe(997);
  });

  it("multiplies starting life force by a hero max LF bonus", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(
      pilot(),
      pilot({ lifeForce: 15 }),
      undefined,
      heroBonuses({ maxLfPct: 100 }) // 15 -> 30
    );

    expect(outcome.rounds[0].defenderLfAfter).toBe(28);
  });

  it("spends hero bonus life force first and never returns more than the pilot brought", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(
      pilot(),
      pilot({ lifeForce: 15 }),
      undefined,
      heroBonuses({ maxLfPct: 300 }) // 15 -> 60
    );

    // The attacker (15 LF, 2 per hit) falls in round 8 after landing 8 hits:
    // 60 - 16 = 44 left, capped at the 15 the defender brought.
    expect(outcome.winner).toBe("defender");
    expect(outcome.defenderLfAfter).toBe(15);
  });
});

describe("resolvePvpBattle round limit", () => {
  // ATK 1 / DEF 1 on both sides: every strike deals the minimum 1 and nobody dies.
  const turtle = (overrides: Partial<PvpPilotInput>) =>
    pilot({ level: 10, lifeForce: 50, strength: 2, ...overrides });

  it("stops after 20 rounds (40 strikes) when nobody is knocked out", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(turtle({ callsign: "A" }), turtle({ callsign: "D" }));

    expect(outcome.totalRounds).toBe(40);
    expect(outcome.rounds.at(-1)?.round).toBe(20);
    expect(outcome.attackerLfAfter).toBe(30);
    expect(outcome.defenderLfAfter).toBe(30);
  });

  it("awards an exact tie in life force share to the defender", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(turtle({ callsign: "A" }), turtle({ callsign: "D" }));

    expect(outcome.winner).toBe("defender");
  });

  it("awards a timed-out fight to the attacker when its share of LF left is larger", () => {
    fixRandom(NEUTRAL);

    // 31/51 = 60.8% left against 30/50 = 60%.
    const outcome = resolvePvpBattle(turtle({ callsign: "A", lifeForce: 51 }), turtle({ callsign: "D" }));

    expect(outcome.winner).toBe("attacker");
  });

  it("decides a timeout by share of LF left, not raw LF", () => {
    fixRandom(NEUTRAL);

    // A: 100 LF, takes 4 per hit -> 20 left (20%). D: 30 LF, takes 1 per hit -> 10 left (33%).
    const outcome = resolvePvpBattle(
      turtle({ callsign: "A", lifeForce: 100 }),
      turtle({ callsign: "D", lifeForce: 30, strength: 28 })
    );

    expect(outcome.attackerLfAfter).toBe(20);
    expect(outcome.defenderLfAfter).toBe(10);
    expect(outcome.winner).toBe("defender");
  });
});

describe("resolvePvpBattle rewards", () => {
  it("pays the winner XP and credits scaled by the loser's level", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(glassCannon({ level: 3 }), pilot({ level: 3 }));

    // base XP = 30 + 3 * 12, credits = 15 + 3 * 5
    expect(outcome.attackerXp).toBe(66);
    expect(outcome.attackerCredits).toBe(30);
  });

  it("pays the loser no XP and takes the winner's credits from the loser", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(glassCannon({ level: 3 }), pilot({ level: 3 }));

    expect(outcome.defenderXp).toBe(0);
    expect(outcome.defenderCredits).toBe(-30);
    expect(outcome.attackerCredits + outcome.defenderCredits).toBe(0);
  });

  it("swaps the rewards when the defender wins", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(pilot({ level: 3, speed: 1 }), glassCannon({ level: 3 }));

    expect(outcome.winner).toBe("defender");
    expect(outcome.defenderXp).toBe(66);
    expect(outcome.defenderCredits).toBe(30);
    expect(outcome.attackerXp).toBe(0);
    expect(outcome.attackerCredits).toBe(-30);
  });

  it("never takes more credits than the loser has on hand", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(glassCannon({ level: 3 }), pilot({ level: 3, credits: 12 }));

    expect(outcome.attackerCredits).toBe(12);
    expect(outcome.defenderCredits).toBe(-12);
    expect(outcome.attackerXp).toBe(66);
  });

  it("limits the loser's payment to maxLoss, paying XP but no credits when it is 0", () => {
    fixRandom(NEUTRAL);

    const partial = resolvePvpBattle(glassCannon({ level: 3 }), pilot({ level: 3, credits: 1000, maxLoss: 7 }));
    const exhausted = resolvePvpBattle(glassCannon({ level: 3 }), pilot({ level: 3, credits: 1000, maxLoss: 0 }));

    expect(partial.attackerCredits).toBe(7);
    expect(partial.defenderCredits).toBe(-7);
    expect(exhausted.attackerCredits).toBe(0);
    expect(exhausted.defenderCredits + exhausted.attackerCredits).toBe(0);
    expect(exhausted.attackerXp).toBe(66);
  });

  it("gives a lower-level winner +10% XP per level of difference", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(glassCannon({ level: 1 }), pilot({ level: 5, lifeForce: 15 }));

    // base 30 + 5 * 12 = 90, times 1.4
    expect(outcome.attackerXp).toBe(126);
  });

  it("gives no underdog bonus when the winner is the higher level", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(glassCannon({ level: 9 }), pilot({ level: 2 }));

    expect(outcome.attackerXp).toBe(54); // 30 + 2 * 12
  });

  it("applies each side's hero XP bonus to that side's own XP", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(
      glassCannon({ level: 3 }),
      pilot({ level: 3 }),
      heroBonuses({ xpPct: 50 }),
      heroBonuses({ xpPct: 100 })
    );

    expect(outcome.attackerXp).toBe(99); // 66 * 1.5
    expect(outcome.defenderXp).toBe(0); // the loser earns nothing to multiply
  });

  it("applies the defender's hero XP bonus when the defender wins", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(
      pilot({ level: 3, speed: 1 }),
      glassCannon({ level: 3 }),
      heroBonuses({ xpPct: 50 }),
      heroBonuses({ xpPct: 100 })
    );

    expect(outcome.defenderXp).toBe(132); // 66 * 2
    expect(outcome.attackerXp).toBe(0);
  });

  it("caps the underdog XP multiplier at 2x", () => {
    fixRandom(NEUTRAL);

    // A level 1 pilot beating a level 100 pilot who is already at 0 LF.
    const outcome = resolvePvpBattle(pilot({ level: 1 }), pilot({ level: 100, lifeForce: 0 }));

    // base 30 + 100 * 12 = 1230, times 2 (uncapped it was 10.9x = 13,407)
    expect(outcome.attackerXp).toBe(2460);
  });
});

describe("resolvePvpBattle confidence", () => {
  it("gives the winner +0.05 confidence", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(glassCannon(), pilot());

    // The delta is (new confidence - old confidence), so it carries float noise.
    expect(outcome.attackerConfDelta).toBeCloseTo(0.05, 10);
  });

  it("costs the loser 0.0125 confidence when above the floor of 5", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(glassCannon(), pilot({ confidence: 5.5 }));

    expect(outcome.defenderConfDelta).toBeCloseTo(-0.0125, 10);
  });

  it("caps the winner's daily momentum at +0.95 so wins never mint a whole point", () => {
    fixRandom(NEUTRAL);

    const nearCap = resolvePvpBattle(glassCannon({ confidence: 7.93 }), pilot());
    const atCap = resolvePvpBattle(glassCannon({ confidence: 7.95 }), pilot());

    expect(7.93 + nearCap.attackerConfDelta).toBeCloseTo(7.95, 10);
    expect(atCap.attackerConfDelta).toBe(0);
  });

  it("never lets a loss dip into the whole (allocated) part of confidence", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(glassCannon(), pilot({ confidence: 8.005 }));

    expect(8.005 + outcome.defenderConfDelta).toBe(8);
  });

  it("does not reduce the loser's confidence at the floor", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(glassCannon(), pilot({ confidence: 5 }));

    expect(outcome.defenderConfDelta).toBe(0);
  });
});

describe("resolvePvpBattle log text", () => {
  it("names the winner, the loser, and the rewards taken from the loser, then explains the knockout", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(glassCannon({ level: 3 }), pilot({ callsign: "Target", level: 3 }));

    const lines = outcome.logText.split("\n");
    expect(lines.at(-2)).toBe("⚡ Cannon defeats Target! +66 XP, +30 cr taken from Target.");
    expect(lines.at(-1)).toBe("Target is dragged clear of the fight with 1 LF.");
  });

  it("ends on the result line, with no knockout line, when the fight times out", () => {
    fixRandom(NEUTRAL);
    const turtle = (callsign: string) => pilot({ callsign, level: 10, lifeForce: 50, strength: 2 });

    const outcome = resolvePvpBattle(turtle("A"), turtle("D"));

    // base 30 + 10 * 12 = 150 XP, stake 15 + 10 * 5 = 65 credits
    expect(outcome.logText.split("\n").at(-1)).toBe("⚡ D defeats A! +150 XP, +65 cr taken from A.");
  });

  it("tags critical hits", () => {
    const outcome = resolvePvpBattle(glassCannon(), pilot(), undefined, undefined, seq(NEUTRAL, 0.9, NEUTRAL, 0));

    expect(outcome.logText).toContain("[CRIT]");
  });

  it("lists active hero support bonuses before the rounds", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(glassCannon(), pilot(), heroBonuses({ atkPct: 12.5 }));

    expect(outcome.logText.split("\n")[0]).toBe("〔Cannon Support: +12.5% ATK〕");
  });
});

/**
 * Current behaviour that looks wrong. These tests pin what the engine does
 * today so a deliberate gameplay fix shows up as a test change.
 */
describe("resolvePvpBattle known issues (documented, not endorsed)", () => {
  it("logs the knockout at 0 LF while the outcome reports 1 LF", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(glassCannon(), pilot());

    expect(outcome.rounds.at(-1)?.defenderLfAfter).toBe(0);
    expect(outcome.defenderLfAfter).toBe(1);
  });

  it("hands full rewards for a zero-round win over a defender with 0 life force", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(pilot({ level: 1 }), pilot({ level: 3, lifeForce: 0 }));

    expect(outcome.totalRounds).toBe(0);
    expect(outcome.winner).toBe("attacker");
    expect(outcome.attackerXp).toBe(79); // (30 + 3 * 12) * 1.2 underdog
    expect(outcome.attackerCredits).toBe(30);
  });

  it("declares an attacker with 0 life force the winner when the defender also has 0", () => {
    fixRandom(NEUTRAL);

    const outcome = resolvePvpBattle(pilot({ lifeForce: 0 }), pilot({ lifeForce: 0 }));

    expect(outcome.winner).toBe("attacker");
  });
});

describe("simulateWinChance", () => {
  it("reports 100% for an attacker who always one-shots first", () => {
    const result = simulateWinChance(glassCannon({ speed: 10 }), pilot(), undefined, undefined, 25);

    expect(result).toEqual({ winPct: 100, avgRounds: 1, avgLfRemaining: 15 });
  });

  it("reports 0% and 0 remaining life force for a hopeless attacker", () => {
    const result = simulateWinChance(pilot({ speed: 1 }), glassCannon(), undefined, undefined, 25);

    expect(result).toEqual({ winPct: 0, avgRounds: 1, avgLfRemaining: 0 });
  });

  it("simulates both pilots at full life force regardless of current life force", () => {
    fixRandom(NEUTRAL);

    const result = simulateWinChance(pilot({ lifeForce: 1 }), pilot({ lifeForce: 1 }), undefined, undefined, 1);

    // From 1 LF the first strike would end it. From full LF (15) at 2 damage
    // per strike, the attacker lands the 8th hit on strike 15.
    expect(result.avgRounds).toBe(15);
  });

  it("is deterministic with an injected rng", () => {
    const run = () => simulateWinChance(pilot({ level: 10, lifeForce: 50 }), pilot({ level: 10 }), undefined, undefined, 50, seq(0.3, 0.7, 0.1, 0.9));

    expect(run()).toEqual(run());
  });

  it("reflects a hero max LF bonus in the simulated fight", () => {
    fixRandom(NEUTRAL);
    const simulate = (attackerBonuses?: HeroBonuses) =>
      simulateWinChance(pilot({ level: 10 }), pilot({ level: 10 }), attackerBonuses, undefined, 1);

    const unbuffed = simulate();
    const buffed = simulate(heroBonuses({ maxLfPct: 100 }));

    // 50 LF each, 2 damage per strike: 20 rounds end 10 v 10, an exact tie -> defender.
    expect(unbuffed).toEqual({ winPct: 0, avgRounds: 40, avgLfRemaining: 0 });
    // Doubled to 100 LF the attacker ends on 60% v 20% and wins. The 40 damage came
    // out of the bonus, so the attacker keeps the full 50 they brought.
    expect(buffed).toEqual({ winPct: 100, avgRounds: 40, avgLfRemaining: 50 });
  });

  it("simulates a pilot holding life force above the level max at what they hold", () => {
    fixRandom(NEUTRAL);

    const result = simulateWinChance(
      pilot({ level: 10, lifeForce: 70 }),
      pilot({ level: 10 }),
      undefined,
      undefined,
      1
    );

    // 70 v 50 ends 30 v 10 after 20 rounds: the allocated HP is not clamped to 50.
    expect(result).toEqual({ winPct: 100, avgRounds: 40, avgLfRemaining: 30 });
  });
});
