import { describe, expect, it } from "vitest";
import { getCurrentSeason } from "@/lib/constants";
import {
  isSeasonId,
  normalizeSeasonGain,
  parseLeaderboardQuery,
  previousSeason,
  seasonGainForSide,
  seasonLabel,
  seasonOrderBy,
  seasonWhereScored,
} from "@/lib/seasons";

const at = (iso: string) => new Date(iso);

describe("getCurrentSeason (HKT month boundaries)", () => {
  it("is still November one millisecond before midnight HKT on 1 December", () => {
    // 2026-12-01 00:00 HKT is 2026-11-30 16:00 UTC.
    expect(getCurrentSeason(at("2026-11-30T15:59:59.999Z"))).toBe("2026-11");
  });

  it("rolls over to December at exactly midnight HKT", () => {
    expect(getCurrentSeason(at("2026-11-30T16:00:00.000Z"))).toBe("2026-12");
  });

  it("is already December in HKT while it is still 30 November in UTC", () => {
    expect(getCurrentSeason(at("2026-11-30T20:00:00.000Z"))).toBe("2026-12");
  });

  it("crosses the year boundary at midnight HKT on 1 January", () => {
    expect(getCurrentSeason(at("2026-12-31T15:59:59.999Z"))).toBe("2026-12");
    expect(getCurrentSeason(at("2026-12-31T16:00:00.000Z"))).toBe("2027-01");
  });

  it("handles the end of February in a leap year", () => {
    expect(getCurrentSeason(at("2028-02-29T15:59:59.999Z"))).toBe("2028-02");
    expect(getCurrentSeason(at("2028-02-29T16:00:00.000Z"))).toBe("2028-03");
  });
});

describe("season ids", () => {
  it("accepts YYYY-MM with months 01 to 12 only", () => {
    expect(isSeasonId("2026-12")).toBe(true);
    expect(isSeasonId("2026-01")).toBe(true);
    expect(isSeasonId("2026-13")).toBe(false);
    expect(isSeasonId("2026-00")).toBe(false);
    expect(isSeasonId("2026-1")).toBe(false);
    expect(isSeasonId("2026-12; DROP")).toBe(false);
    expect(isSeasonId(null)).toBe(false);
  });

  it("steps back one month, across a year", () => {
    expect(previousSeason("2026-12")).toBe("2026-11");
    expect(previousSeason("2026-10")).toBe("2026-09");
    expect(previousSeason("2027-01")).toBe("2026-12");
  });

  it("labels a season with the month name", () => {
    expect(seasonLabel("2026-12")).toBe("December 2026");
    expect(seasonLabel("2027-01")).toBe("January 2027");
  });

  it("refuses to compute from a malformed id", () => {
    expect(() => previousSeason("2026-13")).toThrow();
    expect(() => seasonLabel("garbage")).toThrow();
  });
});

describe("normalizeSeasonGain", () => {
  it("keeps positive whole numbers", () => {
    expect(normalizeSeasonGain({ pvpWins: 1, xpEarned: 40, creditsEarned: 250 })).toEqual({
      pvpWins: 1,
      pvpLosses: 0,
      xpEarned: 40,
      creditsEarned: 250,
    });
  });

  it("counts negative amounts (fines, lost fights, warp costs) as zero", () => {
    expect(normalizeSeasonGain({ xpEarned: 5, creditsEarned: -300 })).toEqual({
      pvpWins: 0,
      pvpLosses: 0,
      xpEarned: 5,
      creditsEarned: 0,
    });
  });

  it("floors fractions and clamps to Int32", () => {
    const delta = normalizeSeasonGain({ xpEarned: 2.9, creditsEarned: 10 ** 12 });
    expect(delta?.xpEarned).toBe(2);
    expect(delta?.creditsEarned).toBe(2_147_483_647);
  });

  it("treats NaN and Infinity as nothing", () => {
    expect(normalizeSeasonGain({ xpEarned: Number.NaN, creditsEarned: Number.POSITIVE_INFINITY })).toBeNull();
  });

  it("returns null when there is nothing to write", () => {
    expect(normalizeSeasonGain({})).toBeNull();
    expect(normalizeSeasonGain({ creditsEarned: -5, xpEarned: 0 })).toBeNull();
  });
});

describe("seasonGainForSide", () => {
  it("records a win with its XP and credits", () => {
    expect(seasonGainForSide(true, 30, 120)).toEqual({ pvpWins: 1, pvpLosses: 0, xpEarned: 30, creditsEarned: 120 });
  });

  it("records a loss; the credits lost do not count", () => {
    const gain = seasonGainForSide(false, 5, -120);
    expect(gain).toEqual({ pvpWins: 0, pvpLosses: 1, xpEarned: 5, creditsEarned: -120 });
    expect(normalizeSeasonGain(gain)).toEqual({ pvpWins: 0, pvpLosses: 1, xpEarned: 5, creditsEarned: 0 });
  });
});

describe("parseLeaderboardQuery", () => {
  const NOW = at("2026-12-01T03:00:00.000Z"); // 11:00 HKT, 1 December
  const parse = (qs: string) => parseLeaderboardQuery(new URLSearchParams(qs), NOW);

  it("defaults to the current season's PvP board", () => {
    expect(parse("")).toEqual({ scope: "season", seasonId: "2026-12", category: "pvp" });
  });

  it("keeps a valid past season and category", () => {
    expect(parse("season=2026-11&category=wealth")).toEqual({ scope: "season", seasonId: "2026-11", category: "wealth" });
  });

  it("falls back to the current season for a future or malformed season", () => {
    const current = { scope: "season", seasonId: "2026-12", category: "pvp" };
    expect(parse("season=2027-01")).toEqual(current);
    expect(parse("season=2026-13")).toEqual(current);
    expect(parse("season=x")).toEqual(current);
  });

  it("does not offer the all-time-only 'overall' board for a season", () => {
    expect(parse("category=overall")).toEqual({ scope: "season", seasonId: "2026-12", category: "pvp" });
  });

  it("serves the all-time boards, defaulting to overall", () => {
    expect(parse("scope=alltime")).toEqual({ scope: "alltime", category: "overall" });
    expect(parse("scope=alltime&category=xp")).toEqual({ scope: "alltime", category: "xp" });
  });

  it("ignores prototype keys as categories", () => {
    expect(parse("scope=alltime&category=toString").category).toBe("overall");
    expect(parse("category=__proto__").category).toBe("pvp");
  });
});

describe("season ranking order", () => {
  it("ranks PvP by wins, then fewer losses, then XP, then a stable id", () => {
    expect(seasonOrderBy("pvp")).toEqual([
      { pvpWins: "desc" },
      { pvpLosses: "asc" },
      { xpEarned: "desc" },
      { pilotId: "asc" },
    ]);
  });

  it("ranks XP and credits boards by their own stat", () => {
    expect(seasonOrderBy("xp")).toEqual([{ xpEarned: "desc" }, { pilotId: "asc" }]);
    expect(seasonOrderBy("wealth")).toEqual([{ creditsEarned: "desc" }, { pilotId: "asc" }]);
  });

  it("lists only pilots who scored on the board", () => {
    expect(seasonWhereScored("pvp")).toEqual({ pvpWins: { gt: 0 } });
    expect(seasonWhereScored("wealth")).toEqual({ creditsEarned: { gt: 0 } });
  });
});
