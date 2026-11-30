import { beforeEach, describe, expect, it, vi } from "vitest";
import { GAME_CONSTANTS } from "@/lib/constants";

const DAY_MS = 86_400_000;

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  getOrCreatePilotState: vi.fn(),
  pilotHasGodCard: vi.fn(),
  guardedPilotUpdate: vi.fn(),
  syndicateLimitResponse: vi.fn(),
  syndicateMemberFindUnique: vi.fn(),
  syndicateFindUnique: vi.fn(),
}));

vi.mock("@/lib/require-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/game-state", () => ({ getOrCreatePilotState: mocks.getOrCreatePilotState }));
vi.mock("@/lib/item-data", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/item-data")>()),
  pilotHasGodCard: mocks.pilotHasGodCard,
}));
vi.mock("@/lib/economy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/economy")>()),
  guardedPilotUpdate: mocks.guardedPilotUpdate,
  // No database here: run the transaction body directly (the guarded writes are mocked).
  economyTx: <T,>(fn: (tx: unknown) => Promise<T>) => fn({}),
}));
vi.mock("@/lib/syndicate-limits", () => ({
  syndicateLimitResponse: mocks.syndicateLimitResponse,
  recordSyndicateAction: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    syndicateMember: { findUnique: mocks.syndicateMemberFindUnique },
    syndicate: { findUnique: mocks.syndicateFindUnique },
  },
}));

import { POST as underbellyPost } from "@/app/api/game/underbelly/route";
import { POST as joinSyndicatePost } from "@/app/api/game/syndicate/join/route";

function post(body: unknown): Request {
  return new Request("http://localhost/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function pilotAged(days: number) {
  return { id: "pilot-1", level: 20, credits: 10_000, createdAt: new Date(Date.now() - days * DAY_MS - 60_000) };
}

let userSeq = 0;

beforeEach(() => {
  for (const fn of Object.values(mocks)) fn.mockReset();
  userSeq += 1; // fresh in-memory throttle bucket per test
  mocks.requireUser.mockResolvedValue({ ok: true, userId: `user-${userSeq}`, role: "user", name: "Nova" });
  mocks.pilotHasGodCard.mockResolvedValue(false);
  mocks.syndicateLimitResponse.mockResolvedValue(null);
});

describe("district locks are enforced by the API routes", () => {
  it("underbelly refuses a pilot younger than its unlock day, without touching credits", async () => {
    mocks.getOrCreatePilotState.mockResolvedValue(pilotAged(GAME_CONSTANTS.UNLOCK_UNDERBELLY_DAY - 1));

    const response = await underbellyPost(post({ bet: 50 }));

    expect(response.status).toBe(403);
    const body = await response.json();
    expect(body.code).toBe("district_locked");
    expect(body.error).toContain("Unlocks in 1 day");
    expect(mocks.guardedPilotUpdate).not.toHaveBeenCalled();
  });

  it("underbelly plays once the district is open", async () => {
    mocks.getOrCreatePilotState.mockResolvedValue(pilotAged(GAME_CONSTANTS.UNLOCK_UNDERBELLY_DAY));
    mocks.guardedPilotUpdate.mockResolvedValue({ credits: 10_050 });

    const response = await underbellyPost(post({ bet: 50 }));

    expect(response.status).toBe(200);
    // The guarded stake, then (on a win) the Int32-clamped payout.
    expect(mocks.guardedPilotUpdate.mock.calls[0][2]).toEqual({ credits: { gte: 50 } });
  });

  it("syndicate join refuses a pilot younger than Syndicate Row's unlock day", async () => {
    mocks.getOrCreatePilotState.mockResolvedValue(pilotAged(0));

    const response = await joinSyndicatePost(post({ tag: "NOVA" }));

    expect(response.status).toBe(403);
    expect((await response.json()).code).toBe("district_locked");
    expect(mocks.syndicateFindUnique).not.toHaveBeenCalled();
  });
});
