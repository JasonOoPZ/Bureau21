import { beforeEach, describe, expect, it, vi } from "vitest";

const transaction = vi.fn();
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: (...args: unknown[]) => transaction(...args) } }));

import { Prisma } from "@prisma/client";
import { xpForLevel } from "@/lib/constants";
import {
  EconomyError,
  INVENTORY_CAP,
  economyErrorResponse,
  economyTx,
  guardedPilotUpdate,
  purchaseInventoryItem,
  settleLevelProgression,
  type Db,
} from "@/lib/economy";
import { GAME_CONSTANTS } from "@/lib/constants";

interface FakeDb {
  pilotState: { updateManyAndReturn: ReturnType<typeof vi.fn>; findUnique: ReturnType<typeof vi.fn> };
  inventoryItem: { count: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn> };
}

function fakeDb(): FakeDb {
  return {
    pilotState: { updateManyAndReturn: vi.fn(), findUnique: vi.fn() },
    inventoryItem: { count: vi.fn(), create: vi.fn() },
  };
}

const asDb = (db: FakeDb) => db as unknown as Db;

beforeEach(() => {
  transaction.mockReset();
});

describe("guardedPilotUpdate", () => {
  it("puts the userId and the guard into one WHERE clause", async () => {
    const db = fakeDb();
    db.pilotState.updateManyAndReturn.mockResolvedValue([{ id: "p1", credits: 50 }]);

    const row = await guardedPilotUpdate(asDb(db), "u1", { credits: { gte: 50 } }, { credits: { decrement: 50 } });

    expect(db.pilotState.updateManyAndReturn).toHaveBeenCalledWith({
      where: { AND: [{ userId: "u1" }, { credits: { gte: 50 } }] },
      data: { credits: { decrement: 50 } },
    });
    expect(row).toEqual({ id: "p1", credits: 50 });
  });

  it("returns null when the guard matched no row (nothing written)", async () => {
    const db = fakeDb();
    db.pilotState.updateManyAndReturn.mockResolvedValue([]);
    await expect(guardedPilotUpdate(asDb(db), "u1", { credits: { gte: 1 } }, {})).resolves.toBeNull();
  });
});

describe("economyTx", () => {
  it("runs the callback in a bounded interactive transaction", async () => {
    transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn("tx-client"));
    const result = await economyTx(async (tx) => `ran with ${tx as unknown as string}`);
    expect(result).toBe("ran with tx-client");
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { maxWait: 5_000, timeout: 10_000 });
  });

  it("propagates errors thrown inside (rolls back)", async () => {
    transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn({}));
    await expect(economyTx(async () => { throw new EconomyError("nope"); })).rejects.toThrow("nope");
  });
});

describe("economyErrorResponse", () => {
  it("maps EconomyError to its status, message and extra fields", async () => {
    const res = economyErrorResponse(new EconomyError("Too poor", 402, { need: 10 }));
    expect(res.status).toBe(402);
    expect(await res.json()).toEqual({ error: "Too poor", need: 10 });
  });

  it("defaults EconomyError to 400", () => {
    expect(economyErrorResponse(new EconomyError("bad")).status).toBe(400);
  });

  it.each(["P2028", "P2034"])("fails closed with 503 on lock contention %s", async (code) => {
    const error = new Prisma.PrismaClientKnownRequestError("busy", { code, clientVersion: "6" });
    const res = economyErrorResponse(error);
    expect(res.status).toBe(503);
  });

  it("rethrows unknown errors so they surface as 500s", () => {
    const boom = new Error("boom");
    expect(() => economyErrorResponse(boom)).toThrow(boom);
    const other = new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "6" });
    expect(() => economyErrorResponse(other)).toThrow(other);
  });
});

