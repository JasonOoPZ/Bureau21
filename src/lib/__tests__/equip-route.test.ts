import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  economyTx: vi.fn(),
  findMany: vi.fn(),
}));

vi.mock("@/lib/require-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/prisma", () => ({ prisma: { inventoryItem: { findMany: mocks.findMany } } }));
vi.mock("@/lib/economy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/economy")>()),
  economyTx: mocks.economyTx,
}));

import { POST } from "@/app/api/game/inventory/equip/route";

function equip(body: unknown): Request {
  return new Request("http://localhost/api/game/inventory/equip", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

let userSeq = 0;

beforeEach(() => {
  for (const fn of Object.values(mocks)) fn.mockReset();
  userSeq += 1; // fresh user per test: the in-memory throttle never trips
  mocks.requireUser.mockResolvedValue({ ok: true, userId: `user-${userSeq}`, role: "user", name: "Ace" });
  mocks.findMany.mockResolvedValue([]);
});

describe("POST /api/game/inventory/equip", () => {
  it("answers 409 when the one-equipped-per-slot index refuses the write", async () => {
    // Arrange: what Prisma throws for InventoryItem_one_equipped_per_slot.
    mocks.economyTx.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed on the fields: (`pilotId`,`type`)", {
        code: "P2002",
        clientVersion: "test",
        meta: { target: ["pilotId", "type"] },
      })
    );

    // Act
    const response = await POST(equip({ itemId: "item-1", equip: true }));

    // Assert
    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: "Another item was equipped in that slot at the same time. Try again.",
    });
    expect(mocks.findMany).not.toHaveBeenCalled();
  });

  it("still answers 404 for an item that is not the pilot's", async () => {
    const { EconomyError } = await import("@/lib/economy");
    mocks.economyTx.mockRejectedValue(new EconomyError("Item not found.", 404));

    const response = await POST(equip({ itemId: "nope", equip: true }));

    expect(response.status).toBe(404);
  });

  it("rejects a malformed body before touching the database", async () => {
    const response = await POST(equip({ itemId: "", equip: "yes" }));

    expect(response.status).toBe(400);
    expect(mocks.economyTx).not.toHaveBeenCalled();
  });

  it("returns the item and the refreshed inventory on success", async () => {
    const item = { id: "item-1", pilotId: "pilot-1", type: "weapon", equipped: true };
    mocks.economyTx.mockResolvedValue(item);
    mocks.findMany.mockResolvedValue([item]);

    const response = await POST(equip({ itemId: "item-1", equip: true }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ item, inventory: [item] });
  });
});
