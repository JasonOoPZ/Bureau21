import { findEquipment, type EquipmentDef } from "@/lib/equipment-data";

/**
 * Gear issued at enrollment (equipment-data.ts: "Issued at enrollment").
 * Rows mirror what the armory would create on purchase, already equipped.
 * Only used when a pilot row is first created, so it is never regranted.
 */
const STARTER_GEAR = ["Standard Baton", "Trainee Vest"] as const;
const GRAY_TIER = 1;

export interface StarterGearItem {
  name: string;
  type: EquipmentDef["slot"];
  tier: number;
  bonusType: "atk" | "def";
  bonusAmt: number;
  equipped: true;
}

export function starterGearItems(): StarterGearItem[] {
  return STARTER_GEAR.map((name) => {
    const equip = findEquipment(name);
    if (!equip) throw new Error(`Starter gear "${name}" is missing from the equipment catalog.`);
    return {
      name: equip.name,
      type: equip.slot,
      tier: GRAY_TIER,
      bonusType: equip.slot === "weapon" ? "atk" : "def",
      bonusAmt: equip.stat,
      equipped: true,
    };
  });
}
