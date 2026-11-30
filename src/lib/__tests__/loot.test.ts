import { beforeEach, describe, expect, it, vi } from "vitest";

const tx = {
  $queryRaw: vi.fn(),
  inventoryItem: {
    count: vi.fn(),
    create: vi.fn(),
    delete: vi.fn(),
    deleteMany: vi.fn(),
    findFirst: vi.fn(),
  },
};

vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: (fn: (db: typeof tx) => unknown) => fn(tx) },
}));

import { INVENTORY_CAP } from "@/lib/constants";
import { describeLootDrop, tryDropItem } from "@/lib/game-state";

/** Patrol: the first roll passes the 30% drop chance, the second picks the first template. */
const alwaysDrop = () => 0;

beforeEach(() => {
  vi.clearAllMocks();
  tx.$queryRaw.mockResolvedValue([{ id: "pilot-1" }]);
  tx.inventoryItem.create.mockImplementation(({ data }) => Promise.resolve({ id: "new", ...data }));
});

describe("tryDropItem", () => {
  it("stores the loot when there is room", async () => {
    tx.inventoryItem.count.mockResolvedValue(INVENTORY_CAP - 1);

    const drop = await tryDropItem("pilot-1", "patrol", alwaysDrop);

    expect(drop).toMatchObject({ lost: false });
    expect(tx.inventoryItem.create).toHaveBeenCalledTimes(1);
  });

  it("drops the new loot instead of deleting an old item when the inventory is full", async () => {
    tx.inventoryItem.count.mockResolvedValue(INVENTORY_CAP);

    const drop = await tryDropItem("pilot-1", "patrol", alwaysDrop);

    expect(drop).toMatchObject({ lost: true });
    expect(tx.inventoryItem.create).not.toHaveBeenCalled();
    expect(tx.inventoryItem.delete).not.toHaveBeenCalled();
    expect(tx.inventoryItem.deleteMany).not.toHaveBeenCalled();
  });

  it("locks the pilot row before counting", async () => {
    tx.inventoryItem.count.mockResolvedValue(0);

    await tryDropItem("pilot-1", "patrol", alwaysDrop);

    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      tx.inventoryItem.count.mock.invocationCallOrder[0]
    );
  });

  it("returns null when nothing drops", async () => {
    expect(await tryDropItem("pilot-1", "patrol", () => 0.99)).toBeNull();
    expect(tx.inventoryItem.count).not.toHaveBeenCalled();
  });
});

describe("describeLootDrop", () => {
  it("names the item and its rarity", () => {
    expect(describeLootDrop({ name: "Void Aegis Mk III", type: "shield", tier: 3, lost: false })).toBe(
      " [LOOT: LEGENDARY — Void Aegis Mk III!]"
    );
  });

  it("says the loot was lost when the inventory is full", () => {
    expect(describeLootDrop({ name: "Ion Thruster Mk I", type: "engine", tier: 1, lost: true })).toBe(
      " [Inventory full, loot lost: Common — Ion Thruster Mk I]"
    );
  });
});
