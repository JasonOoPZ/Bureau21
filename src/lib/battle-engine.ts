import { calculateATK, calculateDEF, GAME_CONSTANTS, getCombatBonuses, getConfidenceCap } from "@/lib/constants";
import { PANIC_BALANCE, PVP_COMBAT } from "@/lib/balance";
import type { HeroBonuses } from "@/lib/hero-data";
import type { Rng } from "@/lib/secure-random";
import { applyBattleConfidence, displayMaxLifeForce, maxLifeForce } from "@/lib/vitals";

/* ═══════════════════════════════════════════════
   PVP Battle Engine — Bureau 21
   Confidence: +0.05 per win, -0.0125 per loss, applied to the day's
   momentum only (see applyBattleConfidence); never to allocated points.
   ═════════════════════════════════════════════ */

export interface BattleFighter {
  name: string;
  lf: number;
  maxLf: number;
  atk: number;
  def: number;
  speed: number;
  /** Pilot level; a level lead adds damage (see levelDamageMultiplier). */
  level: number;
}

export interface BattleRoundLog {
  round: number;
  attacker: string;
  defender: string;
  damage: number;
  crit: boolean;
  /** True when the strike missed because the target dodged (damage 0). */
  dodged?: boolean;
  defenderLfAfter: number;
}

export interface BattleOutcome {
  winner: "attacker" | "defender";
  rounds: BattleRoundLog[];
  totalRounds: number;
  attackerXp: number;
  defenderXp: number;
  attackerCredits: number;
  defenderCredits: number;
  attackerLfAfter: number;
  defenderLfAfter: number;
  attackerConfDelta: number;
  defenderConfDelta: number;
  logText: string;
}

/**
 * Credits a defender may still lose right now under the rolling 24h loss cap.
 * The cap is a share of (credits on hand + credits already lost in the
 * window), i.e. of what they would hold had they lost nothing, so repeated
 * losses consume one fixed allowance instead of 10% of a shrinking balance
 * each time. Never more than they hold; never negative.
 */
export function pvpDefenderLossAllowance(credits: number, lostInWindow: number): number {
  const onHand = Math.max(0, Math.floor(credits));
  const lost = Math.max(0, Math.floor(lostInWindow));
  const cap = Math.floor((onHand + lost) * GAME_CONSTANTS.PVP_DEFENDER_DAILY_LOSS_RATIO);
  return Math.max(0, Math.min(onHand, cap - lost));
}

export interface PvpPilotInput {
  callsign: string;
  level: number;
  lifeForce: number;
  /** Life Force bought with allocation points (part of the pilot's maximum). */
  bonusLifeForce?: number;
  strength: number;
  speed: number;
  confidence: number;
  /** Raises the chance of taking a critical hit (see panicCritChance). Defaults to 0. */
  panic?: number;
  atkSplit: number;
  characterSlug?: string;
  /** Credits on hand. When given, the loser never pays more than this. */
  credits?: number;
  /** Extra ceiling on what this pilot pays if they lose (the defender's daily loss cap). */
  maxLoss?: number;
  inventory: { type: string; bonusType: string; bonusAmt: number; equipped: boolean }[];
}

/** Default randomness: Math.random, looked up at call time so tests can spy on it. */
const defaultRng: Rng = () => Math.random();

/**
 * Mean damage before variance and crits: ATK x K / (K + DEF) with K = ATK,
 * times DAMAGE_SCALE. Scale-free, so evenly matched pilots take the same
 * number of hits to knock out at level 5 or level 50.
 */
export function baseDamage(atk: number, def: number): number {
  const safeAtk = Math.max(0, atk);
  const safeDef = Math.max(0, def);
  if (safeAtk + safeDef === 0) return 0;
  return (PVP_COMBAT.DAMAGE_SCALE * safeAtk * safeAtk) / (safeAtk + safeDef);
}

/**
 * Damage multiplier from a level lead: LEVEL_EDGE_PER_LEVEL per level of
 * difference, clamped to [1 - LEVEL_EDGE_MAX, 1 + LEVEL_EDGE_MAX]. This is the
 * "what a level is worth in combat" knob, on top of the stats a level buys.
 */
export function levelDamageMultiplier(strikerLevel: number, targetLevel: number): number {
  const edge = PVP_COMBAT.LEVEL_EDGE_PER_LEVEL * (strikerLevel - targetLevel);
  return 1 + Math.max(-PVP_COMBAT.LEVEL_EDGE_MAX, Math.min(PVP_COMBAT.LEVEL_EDGE_MAX, edge));
}

