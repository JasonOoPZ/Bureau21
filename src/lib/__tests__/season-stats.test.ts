import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ executeRaw: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { $executeRaw: mocks.executeRaw } }));

import type { Db } from "@/lib/economy";
import { recordSeasonGain, recordSeasonGainAfterCommit } from "@/lib/season-stats";

const NOW = new Date("2026-11-30T16:30:00.000Z"); // 00:30 HKT, 1 December

function sqlOf(call: unknown[]): string {
  return (call[0] as TemplateStringsArray).join("?");
}

describe("recordSeasonGain", () => {
  beforeEach(() => {
    mocks.executeRaw.mockReset();
    mocks.executeRaw.mockResolvedValue(1);
  });

  it("upserts the HKT season row with the clamped deltas", async () => {
    // Arrange
    const db = { $executeRaw: mocks.executeRaw } as unknown as Db;

    // Act
    await recordSeasonGain(db, "pilot-1", { pvpWins: 1, xpEarned: 12, creditsEarned: -50 }, NOW);

    // Assert
    expect(mocks.executeRaw).toHaveBeenCalledTimes(1);
    const call = mocks.executeRaw.mock.calls[0];
    expect(call.slice(1)).toEqual(["2026-12", "pilot-1", 1, 0, 12, 0, NOW]);
    const sql = sqlOf(call);
    expect(sql).toContain('ON CONFLICT ("seasonId", "pilotId") DO UPDATE');
    // Increments, computed in bigint and clamped, never an absolute value.
    expect(sql).toContain('LEAST("SeasonStat"."pvpWins"::bigint       + EXCLUDED."pvpWins",       2147483647)::int');
  });

  it("writes nothing when the gain is empty", async () => {
    const db = { $executeRaw: mocks.executeRaw } as unknown as Db;

    await recordSeasonGain(db, "pilot-1", { xpEarned: 0, creditsEarned: -10 }, NOW);

    expect(mocks.executeRaw).not.toHaveBeenCalled();
  });
});

describe("recordSeasonGainAfterCommit", () => {
  it("logs and swallows a failed write, because the player was already paid", async () => {
    // Arrange: a rejection that is created only when the write is attempted.
    const failure = new Error("connection reset");
    mocks.executeRaw.mockReset();
    mocks.executeRaw.mockImplementation(() => Promise.reject(failure));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    // Act
    const result = await recordSeasonGainAfterCommit("pilot-1", { xpEarned: 3 }, NOW);

    // Assert
    expect(result).toBeUndefined();
    expect(mocks.executeRaw).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledTimes(1);
    const [message, context] = log.mock.calls[0] as [string, { pilotId: string; error: unknown }];
    expect(message).toBe("[seasons] season stat not recorded");
    expect(context.pilotId).toBe("pilot-1");
    expect(context.error).toBe(failure);
  });
});
