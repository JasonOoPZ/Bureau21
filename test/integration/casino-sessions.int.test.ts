import { expect, it } from "vitest";
import { POST as blackjack } from "@/app/api/game/casino/blackjack/route";
import { PUT as cashOut, POST as startRun } from "@/app/api/game/casino/crash/route";
import { buildShoe } from "@/lib/blackjack";
import { prisma } from "@/lib/prisma";
import { call, createPlayer, describeDb, parallel, reloadPilot, signIn, statusCounts } from "./harness";

const BET = 100;

/** An active hand the pilot can stand on: player 17 against a dealer 16 (the dealer must draw). */
async function seedActiveHand(pilotId: string) {
  return prisma.blackjackHand.create({
    data: {
      pilotId,
      baseBet: BET,
      shoe: buildShoe(),
      hands: [{ cards: ["10H", "7S"], bet: BET, doubled: false, fromSplitAces: false, stood: false, busted: false }],
      dealer: ["10C", "6D"],
      insuranceDecided: true,
    },
  });
}

describeDb("blackjack", () => {
  it("20 parallel deals open one hand and charge once", async () => {
    const start = 10_000;
    const { pilot, session } = await createPlayer({ credits: start });
    signIn(session);

    const results = await parallel(20, () => call(blackjack, { body: { action: "deal", bet: BET } }));

    const hands = await prisma.blackjackHand.findMany({ where: { pilotId: pilot.id } });
    const after = await reloadPilot(pilot.id);
    const wins = statusCounts(results)[200] ?? 0;
    expect(results.every((r) => r.status === 200 || r.status === 409)).toBe(true);
    // One row per accepted deal, never more than one live hand.
    expect(hands).toHaveLength(wins);
    expect(hands.filter((h) => h.status === "active").length).toBeLessThanOrEqual(1);
    // A natural blackjack settles at once, which frees the pilot to deal again;
    // otherwise exactly one deal wins.
    if (hands.every((h) => h.status === "active")) expect(wins).toBe(1);
    const paidOut = hands.reduce((sum, h) => sum + h.payout, 0);
    expect(after.credits).toBe(start - BET * wins + paidOut);
  });

  it("20 parallel stands settle the hand once and pay once", async () => {
    const start = 10_000;
    const { pilot, session } = await createPlayer({ credits: start });
    signIn(session);
    const hand = await seedActiveHand(pilot.id);

    const results = await parallel(20, () => call(blackjack, { body: { action: "stand" } }));

    expect(statusCounts(results)[200]).toBe(1);
    // Losers either lost the version claim (409) or found no live hand (400).
    expect(results.every((r) => [200, 400, 409].includes(r.status))).toBe(true);
    const settled = await prisma.blackjackHand.findUniqueOrThrow({ where: { id: hand.id } });
    expect(settled.status).toBe("settled");
    expect(settled.version).toBe(1);
    expect(settled.shoe).toBeNull();
    const bets = await prisma.casinoBet.findMany({ where: { pilotId: pilot.id, game: "blackjack" } });
    expect(bets).toHaveLength(1);
    expect(bets[0].payout).toBe(settled.payout);
    expect((await reloadPilot(pilot.id)).credits).toBe(start + settled.payout);
  });

  it("answers 400 to malformed JSON and an unknown action without touching the hand", async () => {
    const { pilot, session } = await createPlayer();
    signIn(session);
    const hand = await seedActiveHand(pilot.id);

    expect((await call(blackjack, { rawBody: "{" })).status).toBe(400);
    expect((await call(blackjack, { body: { action: "__proto__" } })).status).toBe(400);
    expect((await prisma.blackjackHand.findUniqueOrThrow({ where: { id: hand.id } })).version).toBe(0);
  });
});

describeDb("crash (Void Runner)", () => {
  it("20 parallel cash-outs settle the run once and pay once", async () => {
    const start = 5_000;
    const { pilot, session } = await createPlayer({ credits: start });
    signIn(session);
    // Started 2s ago (about 1.27x) with a crash point far above it: cashing out wins.
    const run = await prisma.crashRun.create({
      data: { pilotId: pilot.id, bet: BET, crashPoint: 50, startedAt: new Date(Date.now() - 2_000) },
    });

    const results = await parallel(20, () => call(cashOut, { method: "PUT" }));

    expect(statusCounts(results)[200]).toBe(1);
    expect(results.every((r) => [200, 400, 409].includes(r.status))).toBe(true);
    const settled = await prisma.crashRun.findUniqueOrThrow({ where: { id: run.id } });
    expect(settled.status).toBe("cashed_out");
    expect(settled.payout).toBeGreaterThan(BET);
    const bets = await prisma.casinoBet.findMany({ where: { pilotId: pilot.id, game: "crash" } });
    expect(bets).toHaveLength(1);
    expect(bets[0].payout).toBe(settled.payout);
    expect((await reloadPilot(pilot.id)).credits).toBe(start + settled.payout);
  });

  it("20 parallel bets open one run and debit once", async () => {
    const start = 5_000;
    const { pilot, session } = await createPlayer({ credits: start });
    signIn(session);

    const results = await parallel(20, () => call(startRun, { body: { bet: BET } }));

    expect(statusCounts(results)[200]).toBe(1);
    expect(await prisma.crashRun.count({ where: { pilotId: pilot.id } })).toBe(1);
    expect((await reloadPilot(pilot.id)).credits).toBe(start - BET);
  });
});
