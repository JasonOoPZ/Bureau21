import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("next/cache", () => ({ unstable_cache: <T>(fn: T) => fn }));

import { summarizeCasinoRows } from "@/lib/casino-stats";

describe("summarizeCasinoRows", () => {
  it("returns null for a pilot who never bet", () => {
    expect(summarizeCasinoRows([])).toBeNull();
  });

  it("totals per-game rows and picks the most played game", () => {
    const stats = summarizeCasinoRows([
      { game: "slots", bets: 3, wins: 1, losses: 2, wagered: 300, net: -150 },
      { game: "dice", bets: 5, wins: 3, losses: 1, wagered: 500, net: 120 },
    ]);
    expect(stats).toEqual({
      totalBets: 8,
      wins: 4,
      losses: 3,
      totalWagered: 800,
      totalNet: -30,
      averageBet: 100,
      favoriteGame: "dice",
    });
  });
});
