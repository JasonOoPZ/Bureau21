import { beforeEach, describe, expect, it, vi } from "vitest";

const tx = vi.hoisted(() => ({
  pilotState: { findUnique: vi.fn(), create: vi.fn() },
  user: { update: vi.fn() },
}));
const claimAvailableCallsign = vi.hoisted(() => vi.fn());

vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx) },
}));
vi.mock("@/lib/callsign", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/callsign")>()),
  claimAvailableCallsign,
}));

import { provisionPilot } from "@/lib/pilot-provision";
import { starterGearItems } from "@/lib/starter-gear";

beforeEach(() => {
  tx.pilotState.findUnique.mockReset();
  tx.pilotState.create.mockReset();
  tx.user.update.mockReset();
  claimAvailableCallsign.mockReset();
});

describe("provisionPilot (#9 creation path + #14 starter gear)", () => {
  it("creates the pilot with the claimed callsign and the starter gear equipped", async () => {
    tx.pilotState.findUnique.mockResolvedValue(null);
    claimAvailableCallsign.mockResolvedValue("Ace");

    await provisionPilot("u1", "Ace");

    expect(tx.pilotState.create).toHaveBeenCalledTimes(1);
    const data = tx.pilotState.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ userId: "u1", callsign: "Ace" });
    expect(data.inventory).toEqual({ create: starterGearItems() });
    expect(data.inventory.create.every((item: { equipped: boolean }) => item.equipped)).toBe(true);
    expect(tx.user.update).toHaveBeenCalledWith({ where: { id: "u1" }, data: { name: "Ace" } });
  });

  it("never regrants gear: an existing pilot is left alone", async () => {
    tx.pilotState.findUnique.mockResolvedValue({ id: "p1" });

    await provisionPilot("u1", "Ace");

    expect(tx.pilotState.create).not.toHaveBeenCalled();
    expect(claimAvailableCallsign).not.toHaveBeenCalled();
  });
});
