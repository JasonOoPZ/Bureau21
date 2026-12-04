import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  hasVerifiedEmail: vi.fn(),
  economyTx: vi.fn(),
  getOrCreatePilotState: vi.fn(),
  findUnique: vi.fn(),
  findFirst: vi.fn(),
}));

vi.mock("@/lib/require-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/email-verification-server", () => ({
  hasVerifiedEmail: mocks.hasVerifiedEmail,
  PVP_UNVERIFIED_MESSAGE: "verify first",
}));
vi.mock("@/lib/prisma", () => ({
  prisma: { pilotState: { findUnique: mocks.findUnique, findFirst: mocks.findFirst } },
}));
vi.mock("@/lib/game-state", () => ({ getOrCreatePilotState: mocks.getOrCreatePilotState }));
vi.mock("@/lib/economy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/economy")>()),
  economyTx: mocks.economyTx,
}));

import { POST } from "@/app/api/game/battle/route";

function attack(body: unknown): Request {
  return new Request("http://localhost/api/game/battle", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

let userSeq = 0;

beforeEach(() => {
  for (const fn of Object.values(mocks)) fn.mockReset();
  // A fresh user per test, so the in-memory 10/min battle limit never trips.
  userSeq += 1;
  mocks.requireUser.mockResolvedValue({ ok: true, userId: `attacker-${userSeq}`, role: "user", name: "Ace" });
  mocks.getOrCreatePilotState.mockResolvedValue({ id: "pilot-a" });
  mocks.findUnique.mockResolvedValue(null);
});

describe("POST /api/game/battle email-verification gate", () => {
  it("refuses an unverified attacker with 403 before any battle work", async () => {
    mocks.hasVerifiedEmail.mockResolvedValue(false);

    const response = await POST(attack({ targetUserId: "defender-1" }));

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ error: "verify first", code: "email_unverified" });
    expect(mocks.hasVerifiedEmail).toHaveBeenCalledWith(`attacker-${userSeq}`);
    expect(mocks.getOrCreatePilotState).not.toHaveBeenCalled();
    expect(mocks.economyTx).not.toHaveBeenCalled();
  });

  it("lets a verified attacker through to the battle transaction", async () => {
    mocks.hasVerifiedEmail.mockResolvedValue(true);
    mocks.economyTx.mockResolvedValue({ winner: "defender" });

    const response = await POST(attack({ targetUserId: "defender-1" }));

    expect(response.status).toBe(200);
    expect(mocks.economyTx).toHaveBeenCalledTimes(1);
  });

  it("still answers 400 for a malformed body without reading verification", async () => {
    const response = await POST(
      new Request("http://localhost/api/game/battle", { method: "POST", body: "{not json" })
    );

    expect(response.status).toBe(400);
    expect(mocks.hasVerifiedEmail).not.toHaveBeenCalled();
  });
});
