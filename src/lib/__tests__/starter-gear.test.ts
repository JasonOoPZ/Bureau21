import { describe, expect, it } from "vitest";
import { findEquipment } from "@/lib/equipment-data";
import { starterGearItems } from "@/lib/starter-gear";

describe("starterGearItems", () => {
  it("issues the Standard Baton and Trainee Vest, equipped", () => {
    const items = starterGearItems();
    expect(items.map((i) => i.name)).toEqual(["Standard Baton", "Trainee Vest"]);
    expect(items.every((i) => i.equipped)).toBe(true);
  });

  it("matches the armory catalog stats, as if bought there", () => {
    const [baton, vest] = starterGearItems();
    expect(baton).toMatchObject({ type: "weapon", tier: 1, bonusType: "atk", bonusAmt: findEquipment("Standard Baton")!.stat });
    expect(vest).toMatchObject({ type: "armor", tier: 1, bonusType: "def", bonusAmt: findEquipment("Trainee Vest")!.stat });
  });

  it("returns fresh objects each call", () => {
    expect(starterGearItems()[0]).not.toBe(starterGearItems()[0]);
  });
});
