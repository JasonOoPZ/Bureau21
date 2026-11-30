import { randomInt } from "node:crypto";

/* ═══════════════════════════════════════════════════════════════════════════
   VEGAS BLACKJACK ENGINE (pure; no database, no clock)
   - 6-deck shoe, reshuffled when < 75 cards remain
   - Dealer hits soft 17 (H17)
   - Blackjack pays 3:2
   - Double on any first 2 cards
   - Double after split allowed
   - Split up to 4 hands
   - Split aces receive one card only, no re-split
   - Insurance pays 2:1 when dealer has blackjack
   - No surrender (standard Vegas)

   Every action takes a state and returns a new one; the input is never
   modified. The route persists the result and moves the credits.
   ═══════════════════════════════════════════════════════════════════════════ */

const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const NUM_DECKS = 6;
export const RESHUFFLE_THRESHOLD = 75;
export const MAX_SPLIT_HANDS = 4;
export const BLACKJACK_MIN_BET = 10;
export const BLACKJACK_MAX_BET = 1_000_000;

/** Returns a uniform integer in [0, maxExclusive). */
export type Rng = (maxExclusive: number) => number;

/** Cryptographically secure shuffle source. */
export const cryptoRng: Rng = (maxExclusive) => randomInt(maxExclusive);

export interface Hand {
  cards: string[];
  bet: number;
  doubled: boolean;
  fromSplitAces: boolean;
  stood: boolean;
  busted: boolean;
}

export interface GameState {
  /** Remaining cards; the next card dealt is the last element. Server-only. */
  shoe: string[];
  hands: Hand[];
  activeHandIndex: number;
  /** Dealer cards. dealer[1] is the hole card: never sent while the hand is live. */
  dealer: string[];
  baseBet: number;
  insuranceBet: number;
  phase: "player_turn" | "done";
  /** Insurance is offered once, before the first move. */
  insuranceDecided: boolean;
}

export interface HandResult {
  cards: string[];
  total: number;
  bet: number;
  payout: number;
  label: string;
  doubled: boolean;
}

/** A finished hand: the credits to pay back and the response body. */
export interface Settlement {
  payout: number;
  body: Record<string, unknown>;
}

/**
 * How the "can split" flag of a live hand is computed. The original engine
 * used three different affordability rules depending on the action; they are
 * kept as they were.
 */
export type SplitCostRule = "none" | "handBet" | "baseBet";

export interface LiveView {
  status: "playing" | "insurance_offered";
  extra: Record<string, unknown>;
  splitCost: SplitCostRule;
  canInsurance: boolean;
}

export interface StepOk {
  ok: true;
  state: GameState;
  /** Extra wager to take from the pilot (double, split, insurance). */
  charge: number;
  /** Error shown when the pilot cannot cover `charge`. */
  chargeError: string;
  /** Set when the hand is finished: the credits to pay and the response. */
  settlement: Settlement | null;
  /** How to render the hand while it is still in play. */
  view: LiveView;
}

export type StepResult = { ok: false; error: string } | StepOk;

/* ── Cards ─────────────────────────────────────────────────────────────── */

