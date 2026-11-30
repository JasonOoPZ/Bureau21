import { describe, expect, it, vi } from "vitest";

// item-data.ts imports the Prisma client at module load; pawn math is pure.
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { ALL_EQUIPMENT, findEquipment } from "@/lib/equipment-data";
import { ARMORY_PRICES, SPECIAL_ITEMS } from "@/lib/item-data";
import { PAWN_PAYOUT_RATIO, pawnValue } from "@/lib/pawn";

describe("pawnValue", () => {
  it("refuses free starter gear, which used to sell for 50 and minted credits", () => {
    expect(findEquipment("Standard Baton")?.price).toBe(0);
    expect(pawnValue({ name: "Standard Baton", type: "weapon", tier: 1 })).toBeNull();
    expect(pawnValue({ name: "Trainee Vest", type: "armor", tier: 1 })).toBeNull();
  });

  it("pays a share of the vendor price for catalogue equipment", () => {
    const price = findEquipment("Riot Launcher")!.price;
    expect(pawnValue({ name: "Riot Launcher", type: "weapon", tier: 1 })).toBe(
      Math.floor(price * PAWN_PAYOUT_RATIO)
    );
  });

  it("always pays less than the item cost to buy", () => {
    const value = pawnValue({ name: "B21 Sidearm", type: "weapon", tier: 1 });
    expect(value).not.toBeNull();
    expect(value!).toBeLessThan(findEquipment("B21 Sidearm")!.price);
  });

  it("prices armory and drop items from the armory price list", () => {
    expect(pawnValue({ name: "Void Aegis Mk III", type: "shield", tier: 3 })).toBe(
      Math.floor(ARMORY_PRICES[3] * PAWN_PAYOUT_RATIO)
    );
  });

  it("refuses equipment the vendor does not sell, so granted gear can't be cashed out", () => {
    const rare = ALL_EQUIPMENT.find((e) => !e.purchasable && e.price > 0)!;
    expect(pawnValue({ name: rare.name, type: rare.slot, tier: 1 })).toBeNull();
  });

  it("refuses special cards", () => {
    const card = SPECIAL_ITEMS.GOD_CARD;
    expect(pawnValue({ name: card.name, type: card.type, tier: card.tier })).toBeNull();
  });

  it("refuses unknown items instead of paying a default", () => {
    expect(pawnValue({ name: "Mystery Box", type: "weapon", tier: 7 })).toBeNull();
  });

  it("refuses an item whose type does not match its catalogue slot", () => {
    expect(pawnValue({ name: "Riot Launcher", type: "special", tier: 1 })).toBeNull();
    expect(pawnValue({ name: "Riot Launcher", type: "armor", tier: 1 })).toBeNull();
  });
});
