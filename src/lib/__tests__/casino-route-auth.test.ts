import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  pilotFindUnique: vi.fn(),
  crashRunFindFirst: vi.fn(),
  crashRunFindMany: vi.fn(),
}));

vi.mock("@/lib/require-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    pilotState: { findUnique: mocks.pilotFindUnique },
    crashRun: { findFirst: mocks.crashRunFindFirst, findMany: mocks.crashRunFindMany },
  },
}));

import * as crash from "@/app/api/game/casino/crash/route";
import * as blackjack from "@/app/api/game/casino/blackjack/route";

let userSeq = 0;

beforeEach(() => {
  for (const fn of Object.values(mocks)) fn.mockReset();
  userSeq += 1; // fresh in-memory throttle bucket per test
  mocks.requireUser.mockResolvedValue({ ok: true, userId: `u-${userSeq}`, role: "user", name: "Nova" });
  mocks.pilotFindUnique.mockResolvedValue({ id: "pilot-1" });
  mocks.crashRunFindFirst.mockResolvedValue(null);
  mocks.crashRunFindMany.mockResolvedValue([]);
});

function post(body: unknown): Request {
  return new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) });
}

describe("casino routes use requireUser + throttleUser", () => {
  it("crash and blackjack return requireUser's refusal before any pilot lookup", async () => {
    const refusal = NextResponse.json({ error: "Account suspended." }, { status: 403 });
    mocks.requireUser.mockResolvedValue({ ok: false, response: refusal });

    expect((await crash.GET()).status).toBe(403);
    expect((await crash.PUT()).status).toBe(403);
    expect((await blackjack.POST(post({ action: "hit" }))).status).toBe(403);
    expect(mocks.pilotFindUnique).not.toHaveBeenCalled();
  });

  it("crash POST validates the bet with zod (400, no pilot debit path)", async () => {
    const response = await crash.POST(post({ bet: 5 }));
    expect(response.status).toBe(400);
    expect(mocks.crashRunFindFirst).not.toHaveBeenCalled();
  });

  it("throttles crash cash-outs per user but never the GET poll", async () => {
    let last = 0;
    for (let i = 0; i < 31; i++) last = (await crash.PUT()).status;
    expect(last).toBe(429);

    for (let i = 0; i < 40; i++) expect((await crash.GET()).status).toBe(200);
  });
});