export function buildShoe(rng: Rng = cryptoRng): string[] {
  const shoe: string[] = [];
  for (let d = 0; d < NUM_DECKS; d++)
    for (const s of SUITS) for (const r of RANKS) shoe.push(`${r}${s}`);
  for (let i = shoe.length - 1; i > 0; i--) {
    const j = rng(i + 1);
    [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
  }
  return shoe;
}

export function cardRank(card: string): string { return card.slice(0, -1); }

export function cardValue(card: string): number {
  const r = cardRank(card);
  if (["J", "Q", "K"].includes(r)) return 10;
  if (r === "A") return 11;
  return parseInt(r, 10);
}

export function handTotal(hand: string[]): number {
  let total = hand.reduce((s, c) => s + cardValue(c), 0);
  let aces = hand.filter((c) => cardRank(c) === "A").length;
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return total;
}

export function isSoft(hand: string[]): boolean {
  const total = hand.reduce((s, c) => s + cardValue(c), 0);
  const aces = hand.filter((c) => cardRank(c) === "A").length;
  if (aces === 0) return false;
  let reduced = 0;
  let t = total;
  while (t > 21 && reduced < aces) { t -= 10; reduced++; }
  return reduced < aces; // still counting at least 1 ace as 11
}

export function isBlackjack(hand: string[]): boolean {
  return hand.length === 2 && handTotal(hand) === 21;
}

export function canSplitHand(hand: string[]): boolean {
  return hand.length === 2 && cardValue(hand[0]) === cardValue(hand[1]);
}

/** Mutates `shoe` (callers only pass a shoe they own). */
function draw(shoe: string[], rng: Rng): string {
  if (shoe.length === 0) shoe.push(...buildShoe(rng));
  return shoe.pop()!;
}

export function totalWagered(state: GameState): number {
  return state.hands.reduce((s, h) => s + h.bet, 0) + state.insuranceBet;
}

/* ── Turn flow (operate on a private copy) ─────────────────────────────── */

function activeHand(state: GameState): Hand | null {
  return state.hands[state.activeHandIndex] ?? null;
}

function advanceToNextHand(state: GameState, rng: Rng): boolean {
  state.activeHandIndex++;
  while (state.activeHandIndex < state.hands.length) {
    const h = state.hands[state.activeHandIndex];
    if (!h.stood && !h.busted) {
      // Split aces get exactly one card
      if (h.fromSplitAces) {
        h.cards.push(draw(state.shoe, rng));
        h.stood = true;
        if (handTotal(h.cards) > 21) h.busted = true;
        state.activeHandIndex++;
        continue;
      }
      return true; // found playable hand
    }
    state.activeHandIndex++;
  }
  return false; // no more hands to play
}

/** Dealer hits on soft 17. */
export function dealerPlay(dealer: string[], shoe: string[], rng: Rng = cryptoRng): string[] {
  const cards = [...dealer];
  while (true) {
    const t = handTotal(cards);
    if (t < 17 || (t === 17 && isSoft(cards))) { cards.push(draw(shoe, rng)); continue; }
    return cards;
  }
}

export function resolveHands(state: GameState): { results: HandResult[]; totalPayout: number; dealerTotal: number } {
  const dtotal = handTotal(state.dealer);
  const dealerBJ = isBlackjack(state.dealer);
  let totalPayout = 0;

  const results: HandResult[] = state.hands.map((h) => {
    const pt = handTotal(h.cards);
    const playerBJ = isBlackjack(h.cards) && !h.fromSplitAces && state.hands.length === 1;
    let payout = 0;
    let label = "";

    if (h.busted) {
      label = `Bust (${pt})`;
    } else if (playerBJ && dealerBJ) {
      label = "Push — both Blackjack";
      payout = h.bet; // return bet
    } else if (playerBJ) {
      label = "BLACKJACK! 3:2";
      payout = h.bet + Math.floor(h.bet * 1.5); // 3:2
    } else if (dealerBJ) {
      label = "Dealer Blackjack";
    } else if (dtotal > 21) {
      label = `Dealer busts (${dtotal})!`;
      payout = h.bet * 2;
    } else if (pt > dtotal) {
      label = `Win! ${pt} vs ${dtotal}`;
      payout = h.bet * 2;
    } else if (pt === dtotal) {
      label = `Push — ${pt}`;
      payout = h.bet;
    } else {
      label = `Lose. ${dtotal} vs ${pt}`;
    }

    totalPayout += payout;
    return { cards: h.cards, total: pt, bet: h.bet, payout, label, doubled: h.doubled };
  });

  return { results, totalPayout, dealerTotal: dtotal };
}

/** Client view. The shoe is never included; the hole card only once `hideDealer` is false. */
export function serializeState(state: GameState, hideDealer = true) {
  return {
    hands: state.hands.map((h, i) => ({
      cards: h.cards,
      total: handTotal(h.cards),
      bet: h.bet,
      doubled: h.doubled,
      stood: h.stood,
      busted: h.busted,
      fromSplitAces: h.fromSplitAces,
      active: i === state.activeHandIndex && state.phase === "player_turn",
    })),
    dealer: hideDealer ? [state.dealer[0], "??"] : state.dealer,
    dealerTotal: hideDealer ? null : handTotal(state.dealer),
    activeHandIndex: state.activeHandIndex,
    canSplit: false,
    canDouble: false,
    canInsurance: false,
  };
}

/** Response body for a hand still in play, given the pilot's balance after this action. */
export function liveResponse(state: GameState, credits: number, view: LiveView): Record<string, unknown> {
  const body = serializeState(state);
  const hand = activeHand(state);
  if (hand) {
    const splitCost = view.splitCost === "baseBet" ? state.baseBet : view.splitCost === "handBet" ? hand.bet : 0;
    body.canSplit = canSplitHand(hand.cards) && state.hands.length < MAX_SPLIT_HANDS && credits >= splitCost;
    body.canDouble = hand.cards.length === 2 && !hand.fromSplitAces && credits >= hand.bet;
  }
  body.canInsurance = view.canInsurance;
  return { status: view.status, ...body, ...view.extra };
}

/** Plays the dealer out and settles every hand. */
function finishRound(state: GameState, rng: Rng): Settlement {
  state.dealer = dealerPlay(state.dealer, state.shoe, rng);
  state.phase = "done";
  const { results, totalPayout, dealerTotal } = resolveHands(state);
  return {
    payout: totalPayout,
    body: {
      status: "done",
      ...serializeState(state, false),
      dealer: state.dealer,
      dealerTotal,
      results,
      payout: totalPayout,
      label: results.map((r) => r.label).join(" | "),
    },
  };
}

function revealed(state: GameState, status: string, payout: number, label: string, extra: Record<string, unknown> = {}): Settlement {
  return {
    payout,
    body: {
      status,
      ...serializeState(state, false),
      dealer: state.dealer,
      dealerTotal: handTotal(state.dealer),
      payout,
      label,
      ...extra,
    },
  };
}

function cloneState(state: GameState): GameState {
  return structuredClone(state);
}

function ok(state: GameState, settlement: Settlement | null, view: Partial<LiveView> = {}, charge = 0, chargeError = ""): StepOk {
  return {
    ok: true,
    state,
    charge,
    chargeError,
    settlement,
    view: { status: "playing", extra: {}, splitCost: "handBet", canInsurance: false, ...view },
  };
}

/* ── Actions ───────────────────────────────────────────────────────────── */

/**
 * Deals a new hand from `shoe` (a fresh one when fewer than
 * RESHUFFLE_THRESHOLD cards remain). The wager has already been taken.
 */
export function startHand(bet: number, shoe: string[] | null, rng: Rng = cryptoRng): StepOk {
  const cards = shoe && shoe.length >= RESHUFFLE_THRESHOLD ? [...shoe] : buildShoe(rng);
  const playerCards = [draw(cards, rng), draw(cards, rng)];
  const dealerCards = [draw(cards, rng), draw(cards, rng)];
  const state: GameState = {
    shoe: cards,
    hands: [{ cards: playerCards, bet, doubled: false, fromSplitAces: false, stood: false, busted: false }],
    activeHandIndex: 0,
    dealer: dealerCards,
    baseBet: bet,
    insuranceBet: 0,
    phase: "player_turn",
    insuranceDecided: false,
  };

  const dealerUpAce = cardRank(dealerCards[0]) === "A";
  const playerBJ = isBlackjack(playerCards);
  const dealerBJ = isBlackjack(dealerCards);

  // Player blackjack with no dealer ace showing resolves immediately.
  if (playerBJ && !dealerUpAce) {
    state.phase = "done";
    const payout = dealerBJ ? bet : bet + Math.floor(bet * 1.5);
    const label = dealerBJ ? "Push — both Blackjack" : "BLACKJACK! Pays 3:2!";
    return ok(state, revealed(state, dealerBJ ? "push" : "blackjack", payout, label));
  }

  // Dealer ace over a player blackjack: even money is offered as insurance.
  const view: Partial<LiveView> = playerBJ
    ? { status: "insurance_offered", extra: { playerBJ: true }, splitCost: "none", canInsurance: false }
    : { status: "playing", splitCost: "none", canInsurance: dealerUpAce };
  return ok(state, null, view);
}

export function applyInsurance(current: GameState, accept: boolean): StepResult {
  const opening = current.hands[0];
  const available =
    current.phase === "player_turn" &&
    !current.insuranceDecided &&
    cardRank(current.dealer[0]) === "A" &&
    current.hands.length === 1 &&
    opening.cards.length === 2 &&
    !opening.doubled;
  if (!available) return { ok: false, error: "Insurance is not available." };

  const state = cloneState(current);
  const insuranceCost = Math.floor(state.baseBet / 2);
  state.insuranceDecided = true;
  if (accept) state.insuranceBet = insuranceCost;
  const charge = accept ? insuranceCost : 0;
  const chargeError = "Not enough credits for insurance.";

  const dealerBJ = isBlackjack(state.dealer);
  const playerBJ = isBlackjack(state.hands[0].cards) && state.hands.length === 1;

  if (dealerBJ) {
    let payout = 0;
    let label = "Dealer Blackjack!";
    if (accept) {
      payout += insuranceCost * 3; // return + 2:1
      label += " Insurance pays 2:1.";
    }
    if (playerBJ) {
      payout += state.baseBet; // push on main bet
      label = "Both Blackjack! " + (accept ? "Insurance pays." : "Push.");
    }
    state.phase = "done";
    return ok(state, revealed(state, "done", payout, label, { insurancePaid: accept }), {}, charge, chargeError);
  }

  if (playerBJ) {
    const payout = state.baseBet + Math.floor(state.baseBet * 1.5);
    state.phase = "done";
    const label = "BLACKJACK! Pays 3:2!" + (accept ? " Insurance lost." : "");
    return ok(state, revealed(state, "blackjack", payout, label, { insurancePaid: accept }), {}, charge, chargeError);
  }

  return ok(state, null, { splitCost: "none", extra: { insuranceLost: accept } }, charge, chargeError);
}

function liveHandOrError(state: GameState, error: string): Hand | { error: string } {
  if (state.phase !== "player_turn") return { error: "No active game." };
  return activeHand(state) ?? { error };
}

export function applyHit(current: GameState, rng: Rng = cryptoRng): StepResult {
  const found = liveHandOrError(current, "Cannot hit.");
  if ("error" in found) return { ok: false, error: found.error };
  if (found.stood || found.busted) return { ok: false, error: "Cannot hit." };

  const state = cloneState(current);
  const hand = activeHand(state)!;
  hand.cards.push(draw(state.shoe, rng));
  const total = handTotal(hand.cards);
  if (total > 21) hand.busted = true;
  else if (total === 21) hand.stood = true;

  if ((hand.busted || hand.stood) && !advanceToNextHand(state, rng)) {
    return ok(state, finishRound(state, rng));
  }
  return ok(state, null);
}

export function applyStand(current: GameState, rng: Rng = cryptoRng): StepResult {
  const found = liveHandOrError(current, "Cannot stand.");
  if ("error" in found) return { ok: false, error: found.error };

  const state = cloneState(current);
  activeHand(state)!.stood = true;
  if (!advanceToNextHand(state, rng)) return ok(state, finishRound(state, rng));
  return ok(state, null);
}

export function applyDouble(current: GameState, rng: Rng = cryptoRng): StepResult {
  const found = liveHandOrError(current, "Cannot double.");
  if ("error" in found) return { ok: false, error: found.error };
  if (found.cards.length !== 2 || found.fromSplitAces) return { ok: false, error: "Cannot double." };

  const state = cloneState(current);
  const hand = activeHand(state)!;
  const charge = hand.bet;
  hand.bet *= 2;
  hand.doubled = true;
  hand.cards.push(draw(state.shoe, rng));
  hand.stood = true;
  if (handTotal(hand.cards) > 21) hand.busted = true;

  const settlement = advanceToNextHand(state, rng) ? null : finishRound(state, rng);
  return ok(state, settlement, {}, charge, "Not enough credits to double.");
}

export function applySplit(current: GameState, rng: Rng = cryptoRng): StepResult {
  const found = liveHandOrError(current, "Cannot split.");
  if ("error" in found) return { ok: false, error: found.error };
  if (!canSplitHand(found.cards) || current.hands.length >= MAX_SPLIT_HANDS) return { ok: false, error: "Cannot split." };

  const state = cloneState(current);
  const hand = activeHand(state)!;
  const charge = hand.bet;
  const splitCard = hand.cards.pop()!;
  const isSplitAces = cardRank(hand.cards[0]) === "A";

  // One card to the original hand
  hand.cards.push(draw(state.shoe, rng));
  hand.fromSplitAces = isSplitAces;
  if (isSplitAces) {
    hand.stood = true;
    if (handTotal(hand.cards) > 21) hand.busted = true;
  }

  const newHand: Hand = {
    cards: [splitCard, draw(state.shoe, rng)],
    bet: state.baseBet,
    doubled: false,
    fromSplitAces: isSplitAces,
    stood: isSplitAces,
    busted: false,
  };
  if (isSplitAces && handTotal(newHand.cards) > 21) newHand.busted = true;
  state.hands.splice(state.activeHandIndex + 1, 0, newHand);

  // Split aces: both hands already stood, so play moves on.
  const settlement = isSplitAces && !advanceToNextHand(state, rng) ? finishRound(state, rng) : null;
  return ok(state, settlement, { splitCost: "baseBet" }, charge, "Not enough credits to split.");
}