/** Chance the target dodges a strike: grows with target speed / striker speed, capped. */
export function dodgeChance(strikerSpeed: number, targetSpeed: number): number {
  const striker = Math.max(1, strikerSpeed);
  const target = Math.max(0, targetSpeed);
  return Math.min(PVP_COMBAT.DODGE_MAX, PVP_COMBAT.DODGE_PER_SPEED_RATIO * (target / striker));
}

/** Extra chance of TAKING a critical hit from the target's panic, capped. */
export function panicCritChance(panic: number): number {
  const effective = Math.min(PANIC_BALANCE.MAX, Math.max(0, panic));
  return Math.min(PVP_COMBAT.PANIC_CRIT_MAX, effective * PVP_COMBAT.PANIC_CRIT_PER_POINT);
}

/**
 * Panic to add after losing a fight: PER_LOSS, never past the cap, never
 * negative. Written as an increment; a rare concurrent overshoot is harmless
 * because panicCritChance clamps at the cap.
 */
export function panicGainOnLoss(panic: number): number {
  return Math.max(0, Math.min(PANIC_BALANCE.PER_LOSS, PANIC_BALANCE.MAX - panic));
}

interface StrikeResult {
  damage: number;
  crit: boolean;
  dodged: boolean;
}

/**
 * One strike. Draws three rolls, in order: dodge, variance, crit.
 * A roll of 0.5 is neutral (no dodge, x1.0 variance, no crit).
 */
function rollStrike(
  striker: BattleFighter,
  target: BattleFighter,
  strikerCritBonus: number,
  targetPanic: number,
  rng: Rng
): StrikeResult {
  const dodged = rng() < dodgeChance(striker.speed, target.speed);
  const varianceRoll = rng();
  const critRoll = rng();
  if (dodged) return { damage: 0, crit: false, dodged: true };

  const variance = 1 + (varianceRoll * 2 - 1) * PVP_COMBAT.DAMAGE_VARIANCE;
  const crit = critRoll < PVP_COMBAT.BASE_CRIT_CHANCE + strikerCritBonus + panicCritChance(targetPanic);
  let damage = Math.max(PVP_COMBAT.MIN_DAMAGE, Math.round(baseDamage(striker.atk, target.def) * variance * levelDamageMultiplier(striker.level, target.level)));
  if (crit) damage = Math.floor(damage * PVP_COMBAT.CRIT_MULTIPLIER);
  return { damage, crit, dodged: false };
}

/** Share of starting LF left, for deciding a fight that hits the round cap. */
function lfShare(lf: number, startLf: number): number {
  return startLf > 0 ? Math.max(0, lf) / startLf : 0;
}

function buildPvpFighter(
  pilot: PvpPilotInput,
  heroBonuses?: HeroBonuses
): { fighter: BattleFighter; critBonus: number } {
  const { weaponBonus, armorBonus: defBonus } = getCombatBonuses(pilot.inventory);

  const heroAtkMult = 1 + ((heroBonuses?.atkPct ?? 0) / 100);
  const heroDefMult = 1 + ((heroBonuses?.defPct ?? 0) / 100);
  const heroLfMult = 1 + ((heroBonuses?.maxLfPct ?? 0) / 100);
  const heroSpd = heroBonuses?.speedFlat ?? 0;
  const heroConf = heroBonuses?.confidenceFlat ?? 0;

  const confCap = getConfidenceCap(pilot.characterSlug);
  const appliedConfidence = Math.min(confCap, pilot.confidence + heroConf);
  const critBonus = (appliedConfidence / confCap) * PVP_COMBAT.CONFIDENCE_CRIT_MAX;

  const playerATK = Math.max(1, Math.floor(calculateATK(pilot.strength, pilot.atkSplit, weaponBonus) * heroAtkMult));
  const playerDEF = Math.max(0, Math.floor(calculateDEF(pilot.strength, pilot.atkSplit, defBonus) * heroDefMult));
  // Hero support scales the Life Force the pilot brings into the fight. LF is
  // never clamped down to the maximum.
  const startLf = Math.floor(pilot.lifeForce * heroLfMult);
  const playerMaxLf = Math.max(startLf, Math.floor(maxLifeForce(pilot) * heroLfMult));

  return {
    fighter: {
      name: pilot.callsign,
      lf: startLf,
      maxLf: playerMaxLf,
      atk: playerATK,
      def: playerDEF,
      speed: pilot.speed + heroSpd,
      level: pilot.level,
    },
    critBonus,
  };
}

