import { findEquipment } from "./equipment-data";
import { ARMORY_PRICES, ITEM_TEMPLATES } from "./item-data";

/** The pawn shop pays this share of what an item costs to buy. */
export const PAWN_PAYOUT_RATIO = 0.4;

export interface PawnableItem {
  name: string;
  type: string;
  tier: number;
}

/** What the item costs from its shop, or null if it is not a catalogue item. */
function catalogPrice(item: PawnableItem): number | null {
  if (item.type === "special") return null;

  const equipment = findEquipment(item.name);
  if (equipment) {
    // Only gear the vendor sells has a price anyone paid; granted gear is refused.
    return equipment.purchasable && equipment.slot === item.type ? equipment.price : null;
  }

  const template = ITEM_TEMPLATES.find((t) => t.name === item.name && t.type === item.type);
  if (template) return ARMORY_PRICES[template.tier] ?? null;

  return null;
}

/**
 * Credits the pawn shop pays for an item, or null when it will not buy it:
 * special cards, unknown items and anything free (starter gear) are refused,
 * so selling can never be worth more than buying.
 */
export function pawnValue(item: PawnableItem): number | null {
  const price = catalogPrice(item);
  if (price === null || price <= 0) return null;
  const value = Math.floor(price * PAWN_PAYOUT_RATIO);
  return value > 0 ? value : null;
}
