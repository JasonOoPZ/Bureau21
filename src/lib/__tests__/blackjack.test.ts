import { describe, expect, it } from "vitest";
import {
  RESHUFFLE_THRESHOLD,
  applyDouble,
  applyHit,
  applyInsurance,
  applySplit,
  applyStand,
  buildShoe,
  canSplitHand,
  cryptoRng,
  dealerPlay,
  handTotal,
  isBlackjack,
  isSoft,
  liveResponse,
  startHand,
  totalWagered,
  type GameState,
  type StepOk,
  type StepResult,
} from "@/lib/blackjack";

/** Never used to reshuffle in these tests: every shoe below is long enough. */
const failRng = () => {
  throw new Error("unexpected reshuffle");
};

/**
 * A shoe that deals `cards` in order (player, player, dealer up, dealer hole,
 * then hits), followed by plenty of filler so no reshuffle happens.
 */
function stackedShoe(cards: string[], filler = "2♣"): string[] {
  return [...Array<string>(RESHUFFLE_THRESHOLD + 20).fill(filler), ...[...cards].reverse()];
}

function deal(cards: string[], bet = 100, filler?: string): StepOk {
  return startHand(bet, stackedShoe(cards, filler), failRng);
}

function expectOk(result: StepResult): StepOk {
  if (!result.ok) throw new Error(`expected ok, got: ${result.error}`);
  return result;
}

describe("cards and totals", () => {
  it("counts aces as 11 until that would bust", () => {
    expect(handTotal(["A♠", "K♥"])).toBe(21);
    expect(handTotal(["A♠", "A♥", "9♦"])).toBe(21);
    expect(handTotal(["A♠", "K♥", "5♦"])).toBe(16);
    expect(handTotal(["10♠", "Q♥", "2♦"])).toBe(22);
  });

  it("detects soft hands", () => {
    expect(isSoft(["A♠", "6♥"])).toBe(true);
    expect(isSoft(["A♠", "6♥", "K♦"])).toBe(false);
    expect(isSoft(["10♠", "7♥"])).toBe(false);
  });

  it("blackjack is exactly two cards totalling 21", () => {
    expect(isBlackjack(["A♠", "J♥"])).toBe(true);
    expect(isBlackjack(["7♠", "7♥", "7♦"])).toBe(false);
  });

  it("splits pairs of equal value, including mixed tens", () => {
    expect(canSplitHand(["8♠", "8♥"])).toBe(true);
    expect(canSplitHand(["K♠", "10♥"])).toBe(true);
    expect(canSplitHand(["8♠", "9♥"])).toBe(false);
  });
});

describe("shoe", () => {
  it("builds 6 decks: 312 cards, each card 6 times", () => {
    const shoe = buildShoe();
    expect(shoe).toHaveLength(312);
    const counts = new Map<string, number>();
    for (const c of shoe) counts.set(c, (counts.get(c) ?? 0) + 1);
    expect(counts.size).toBe(52);
    expect([...counts.values()].every((n) => n === 6)).toBe(true);
  });

  it("shuffles with the injected rng (Fisher-Yates)", () => {
    const calls: number[] = [];
    buildShoe((max) => { calls.push(max); return 0; });
    expect(calls).toHaveLength(311);
    expect(calls[0]).toBe(312);
    expect(calls.at(-1)).toBe(2);
  });

  it("the default rng is crypto.randomInt and stays in range", () => {
    for (let i = 0; i < 200; i++) {
      const n = cryptoRng(7);
      expect(Number.isInteger(n) && n >= 0 && n < 7).toBe(true);
    }
  });

  it("reuses a shoe with enough cards and reshuffles a short one", () => {
    const long = stackedShoe(["5♠", "6♠", "9♥", "7♦"]);
    expect(startHand(10, long, failRng).state.shoe).toHaveLength(long.length - 4);

    let shuffled = false;
    const short = Array<string>(RESHUFFLE_THRESHOLD - 1).fill("2♣");
    const step = startHand(10, short, (max) => { shuffled = true; return max - 1; });
    expect(shuffled).toBe(true);
    expect(step.state.shoe).toHaveLength(312 - 4);
  });
});

describe("dealer play (H17)", () => {
  it("hits soft 17", () => {
    expect(dealerPlay(["A♠", "6♥"], ["10♦"], failRng)).toEqual(["A♠", "6♥", "10♦"]);
  });

  it("stands on hard 17", () => {
    expect(dealerPlay(["10♠", "7♥"], ["5♦"], failRng)).toEqual(["10♠", "7♥"]);
  });

  it("draws until 17 or more", () => {
    expect(dealerPlay(["2♠", "3♥"], ["5♦", "4♣", "6♣"], failRng)).toEqual(["2♠", "3♥", "6♣", "4♣", "5♦"]);
  });
});

