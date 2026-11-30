import { describe, expect, it } from "vitest";
import {
  DAILY_CONTRACT_POOL,
  battleContractAction,
  DAILY_CONTRACTS_PER_DAY,
  contractStatus,
  dailyContractTitle,
  dailyContractViews,
  isDailyContractTitle,
  missingDailyTemplates,
  parseDailyContractTitle,
  pickDailyContracts,
  picksForAction,
} from "@/lib/daily-contracts";
import { hktDateKey } from "@/lib/hkt";

type Row = {
  id: string;
  title: string;
  description: string;
  currentCount: number;
  targetCount: number;
  completed: boolean;
  rewardXp: number;
  rewardCredits: number;
  createdAt: Date;
};

function row(overrides: Partial<Row> & { title: string }): Row {
  return {
    id: overrides.title,
    description: "",
    currentCount: 0,
    targetCount: 3,
    completed: false,
    rewardXp: 50,
    rewardCredits: 100,
    createdAt: new Date("2026-11-30T00:00:00Z"),
    ...overrides,
  };
}

describe("hktDateKey", () => {
  it("uses the Hong Kong calendar date, not UTC", () => {
    // 2026-11-30 17:00 UTC is already 2026-12-01 01:00 in Hong Kong.
    expect(hktDateKey(new Date("2026-11-30T17:00:00Z"))).toBe("2026-12-01");
    expect(hktDateKey(new Date("2026-11-30T15:59:59Z"))).toBe("2026-11-30");
  });
});

describe("daily contract pool", () => {
  it("has about ten templates with unique keys", () => {
    expect(DAILY_CONTRACT_POOL.length).toBeGreaterThanOrEqual(10);
    const keys = new Set(DAILY_CONTRACT_POOL.map((t) => t.key));
    expect(keys.size).toBe(DAILY_CONTRACT_POOL.length);
  });

  it("keeps every reward modest and positive", () => {
    for (const template of DAILY_CONTRACT_POOL) {
      expect(template.target).toBeGreaterThan(0);
      expect(template.rewardCredits).toBeGreaterThan(0);
      expect(template.rewardCredits).toBeLessThanOrEqual(300);
      expect(template.rewardXp).toBeGreaterThan(0);
      expect(template.rewardXp).toBeLessThanOrEqual(120);
    }
  });

  it("uses keys without the title separator", () => {
    for (const template of DAILY_CONTRACT_POOL) expect(template.key).not.toContain(":");
  });

  it("includes gym training and PvP win contracts", () => {
    const gym = DAILY_CONTRACT_POOL.find((t) => t.action === "gym");
    const pvp = DAILY_CONTRACT_POOL.find((t) => t.action === "pvp_win");
    expect(gym).toBeDefined();
    expect(pvp).toBeDefined();
    // Three strength/speed sessions (8 energy each) fit the base 25 energy.
    expect(gym!.target * 8).toBeLessThanOrEqual(25);
    expect(pvp!.target).toBe(1);
  });

  it("deals the gym and PvP contracts to some pilots on some day", () => {
    const dealt = new Set<string>();
    for (let day = 1; day <= 28; day++) {
      const dateKey = `2026-12-${String(day).padStart(2, "0")}`;
      for (const t of pickDailyContracts(`pilot-${day}`, dateKey)) dealt.add(t.action);
    }
    expect(dealt.has("gym")).toBe(true);
    expect(dealt.has("pvp_win")).toBe(true);
  });
});

describe("battleContractAction", () => {
  it("credits the attacker's win only", () => {
    expect(battleContractAction("attacker")).toBe("pvp_win");
    expect(battleContractAction("defender")).toBeNull();
    expect(battleContractAction("draw")).toBeNull();
  });
});

describe("titles", () => {
  it("round-trips a dated title", () => {
    const title = dailyContractTitle("2026-11-30", "patrol");
    expect(title).toBe("Daily:2026-11-30:patrol");
    expect(parseDailyContractTitle(title)).toEqual({ dateKey: "2026-11-30", key: "patrol" });
    expect(isDailyContractTitle(title)).toBe(true);
  });

  it("does not treat the permanent missions as dailies", () => {
    expect(isDailyContractTitle("Patrol Duty")).toBe(false);
    expect(parseDailyContractTitle("Patrol Duty")).toBeNull();
    expect(parseDailyContractTitle("Daily:garbage")).toBeNull();
  });
});

