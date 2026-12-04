import { describe, expect, it } from "vitest";
import { GAME_CONSTANTS } from "@/lib/constants";
import {
  formatUnlocksIn,
  getAccountAgeDays,
  getDistrictLock,
  getRouteLock,
  STATION_UNLOCK_DAYS,
} from "@/lib/station-locks";

describe("getAccountAgeDays", () => {
  it("counts whole elapsed days", () => {
    const created = new Date("2026-01-01T12:00:00Z");
    expect(getAccountAgeDays(created, new Date("2026-01-01T23:59:00Z"))).toBe(0);
    expect(getAccountAgeDays(created, new Date("2026-01-02T12:00:00Z"))).toBe(1);
    expect(getAccountAgeDays(created.toISOString(), new Date("2026-01-09T13:00:00Z"))).toBe(8);
  });

  it("never goes negative when the clock is behind", () => {
    expect(getAccountAgeDays(new Date("2026-01-02"), new Date("2026-01-01"))).toBe(0);
  });
});

describe("getDistrictLock", () => {
  it("treats a null unlock day as always open", () => {
    expect(getDistrictLock(null, 0)).toEqual({ locked: false, unlockDay: null, daysRemaining: 0 });
  });

  it("locks until the unlock day and reports days remaining", () => {
    expect(getDistrictLock(8, 3)).toEqual({ locked: true, unlockDay: 8, daysRemaining: 5 });
    expect(getDistrictLock(8, 7).daysRemaining).toBe(1);
  });

  it("opens on the unlock day itself", () => {
    expect(getDistrictLock(8, 8).locked).toBe(false);
    expect(getDistrictLock(8, 30).locked).toBe(false);
  });
});

describe("getRouteLock", () => {
  it("uses the shared station schedule", () => {
    const day = GAME_CONSTANTS.UNLOCK_UNDERBELLY_DAY;
    expect(STATION_UNLOCK_DAYS["/station/underbelly"]).toBe(day);
    expect(getRouteLock("/station/underbelly", 0)).toMatchObject({ locked: true, daysRemaining: day });
    expect(getRouteLock("/station/underbelly", day).locked).toBe(false);
  });

  it("never locks routes outside the station schedule", () => {
    expect(getRouteLock("/gym", 0).locked).toBe(false);
    expect(getRouteLock("/station", 0).locked).toBe(false);
  });
});

describe("formatUnlocksIn", () => {
  it("pluralises days", () => {
    expect(formatUnlocksIn(1)).toBe("Unlocks in 1 day");
    expect(formatUnlocksIn(4)).toBe("Unlocks in 4 days");
  });
});