describe("deal", () => {
  it("player blackjack against no dealer ace pays 3:2 immediately", () => {
    const step = deal(["A♠", "K♥", "9♦", "7♣"], 100);
    expect(step.settlement?.payout).toBe(250);
    expect(step.settlement?.body).toMatchObject({ status: "blackjack", label: "BLACKJACK! Pays 3:2!", dealerTotal: 16 });
    expect(step.state.phase).toBe("done");
  });

  it("3:2 rounds down on odd bets", () => {
    expect(deal(["A♠", "K♥", "9♦", "7♣"], 15).settlement?.payout).toBe(15 + 22);
  });

  it("both blackjack with a ten up is a push", () => {
    const step = deal(["A♠", "K♥", "K♦", "A♣"], 100);
    expect(step.settlement?.payout).toBe(100);
    expect(step.settlement?.body.status).toBe("push");
  });

  it("hides the hole card and the shoe while the hand is live", () => {
    const step = deal(["9♠", "7♥", "10♦", "6♣"], 100);
    const body = liveResponse(step.state, 1_000, step.view);
    expect(body).toMatchObject({ status: "playing", dealer: ["10♦", "??"], dealerTotal: null });
    expect(JSON.stringify(body)).not.toContain("6♣");
    expect(body).not.toHaveProperty("shoe");
  });

  it("offers insurance on a dealer ace, and even money over a player blackjack", () => {
    const plain = deal(["9♠", "7♥", "A♦", "6♣"]);
    expect(liveResponse(plain.state, 1_000, plain.view)).toMatchObject({ status: "playing", canInsurance: true });

    const bj = deal(["A♠", "K♥", "A♦", "6♣"]);
    expect(bj.settlement).toBeNull();
    expect(liveResponse(bj.state, 1_000, bj.view)).toMatchObject({ status: "insurance_offered", playerBJ: true, canInsurance: false });
  });

  it("can double only when the balance covers it; split on deal ignores the balance (as before)", () => {
    const step = deal(["8♠", "8♥", "10♦", "7♣"], 100);
    expect(liveResponse(step.state, 100, step.view)).toMatchObject({ canDouble: true, canSplit: true });
    expect(liveResponse(step.state, 99, step.view)).toMatchObject({ canDouble: false, canSplit: true });
  });
});

describe("hit and stand", () => {
  it("bust settles the hand at 0 after the dealer plays", () => {
    const step = expectOk(applyHit(deal(["10♠", "6♥", "10♦", "7♣", "K♠"]).state, failRng));
    expect(step.settlement?.payout).toBe(0);
    expect(step.settlement?.body).toMatchObject({ status: "done", label: "Bust (26)" });
  });

  it("hitting to 21 stands automatically and settles", () => {
    const step = expectOk(applyHit(deal(["10♠", "6♥", "10♦", "7♣", "5♠"]).state, failRng));
    expect(step.settlement?.body).toMatchObject({ payout: 200, label: "Win! 21 vs 17" });
  });

  it("hit below 21 keeps the hand live", () => {
    const step = expectOk(applyHit(deal(["2♠", "3♥", "10♦", "7♣", "4♠"]).state, failRng));
    expect(step.settlement).toBeNull();
    expect(step.state.hands[0].cards).toEqual(["2♠", "3♥", "4♠"]);
  });

  it("stand: win pays 2x, push returns the bet, loss pays 0, dealer bust pays 2x", () => {
    expect(expectOk(applyStand(deal(["10♠", "9♥", "10♦", "7♣"]).state, failRng)).settlement?.payout).toBe(200);
    expect(expectOk(applyStand(deal(["10♠", "7♥", "10♦", "7♣"]).state, failRng)).settlement?.payout).toBe(100);
    expect(expectOk(applyStand(deal(["10♠", "6♥", "10♦", "7♣"]).state, failRng)).settlement?.payout).toBe(0);
    const bust = expectOk(applyStand(deal(["10♠", "6♥", "10♦", "6♣", "K♠"]).state, failRng));
    expect(bust.settlement?.body).toMatchObject({ payout: 200, label: "Dealer busts (26)!" });
  });

  it("reveals the dealer's cards once settled", () => {
    const step = expectOk(applyStand(deal(["10♠", "9♥", "10♦", "7♣"]).state, failRng));
    expect(step.settlement?.body).toMatchObject({ dealer: ["10♦", "7♣"], dealerTotal: 17 });
  });

  it("never modifies the state it was given", () => {
    const state = deal(["2♠", "3♥", "10♦", "7♣", "4♠"]).state;
    const before = structuredClone(state);
    applyHit(state, failRng);
    applyStand(state, failRng);
    expect(state).toEqual(before);
  });

  it("refuses actions on a finished hand", () => {
    const done = deal(["A♠", "K♥", "9♦", "7♣"]).state;
    expect(applyHit(done, failRng)).toEqual({ ok: false, error: "No active game." });
    expect(applyStand(done, failRng)).toEqual({ ok: false, error: "No active game." });
  });
});

