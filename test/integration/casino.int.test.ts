import { expect, it, vi } from "vitest";
import { POST as bet } from "@/app/api/game/casino/route";
import { INT32_MAX } from "@/lib/casino-crash";
import { prisma } from "@/lib/prisma";
import { call, createPlayer, describeDb, reloadPilot, signIn } from "./harness";

// 200 bets in one test would trip the 60/min in-memory throttle; that limiter
// is not what this file tests (casino-route-auth.test.ts covers it).
vi.mock("@/lib/rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/rate-limit")>();
  return { ...actual, rateLimit: () => ({ limited: false, remaining: 1, retryAfterMs: 0 }) };
});

type BetBody =
  | { game: "coinflip"; bet: number; choice: "heads" | "tails" }
  | { game: "dice"; bet: number; choice: "over" | "under" | "seven" }
  | { game: "slots"; bet: number };

function randomBet(i: number): BetBody {
  const amount = 10 + ((i * 7919) % 991);
  switch (i % 5) {
    case 0:
      return { game: "coinflip", bet: amount, choice: "heads" };
    case 1:
      return { game: "coinflip", bet: amount, choice: "tails" };
    case 2:
      return { game: "dice", bet: amount, choice: "over" };
    case 3:
      return { game: "dice", bet: amount, choice: "seven" };
    default:
      return { game: "slots", bet: amount };
  }
}

describeDb("casino: coin flip / dice / slots", () => {
  it.each([
    ["malformed JSON", { rawBody: "{not json" }],
    ["a bet below the minimum", { body: { game: "coinflip", bet: 5, choice: "heads" } }],
    ["a bet above the maximum", { body: { game: "dice", bet: 1_000_001, choice: "over" } }],
    ["a fractional bet", { body: { game: "dice", bet: 10.5, choice: "over" } }],
    ["an unknown game", { body: { game: "roulette", bet: 10 } }],
    ["a bad choice", { body: { game: "coinflip", bet: 10, choice: "edge" } }],
  ])("answers 400 to %s and records nothing", async (_label, request) => {
    const { pilot, session } = await createPlayer();
    signIn(session);

    expect((await call(bet, request)).status).toBe(400);
    expect((await reloadPilot(pilot.id)).credits).toBe(pilot.credits);
    expect(await prisma.casinoBet.count({ where: { pilotId: pilot.id } })).toBe(0);
  });

  it("refuses a bet the pilot cannot cover", async () => {
    const { pilot, session } = await createPlayer({ credits: 50 });
    signIn(session);

    expect((await call(bet, { body: { game: "coinflip", bet: 100, choice: "heads" } })).status).toBe(400);
    expect((await reloadPilot(pilot.id)).credits).toBe(50);
  });

  it("caps winnings at the Int32 credits column instead of failing", async () => {
    const start = INT32_MAX - 5;
    const { pilot, session } = await createPlayer({ credits: start });
    signIn(session);

    let wins = 0;
    for (let i = 0; i < 40 && wins === 0; i++) {
      const result = await call<{ net_change: number; new_credits: number }>(bet, {
        body: { game: "coinflip", bet: 1_000, choice: "heads" },
      });
      expect(result.status).toBe(200);
      expect(result.body.new_credits).toBeLessThanOrEqual(INT32_MAX);
      if (result.body.net_change > -1_000) wins += 1;
    }

    expect(wins).toBeGreaterThan(0);
    const after = await reloadPilot(pilot.id);
    expect(after.credits).toBeLessThanOrEqual(INT32_MAX);
    const ledger = await prisma.casinoBet.aggregate({ where: { pilotId: pilot.id }, _sum: { net: true } });
    expect(after.credits).toBe(start + (ledger._sum.net ?? 0));
  });

  it("keeps credits equal to start + ledger over 200 random bets", async () => {
    const start = 1_000_000;
    const { pilot, session } = await createPlayer({ credits: start });
    signIn(session);

    let reported = 0;
    for (let i = 0; i < 200; i++) {
      const result = await call<{ net_change: number }>(bet, { body: randomBet(i) });
      expect(result.status).toBe(200);
      reported += result.body.net_change;
    }

    const after = await reloadPilot(pilot.id);
    const rows = await prisma.casinoBet.findMany({ where: { pilotId: pilot.id } });
    expect(rows).toHaveLength(200);
    for (const row of rows) expect(row.net).toBe(row.payout - row.bet);
    const ledgerNet = rows.reduce((sum, row) => sum + row.net, 0);
    expect(after.credits).toBe(start + ledgerNet);
    expect(ledgerNet).toBe(reported);
  });
});