describe("pickDailyContracts", () => {
  it("is deterministic for a pilot and day", () => {
    const a = pickDailyContracts("pilot-1", "2026-11-30");
    const b = pickDailyContracts("pilot-1", "2026-11-30");
    expect(a.map((t) => t.key)).toEqual(b.map((t) => t.key));
  });

  it("picks three distinct contracts", () => {
    const picks = pickDailyContracts("pilot-1", "2026-11-30");
    expect(picks).toHaveLength(DAILY_CONTRACTS_PER_DAY);
    expect(new Set(picks.map((t) => t.key)).size).toBe(DAILY_CONTRACTS_PER_DAY);
  });

  it("varies across days and pilots", () => {
    const seen = new Set<string>();
    for (let day = 1; day <= 20; day++) {
      const dateKey = `2026-12-${String(day).padStart(2, "0")}`;
      seen.add(pickDailyContracts("pilot-1", dateKey).map((t) => t.key).join(","));
      seen.add(pickDailyContracts(`pilot-${day}`, "2026-11-30").map((t) => t.key).join(","));
    }
    expect(seen.size).toBeGreaterThan(10);
  });

  it("never picks more than the pool holds", () => {
    const pool = DAILY_CONTRACT_POOL.slice(0, 2);
    expect(pickDailyContracts("p", "2026-11-30", pool)).toHaveLength(2);
  });

  it("does not mutate the pool", () => {
    const before = DAILY_CONTRACT_POOL.map((t) => t.key);
    pickDailyContracts("pilot-9", "2026-11-30");
    expect(DAILY_CONTRACT_POOL.map((t) => t.key)).toEqual(before);
  });
});

describe("picksForAction", () => {
  it("returns only today's contracts that the action advances", () => {
    const picks = pickDailyContracts("pilot-1", "2026-11-30");
    const action = picks[0]!.action;
    const matched = picksForAction(picks, action);
    expect(matched.length).toBeGreaterThan(0);
    expect(matched.every((t) => t.action === action)).toBe(true);
    expect(picksForAction(picks, "not-an-action")).toEqual([]);
  });
});

describe("missingDailyTemplates", () => {
  it("lists picks without a row for that day", () => {
    const picks = pickDailyContracts("pilot-1", "2026-11-30");
    const rows = [row({ title: dailyContractTitle("2026-11-30", picks[0]!.key) })];
    // yesterday's row for the same key does not count
    rows.push(row({ title: dailyContractTitle("2026-11-29", picks[1]!.key) }));
    const missing = missingDailyTemplates(rows, picks, "2026-11-30");
    expect(missing.map((t) => t.key)).toEqual([picks[1]!.key, picks[2]!.key]);
  });
});

describe("contractStatus", () => {
  it("is in progress below target, ready at target, claimed once completed", () => {
    expect(contractStatus({ currentCount: 1, targetCount: 3, completed: false })).toBe("in_progress");
    expect(contractStatus({ currentCount: 3, targetCount: 3, completed: false })).toBe("ready");
    expect(contractStatus({ currentCount: 3, targetCount: 3, completed: true })).toBe("claimed");
  });
});

describe("dailyContractViews", () => {
  it("shows only today's rows, in pick order, hiding past days and permanent missions", () => {
    const picks = pickDailyContracts("pilot-1", "2026-11-30");
    const rows = [
      row({ title: "Patrol Duty" }),
      row({ title: dailyContractTitle("2026-11-29", picks[0]!.key), currentCount: 9 }),
      row({ title: dailyContractTitle("2026-11-30", picks[2]!.key), currentCount: 1 }),
      row({ title: dailyContractTitle("2026-11-30", picks[0]!.key), currentCount: 3, targetCount: 3 }),
    ];
    const views = dailyContractViews(rows, picks, "2026-11-30");
    expect(views.map((v) => v.key)).toEqual([picks[0]!.key, picks[2]!.key]);
    expect(views[0]!.status).toBe("ready");
    expect(views[0]!.name).toBe(picks[0]!.name);
    expect(views[1]!.currentCount).toBe(1);
  });

  it("caps displayed progress at the target", () => {
    const picks = pickDailyContracts("pilot-1", "2026-11-30");
    const rows = [row({ title: dailyContractTitle("2026-11-30", picks[0]!.key), currentCount: 7, targetCount: 3 })];
    expect(dailyContractViews(rows, picks, "2026-11-30")[0]!.currentCount).toBe(3);
  });
});