/**
 * Resolve a PVP battle between two real players.
 * XP/credit rewards scale with the loser's level.
 */
export function resolvePvpBattle(
  attackerInput: PvpPilotInput,
  defenderInput: PvpPilotInput,
  attackerHeroBonuses?: HeroBonuses,
  defenderHeroBonuses?: HeroBonuses,
  rng: Rng = defaultRng
): BattleOutcome {
  const { fighter: attacker, critBonus: atkCrit } = buildPvpFighter(attackerInput, attackerHeroBonuses);
  const { fighter: defender, critBonus: defCrit } = buildPvpFighter(defenderInput, defenderHeroBonuses);

  const rounds: BattleRoundLog[] = [];
  let atkLf = attacker.lf;
  let defLf = defender.lf;

  // The faster pilot strikes first (an exact tie is a coin flip, drawn before
  // any strike). Speed also drives dodging (see dodgeChance).
  const attackerFirst =
    attacker.speed === defender.speed ? rng() >= 0.5 : attacker.speed > defender.speed;
  const order = attackerFirst ? [true, false] : [false, true];

  roundLoop: for (let round = 1; round <= PVP_COMBAT.MAX_ROUNDS; round++) {
    if (atkLf <= 0 || defLf <= 0) break;

    for (const isAtk of order) {
      const striker = isAtk ? attacker : defender;
      const target = isAtk ? defender : attacker;
      const targetPanic = (isAtk ? defenderInput.panic : attackerInput.panic) ?? 0;
      const { damage, crit, dodged } = rollStrike(striker, target, isAtk ? atkCrit : defCrit, targetPanic, rng);
      if (isAtk) defLf = Math.max(0, defLf - damage);
      else atkLf = Math.max(0, atkLf - damage);
      rounds.push({
        round,
        attacker: striker.name,
        defender: target.name,
        damage,
        crit,
        ...(dodged ? { dodged } : {}),
        defenderLfAfter: isAtk ? defLf : atkLf,
      });
      if (atkLf <= 0 || defLf <= 0) break roundLoop;
    }
  }

  // A knockout decides it. If both are still standing after the last round,
  // the larger share of starting LF wins; an exact tie goes to the defender.
  const attackerWon =
    defLf <= 0 || (atkLf > 0 && lfShare(atkLf, attacker.lf) > lfShare(defLf, defender.lf));

  // XP: only the winner earns it, scaled by the loser's level. Paying the
  // loser made throwing fights a free XP source.
  const loserLevel = attackerWon ? defenderInput.level : attackerInput.level;
  const winnerLevel = attackerWon ? attackerInput.level : defenderInput.level;
  const baseXp = Math.max(20, Math.floor(30 + loserLevel * 12));
  // Underdog bonus: if winner is lower level, scale up
  const levelDiff = loserLevel - winnerLevel;
  const underdogMult =
    levelDiff > 0
      ? Math.min(GAME_CONSTANTS.PVP_UNDERDOG_MAX_MULTIPLIER, 1 + levelDiff * 0.1)
      : 1;

  const winXp = Math.round(baseXp * underdogMult);
  const loseXp = 0;

  // Credits: the winner's purse is taken from the loser, never minted, and is
  // limited to what the loser actually has.
  const stake = Math.max(10, Math.floor(15 + loserLevel * 5));
  const loser = attackerWon ? defenderInput : attackerInput;
  const winCredits = Math.max(
    0,
    Math.min(stake, Math.floor(loser.credits ?? stake), Math.floor(loser.maxLoss ?? stake))
  );
  const loseCredits = -winCredits;

  // Apply hero XP multipliers
  const atkHeroXpMult = 1 + ((attackerHeroBonuses?.xpPct ?? 0) / 100);
  const defHeroXpMult = 1 + ((defenderHeroBonuses?.xpPct ?? 0) / 100);

  const attackerXp = Math.round((attackerWon ? winXp : loseXp) * atkHeroXpMult);
  const defenderXp = Math.round((attackerWon ? loseXp : winXp) * defHeroXpMult);
  const attackerCredits = attackerWon ? winCredits : loseCredits;
  const defenderCredits = attackerWon ? loseCredits : winCredits;

  const atkConfCap = getConfidenceCap(attackerInput.characterSlug);
  const defConfCap = getConfidenceCap(defenderInput.characterSlug);

  const attackerConfDelta =
    applyBattleConfidence(attackerInput.confidence, attackerWon, atkConfCap) - attackerInput.confidence;
  const defenderConfDelta =
    applyBattleConfidence(defenderInput.confidence, !attackerWon, defConfCap) - defenderInput.confidence;

  // Build log text
  const logLines: string[] = [];

  // Hero bonuses summary
  function heroSummary(label: string, bonuses?: HeroBonuses) {
    if (!bonuses) return;
    const parts: string[] = [];
    if (bonuses.atkPct > 0) parts.push(`+${bonuses.atkPct.toFixed(1)}% ATK`);
    if (bonuses.defPct > 0) parts.push(`+${bonuses.defPct.toFixed(1)}% DEF`);
    if (bonuses.speedFlat > 0) parts.push(`+${bonuses.speedFlat.toFixed(1)} SPD`);
    if (bonuses.maxLfPct > 0) parts.push(`+${bonuses.maxLfPct.toFixed(1)}% LF`);
    if (bonuses.confidenceFlat > 0) parts.push(`+${bonuses.confidenceFlat.toFixed(0)} CONF`);
    if (bonuses.xpPct > 0) parts.push(`+${bonuses.xpPct.toFixed(1)}% XP`);
    if (parts.length > 0) logLines.push(`〔${label} Support: ${parts.join(" · ")}〕`);
  }
  heroSummary(attackerInput.callsign, attackerHeroBonuses);
  heroSummary(defenderInput.callsign, defenderHeroBonuses);

  rounds.forEach((r) => {
    if (r.dodged) {
      logLines.push(`Round ${r.round} — ${r.defender} dodges ${r.attacker}'s strike. ${r.defender} LF: ${r.defenderLfAfter}`);
      return;
    }
    const critTag = r.crit ? " [CRIT]" : "";
    logLines.push(`Round ${r.round} — ${r.attacker} hits ${r.defender} for ${r.damage} dmg${critTag}. ${r.defender} LF: ${r.defenderLfAfter}`);
  });

  const winnerName = attackerWon ? attacker.name : defender.name;
  const loserName = attackerWon ? defender.name : attacker.name;
  logLines.push(`⚡ ${winnerName} defeats ${loserName}! +${attackerWon ? attackerXp : defenderXp} XP, +${winCredits} cr taken from ${loserName}.`);

  // Hero-granted bonus LF absorbs damage first and is gone after the fight; a
  // pilot never leaves with more LF than they brought, nor with less than 1.
  const attackerLfAfter = Math.max(1, Math.min(attackerInput.lifeForce, atkLf));
  const defenderLfAfter = Math.max(1, Math.min(defenderInput.lifeForce, defLf));
  if (atkLf <= 0 || defLf <= 0) {
    logLines.push(`${loserName} is dragged clear of the fight with 1 LF.`);
  }

  return {
    winner: attackerWon ? "attacker" : "defender",
    rounds,
    totalRounds: rounds.length,
    attackerXp,
    defenderXp,
    attackerCredits,
    defenderCredits,
    attackerLfAfter,
    defenderLfAfter,
    attackerConfDelta,
    defenderConfDelta,
    logText: logLines.join("\n"),
  };
}

