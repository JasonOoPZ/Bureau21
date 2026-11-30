import { describe, expect, it } from "vitest";
import { diffPilotStats, formatStatDelta, type PilotStatSnapshot } from "@/lib/ui-stat-deltas";

const base: PilotStatSnapshot = { level: 3, xp: 120, credits: 500, fuel: 40, hull: 90 };

describe("diffPilotStats", () => {
  it("reports gains and losses in a stable order and skips unchanged stats", () => {
    const result = diffPilotStats(base, { ...base, credits: 512, xp: 150, fuel: 35 });
    expect(result).toEqual({
      deltas: [
        { stat: "credits", amount: 12 },
        { stat: "xp", amount: 30 },
        { stat: "fuel", amount: -5 },
      ],
      levelUpTo: null,
    });
  });

  it("flags a level-up and drops the misleading XP difference", () => {
    const result = diffPilotStats(base, { ...base, level: 4, xp: 10, credits: 520 });
    expect(result.levelUpTo).toBe(4);
    expect(result.deltas).toEqual([{ stat: "credits", amount: 20 }]);
  });

  it("returns nothing when no stat moved", () => {
    expect(diffPilotStats(base, { ...base })).toEqual({ deltas: [], levelUpTo: null });
  });
});

describe("formatStatDelta", () => {
  it("formats signed amounts with units", () => {
    expect(formatStatDelta({ stat: "credits", amount: 12 })).toBe("+12 credits");
    expect(formatStatDelta({ stat: "xp", amount: 30 })).toBe("+30 XP");
    expect(formatStatDelta({ stat: "fuel", amount: -5 })).toBe("−5 fuel");
    expect(formatStatDelta({ stat: "hull", amount: -8 })).toBe("−8% hull");
    expect(formatStatDelta({ stat: "credits", amount: 1500 })).toBe("+1,500 credits");
  });
});
