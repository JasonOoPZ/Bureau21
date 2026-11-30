import { beforeEach, describe, expect, it, vi } from "vitest";

const { findUnique, provisionPilot } = vi.hoisted(() => ({ findUnique: vi.fn(), provisionPilot: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { pilotState: { findUnique } } }));
// #9: every pilot is created through provisionPilot (unique callsign claim,
// idempotent under parallel calls); #14's starter gear rides on that insert.
vi.mock("@/lib/pilot-provision", () => ({ provisionPilot }));

import { getOrCreatePilotState } from "@/lib/game-state";

const PILOT = { id: "p1", userId: "u1", callsign: "Ace" };

beforeEach(() => {
  findUnique.mockReset();
  provisionPilot.mockReset();
});

describe("getOrCreatePilotState", () => {
  it("returns an existing pilot with one read and no write", async () => {
    findUnique.mockResolvedValueOnce(PILOT);
    await expect(getOrCreatePilotState("u1", "Ace")).resolves.toBe(PILOT);
    expect(findUnique).toHaveBeenCalledTimes(1);
    expect(findUnique).toHaveBeenCalledWith({ where: { userId: "u1" }, include: undefined });
    expect(provisionPilot).not.toHaveBeenCalled();
  });

  it("only joins the relations the caller asks for", async () => {
    findUnique.mockResolvedValueOnce({ ...PILOT, inventory: [] });
    await getOrCreatePilotState("u1", "Ace", { inventory: true });
    expect(findUnique).toHaveBeenCalledWith({ where: { userId: "u1" }, include: { inventory: true } });
  });

  it("provisions a missing pilot, then reads it back with the same include", async () => {
    findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(PILOT);
    provisionPilot.mockResolvedValueOnce(undefined);
    await expect(getOrCreatePilotState("u1", "  Ace  ", { inventory: true })).resolves.toBe(PILOT);
    expect(provisionPilot).toHaveBeenCalledWith("u1", "  Ace  ");
    expect(findUnique).toHaveBeenLastCalledWith({ where: { userId: "u1" }, include: { inventory: true } });
  });

  it("returns the winner's row when a parallel request provisioned first (provision is a no-op)", async () => {
    findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(PILOT);
    provisionPilot.mockResolvedValueOnce(undefined);
    await expect(getOrCreatePilotState("u1", "Ace")).resolves.toBe(PILOT);
  });

  it("propagates provisioning errors", async () => {
    findUnique.mockResolvedValueOnce(null);
    provisionPilot.mockRejectedValueOnce(new Error("db down"));
    await expect(getOrCreatePilotState("u1", "Ace")).rejects.toThrow("db down");
  });

  it("throws if the pilot is still missing after provisioning", async () => {
    findUnique.mockResolvedValue(null);
    provisionPilot.mockResolvedValueOnce(undefined);
    await expect(getOrCreatePilotState("u1", "Ace")).rejects.toThrow("could not be created");
  });
});