/** Summary of a player that can be attacked */
export interface PvpTarget {
  id: string;
  userId: string;
  callsign: string;
  level: number;
  characterSlug: string;
}

/**
 * Simulate N battles between two pilots and return estimated win percentage for the attacker.
 * Uses the real battle engine with randomized rolls each iteration.
 */
export function simulateWinChance(
  attacker: PvpPilotInput,
  defender: PvpPilotInput,
  attackerHeroBonuses?: HeroBonuses,
  defenderHeroBonuses?: HeroBonuses,
  iterations = 100,
  rng: Rng = defaultRng
): { winPct: number; avgRounds: number; avgLfRemaining: number } {
  let wins = 0;
  let totalRounds = 0;
  let totalLfRemaining = 0;

  for (let i = 0; i < iterations; i++) {
    const result = resolvePvpBattle(
      // Both at full natural LF; the engine applies each side's hero LF bonus.
      { ...attacker, lifeForce: displayMaxLifeForce(attacker) },
      { ...defender, lifeForce: displayMaxLifeForce(defender) },
      attackerHeroBonuses,
      defenderHeroBonuses,
      rng
    );
    if (result.winner === "attacker") {
      wins++;
      totalLfRemaining += result.attackerLfAfter;
    }
    totalRounds += result.totalRounds;
  }

  return {
    winPct: Math.round((wins / iterations) * 100),
    avgRounds: Math.round(totalRounds / iterations),
    avgLfRemaining: wins > 0 ? Math.round(totalLfRemaining / wins) : 0,
  };
}
