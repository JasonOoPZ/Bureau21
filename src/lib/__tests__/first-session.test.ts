import { describe, expect, it } from "vitest";
import { firstSessionSteps, type FirstSessionInput } from "@/lib/first-session";

const fresh: FirstSessionInput = {
  level: 1,
  unspentPoints: 0,
  lastOutpostClaim: null,
  lastGymAt: null,
  gymLogCount: 0,
  completedMissionCount: 0,
  battleLogCount: 0,
  lastSimTrainAt: null,
};

const done = (input: FirstSessionInput) =>
  Object.fromEntries(firstSessionSteps(input).map((s) => [s.id, s.done]));

describe("firstSessionSteps", () => {
  it("starts with every step open", () => {
    const steps = firstSessionSteps(fresh);
    expect(steps).toHaveLength(5);
    expect(steps.every((s) => !s.done)).toBe(true);
    expect(steps.every((s) => s.href.startsWith("/"))).toBe(true);
  });

  it("detects the outpost claim", () => {
    expect(done({ ...fresh, lastOutpostClaim: new Date() }).outpost).toBe(true);
  });

  it("detects gym training from either the timer or a log", () => {
    expect(done({ ...fresh, lastGymAt: new Date() }).gym).toBe(true);
    expect(done({ ...fresh, gymLogCount: 1 }).gym).toBe(true);
  });

  it("counts stat points as spent only after some were earned and used", () => {
    expect(done({ ...fresh, level: 1 }).stats).toBe(false);
    expect(done({ ...fresh, level: 2, unspentPoints: 8 }).stats).toBe(false);
    expect(done({ ...fresh, level: 2, unspentPoints: 3 }).stats).toBe(true);
  });

  it("detects a completed contract", () => {
    expect(done({ ...fresh, completedMissionCount: 1 }).contract).toBe(true);
  });

  it("detects a battle or a simulator session", () => {
    expect(done({ ...fresh, battleLogCount: 2 }).battle).toBe(true);
    expect(done({ ...fresh, lastSimTrainAt: new Date() }).battle).toBe(true);
  });
});