describe("settleLevelProgression", () => {
  it("returns null for a missing pilot", async () => {
    const db = fakeDb();
    db.pilotState.findUnique.mockResolvedValue(null);
    await expect(settleLevelProgression(asDb(db), "u1")).resolves.toBeNull();
    expect(db.pilotState.updateManyAndReturn).not.toHaveBeenCalled();
  });

  it("writes nothing when there is not enough XP to level", async () => {
    const db = fakeDb();
    db.pilotState.findUnique.mockResolvedValue({ xp: xpForLevel(3) - 1, level: 3 });
    await expect(settleLevelProgression(asDb(db), "u1")).resolves.toEqual({ xp: xpForLevel(3) - 1, level: 3 });
    expect(db.pilotState.updateManyAndReturn).not.toHaveBeenCalled();
  });

  it("consumes XP with a compare-and-swap on level", async () => {
    const db = fakeDb();
    const xp = xpForLevel(1) + 5;
    db.pilotState.findUnique.mockResolvedValue({ xp, level: 1 });
    db.pilotState.updateManyAndReturn.mockResolvedValue([{ xp: 5, level: 2 }]);

    await expect(settleLevelProgression(asDb(db), "u1")).resolves.toEqual({ xp: 5, level: 2 });
    expect(db.pilotState.updateManyAndReturn).toHaveBeenCalledWith({
      where: { AND: [{ userId: "u1" }, { level: 1, xp: { gte: xpForLevel(1) } }] },
      data: {
        xp: { decrement: xpForLevel(1) },
        level: 2,
        unspentPoints: { increment: GAME_CONSTANTS.POINTS_PER_LEVEL },
      },
    });
  });

  it("retries after losing a race and re-reads the fresh row", async () => {
    const db = fakeDb();
    db.pilotState.findUnique
      .mockResolvedValueOnce({ xp: xpForLevel(1), level: 1 })
      .mockResolvedValueOnce({ xp: xpForLevel(2), level: 2 });
    db.pilotState.updateManyAndReturn.mockResolvedValueOnce([]).mockResolvedValueOnce([{ xp: 0, level: 3 }]);

    await expect(settleLevelProgression(asDb(db), "u1")).resolves.toEqual({ xp: 0, level: 3 });
    expect(db.pilotState.updateManyAndReturn).toHaveBeenCalledTimes(2);
  });

  it("gives up after 5 lost races and returns the current row without awarding", async () => {
    const db = fakeDb();
    db.pilotState.findUnique.mockResolvedValue({ xp: xpForLevel(1), level: 1 });
    db.pilotState.updateManyAndReturn.mockResolvedValue([]);

    await expect(settleLevelProgression(asDb(db), "u1")).resolves.toEqual({ xp: xpForLevel(1), level: 1 });
    expect(db.pilotState.updateManyAndReturn).toHaveBeenCalledTimes(5);
    expect(db.pilotState.findUnique).toHaveBeenCalledTimes(6);
  });
});

describe("purchaseInventoryItem", () => {
  const errors = { insufficientCredits: "Not enough credits.", inventoryFull: "Inventory full." };
  const item = { itemId: "blade", name: "Blade" } as never;

  function withTx(db: FakeDb) {
    transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(db));
  }

  it("debits with a credits guard, then creates the item", async () => {
    const db = fakeDb();
    withTx(db);
    db.pilotState.updateManyAndReturn.mockResolvedValue([{ id: "p1", credits: 900 }]);
    db.inventoryItem.count.mockResolvedValue(INVENTORY_CAP - 1);

    await expect(purchaseInventoryItem("u1", 100, item, errors)).resolves.toEqual({ id: "p1", credits: 900 });
    expect(db.pilotState.updateManyAndReturn).toHaveBeenCalledWith({
      where: { AND: [{ userId: "u1" }, { credits: { gte: 100 } }] },
      data: { credits: { decrement: 100 } },
    });
    expect(db.inventoryItem.create).toHaveBeenCalledWith({ data: { itemId: "blade", name: "Blade", pilotId: "p1" } });
  });

  it("aborts without creating when the debit guard fails", async () => {
    const db = fakeDb();
    withTx(db);
    db.pilotState.updateManyAndReturn.mockResolvedValue([]);
    await expect(purchaseInventoryItem("u1", 100, item, errors)).rejects.toThrow("Not enough credits.");
    expect(db.inventoryItem.create).not.toHaveBeenCalled();
  });

  it("aborts (rolling back the debit) when the inventory is full", async () => {
    const db = fakeDb();
    withTx(db);
    db.pilotState.updateManyAndReturn.mockResolvedValue([{ id: "p1" }]);
    db.inventoryItem.count.mockResolvedValue(INVENTORY_CAP);
    await expect(purchaseInventoryItem("u1", 100, item, errors)).rejects.toThrow("Inventory full.");
    expect(db.inventoryItem.create).not.toHaveBeenCalled();
  });
});