describe("double", () => {
  it("charges the hand's bet, doubles it, draws one card and settles", () => {
    const step = expectOk(applyDouble(deal(["5♠", "6♥", "10♦", "7♣", "10♠"]).state, failRng));
    expect(step.charge).toBe(100);
    expect(step.chargeError).toBe("Not enough credits to double.");
    expect(step.state.hands[0]).toMatchObject({ bet: 200, doubled: true, stood: true });
    expect(step.settlement?.payout).toBe(400);
    expect(totalWagered(step.state)).toBe(200);
  });

  it("is refused after a hit", () => {
    const hit = expectOk(applyHit(deal(["2♠", "3♥", "10♦", "7♣", "4♠"]).state, failRng));
    expect(applyDouble(hit.state, failRng)).toEqual({ ok: false, error: "Cannot double." });
  });
});

describe("split", () => {
  it("charges one more bet and plays two hands of the base bet", () => {
    const step = expectOk(applySplit(deal(["8♠", "8♥", "10♦", "7♣", "3♠", "2♦"]).state, failRng));
    expect(step.charge).toBe(100);
    expect(step.settlement).toBeNull();
    expect(step.state.hands.map((h) => h.cards)).toEqual([["8♠", "3♠"], ["8♥", "2♦"]]);
    expect(step.state.hands.map((h) => h.bet)).toEqual([100, 100]);
    expect(step.view.splitCost).toBe("baseBet");
  });

  it("split aces get one card each and settle; 21 after a split is not a blackjack", () => {
    const step = expectOk(applySplit(deal(["A♠", "A♥", "10♦", "7♣", "K♠", "9♦"]).state, failRng));
    expect(step.settlement?.body).toMatchObject({ status: "done", label: "Win! 21 vs 17 | Win! 20 vs 17" });
    expect(step.settlement?.payout).toBe(400);
  });

  it("allows at most 4 hands", () => {
    let state: GameState = deal(["8♠", "8♥", "10♦", "7♣", "8♦", "8♣", "8♠", "8♥"], 100, "8♦").state;
    for (let i = 0; i < 3; i++) state = expectOk(applySplit(state, failRng)).state;
    expect(state.hands).toHaveLength(4);
    expect(applySplit(state, failRng)).toEqual({ ok: false, error: "Cannot split." });
  });

  it("settles all split hands against one dealer total", () => {
    const split = expectOk(applySplit(deal(["8♠", "8♥", "10♦", "7♣", "10♠", "K♦"]).state, failRng));
    const first = expectOk(applyStand(split.state, failRng));
    expect(first.settlement).toBeNull();
    const second = expectOk(applyStand(first.state, failRng));
    expect(second.settlement?.payout).toBe(400);
  });
});

describe("insurance", () => {
  it("accepted against a dealer blackjack pays 2:1 on half the bet", () => {
    const step = expectOk(applyInsurance(deal(["10♠", "9♥", "A♦", "K♣"], 100).state, true));
    expect(step.charge).toBe(50);
    expect(step.settlement?.payout).toBe(150);
    expect(step.settlement?.body).toMatchObject({ status: "done", insurancePaid: true, label: "Dealer Blackjack! Insurance pays 2:1." });
    expect(totalWagered(step.state)).toBe(150);
  });

  it("declined against a dealer blackjack loses the hand", () => {
    const step = expectOk(applyInsurance(deal(["10♠", "9♥", "A♦", "K♣"]).state, false));
    expect(step.charge).toBe(0);
    expect(step.settlement?.payout).toBe(0);
  });

  it("player blackjack, no dealer blackjack, pays 3:2 and loses the insurance", () => {
    const step = expectOk(applyInsurance(deal(["A♠", "K♥", "A♦", "6♣"]).state, true));
    expect(step.settlement?.body).toMatchObject({ status: "blackjack", payout: 250, label: "BLACKJACK! Pays 3:2! Insurance lost." });
  });

  it("both blackjack: the main bet pushes", () => {
    const step = expectOk(applyInsurance(deal(["A♠", "K♥", "A♦", "Q♣"]).state, false));
    expect(step.settlement?.body).toMatchObject({ payout: 100, label: "Both Blackjack! Push." });
  });

  it("lost insurance lets play continue, and is offered only once", () => {
    const step = expectOk(applyInsurance(deal(["10♠", "6♥", "A♦", "6♣"]).state, true));
    expect(step.settlement).toBeNull();
    expect(liveResponse(step.state, 1_000, step.view)).toMatchObject({ status: "playing", insuranceLost: true });
    expect(applyInsurance(step.state, true)).toEqual({ ok: false, error: "Insurance is not available." });
  });

  it("is not offered without a dealer ace", () => {
    expect(applyInsurance(deal(["10♠", "6♥", "9♦", "6♣"]).state, true)).toEqual({ ok: false, error: "Insurance is not available." });
  });
});
