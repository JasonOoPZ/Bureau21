import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CROPS, PROPERTIES, RP_BONUS_LEGENDARY, RP_BONUS_PREMIUM, RP_PER_HARVEST } from "@/lib/hydroponics/config";
import { createInitialState, harvestPlot, inventoryKey, processOfflineProgress } from "@/lib/hydroponics/engine";
import { MAX_INVENTORY_PER_KEY, MAX_RESEARCH_POINTS, maxPlotYield, sanitizeState } from "@/lib/hydroponics/server-sanitize";
import type { HydroponicsGameState, PlotState, StaffMember } from "@/lib/hydroponics/types";

const NOW = new Date("2026-06-01T00:00:00Z").getTime();
const HOUR = 60 * 60 * 1000;
const MARIJUANA = CROPS.find((c) => c.id === "marijuana")!;

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

function grownPlot(overrides: Partial<PlotState> = {}): PlotState {
  return {
    id: "p1_0",
    propertyId: "p1",
    plotType: "indoor",
    cropId: "marijuana",
    plantedAt: NOW - 2 * HOUR,
    growthMs: HOUR,
    yieldAmount: 10,
    qualityTier: 2,
    harvested: false,
    ...overrides,
  };
}

function stateWith(plots: PlotState[], extra: Partial<HydroponicsGameState> = {}): HydroponicsGameState {
  const base = createInitialState();
  return { ...base, properties: [{ id: "p1", plots, equipment: {} }], ...extra };
}

function staff(overrides: Partial<StaffMember>): StaffMember {
  return { id: "s1", name: "Ana", role: "gardener", skillLevel: 1, wagePerHour: 5, assignedPropertyId: "p1", ...overrides };
}

describe("harvestPlot", () => {
  it("returns null for an empty, already harvested or still growing plot", () => {
    const state = stateWith([]);
    expect(harvestPlot(grownPlot({ cropId: null }), state, NOW)).toBeNull();
    expect(harvestPlot(grownPlot({ plantedAt: null }), state, NOW)).toBeNull();
    expect(harvestPlot(grownPlot({ harvested: true }), state, NOW)).toBeNull();
    expect(harvestPlot(grownPlot({ plantedAt: NOW - HOUR + 1 }), state, NOW)).toBeNull();
  });

  it("harvests exactly when growth completes", () => {
    const result = harvestPlot(grownPlot({ plantedAt: NOW - HOUR }), stateWith([]), NOW);
    expect(result).toEqual({ cropId: "marijuana", qualityTier: 2, amount: 10, rp: RP_PER_HARVEST });
  });

  it("awards bonus research for premium and legendary tiers", () => {
    const state = stateWith([]);
    expect(harvestPlot(grownPlot({ qualityTier: 3 }), state, NOW)?.rp).toBe(RP_PER_HARVEST + RP_BONUS_PREMIUM);
    expect(harvestPlot(grownPlot({ qualityTier: 5 }), state, NOW)?.rp).toBe(
      RP_PER_HARVEST + RP_BONUS_PREMIUM + RP_BONUS_LEGENDARY
    );
  });

  it("defaults a missing quality tier to 1", () => {
    expect(harvestPlot(grownPlot({ qualityTier: null }), stateWith([]), NOW)?.qualityTier).toBe(1);
  });

  it("applies live bumper (x3) and wild strain (legendary) events for that property only", () => {
    const events = [
      { eventDefId: "bumper", propertyId: "p1", expiresAt: NOW + HOUR },
      { eventDefId: "wild_strain", propertyId: "p1", expiresAt: NOW + HOUR },
    ];
    const state = stateWith([], { activeEvents: events as HydroponicsGameState["activeEvents"] });
    expect(harvestPlot(grownPlot(), state, NOW)).toMatchObject({ amount: 30, qualityTier: 5 });
    expect(harvestPlot(grownPlot({ propertyId: "p2" }), state, NOW)).toMatchObject({ amount: 10, qualityTier: 2 });
  });

  it("ignores expired events", () => {
    const events = [{ eventDefId: "bumper", propertyId: "p1", expiresAt: NOW }];
    const state = stateWith([], { activeEvents: events as HydroponicsGameState["activeEvents"] });
    expect(harvestPlot(grownPlot(), state, NOW)?.amount).toBe(10);
  });
});

describe("processOfflineProgress", () => {
  it("does nothing under one minute offline except stamping lastOnline", () => {
    const state = stateWith([grownPlot()], { lastOnline: NOW - 59_000 });
    const result = processOfflineProgress(state, 1_000, NOW);
    expect(result.creditsDelta).toBe(0);
    expect(result.report.autoHarvests).toBe(0);
    expect(result.state.lastOnline).toBe(NOW);
    expect(result.state.properties[0].plots[0].harvested).toBe(false);
  });

  it("auto-harvests finished plots into inventory and leaves growing ones", () => {
    const plots = [grownPlot(), grownPlot({ id: "p1_1", plantedAt: NOW - 10 * 60_000 })];
    const state = stateWith(plots, { lastOnline: NOW - 2 * HOUR });
    const { state: next, report } = processOfflineProgress(state, 0, NOW);

    expect(report.autoHarvests).toBe(1);
    expect(report.cropsSummary).toEqual({ marijuana: 10 });
    expect(next.inventory[inventoryKey("marijuana", 2)]).toBe(10);
    expect(next.properties[0].plots[0]).toMatchObject({ harvested: true, cropId: null });
    expect(next.properties[0].plots[1]).toMatchObject({ harvested: false, cropId: "marijuana" });
    expect(next.totalHarvests).toBe(1);
    expect(next.researchPoints).toBe(RP_PER_HARVEST);
  });

  it("does not mutate the input state", () => {
    const state = stateWith([grownPlot()], { lastOnline: NOW - 2 * HOUR });
    const snapshot = structuredClone(state);
    processOfflineProgress(state, 0, NOW);
    expect(state).toEqual(snapshot);
  });

  it("replants with a gardener assigned to the property", () => {
    const state = stateWith([grownPlot()], { lastOnline: NOW - 2 * HOUR, staff: [staff({})] });
    const { state: next, report } = processOfflineProgress(state, 1_000_000, NOW);
    expect(report.autoReplants).toBe(1);
    expect(next.properties[0].plots[0]).toMatchObject({ cropId: "marijuana", harvested: false });
  });

  it("deducts wages for the elapsed hours", () => {
    const state = stateWith([], { lastOnline: NOW - 3 * HOUR, staff: [staff({ wagePerHour: 10 })] });
    const result = processOfflineProgress(state, 1_000, NOW);
    expect(result.report.wagesDeducted).toBe(30);
    expect(result.creditsDelta).toBe(-30);
  });

  it("caps the offline window at 24h without the logistics tech", () => {
    const state = stateWith([], { lastOnline: NOW - 100 * HOUR, staff: [staff({ wagePerHour: 10 })] });
    const result = processOfflineProgress(state, 1_000_000, NOW);
    expect(result.report.elapsedHours).toBe(24);
    expect(result.report.wagesDeducted).toBe(240);
  });

  it("never charges more than the pilot can pay: fires highest earners first", () => {
    const crew = [
      staff({ id: "a", name: "Cheap", wagePerHour: 5 }),
      staff({ id: "b", name: "Pricey", wagePerHour: 20, role: "botanist" }),
    ];
    const state = stateWith([], { lastOnline: NOW - 2 * HOUR, staff: crew });
    const result = processOfflineProgress(state, 15, NOW);
    expect(result.report.firedStaff).toEqual(["Pricey"]);
    expect(result.report.wagesDeducted).toBe(10);
    expect(-result.creditsDelta).toBeLessThanOrEqual(15);
    expect(result.state.staff.map((s) => s.id)).toEqual(["a"]);
  });

  it("drops expired events and advances all clocks to now", () => {
    const events = [{ eventDefId: "bumper", propertyId: "p1", expiresAt: NOW - 1 }];
    const state = stateWith([], { lastOnline: NOW - 2 * HOUR, activeEvents: events as HydroponicsGameState["activeEvents"] });
    const { state: next } = processOfflineProgress(state, 0, NOW);
    expect(next.activeEvents).toEqual([]);
    expect(next).toMatchObject({ lastOnline: NOW, lastSave: NOW, lastWageDeduction: NOW });
  });
});

describe("sanitizeState", () => {
  it("returns a fresh state for garbage or a state without properties", () => {
    for (const raw of [null, 42, "x", [], {}, { properties: [{ id: "nope" }] }]) {
      const result = sanitizeState(raw, NOW);
      expect(result.properties.map((p) => p.id)).toEqual(["p1"]);
      expect(result.inventory).toEqual({});
    }
  });

  it("drops unknown properties and rebuilds plots to the canonical count", () => {
    const result = sanitizeState({ properties: [{ id: "p1", plots: [] }, { id: "fake", plots: [] }] }, NOW);
    expect(result.properties).toHaveLength(1);
    expect(result.properties[0].plots).toHaveLength(PROPERTIES[0].plotCount);
  });

  it("clamps forged plot yield, quality and growth time", () => {
    const raw = {
      properties: [{ id: "p1", plots: [{ cropId: "marijuana", plantedAt: NOW - HOUR, growthMs: 1, yieldAmount: 1e9, qualityTier: 99 }] }],
    };
    const plot = sanitizeState(raw, NOW).properties[0].plots[0];
    expect(plot.yieldAmount).toBe(maxPlotYield(MARIJUANA));
    expect(plot.qualityTier).toBe(5);
    expect(plot.growthMs).toBe(60_000);
  });

  it("replaces future or invalid timestamps with now", () => {
    const raw = {
      properties: [{ id: "p1", plots: [{ cropId: "marijuana", plantedAt: NOW + HOUR }] }],
      lastOnline: NOW + 10 * HOUR,
      seasonEpoch: -5,
      lastWageDeduction: Number.NaN,
    };
    const result = sanitizeState(raw, NOW);
    expect(result.properties[0].plots[0].plantedAt).toBe(NOW);
    expect(result).toMatchObject({ lastOnline: NOW, seasonEpoch: NOW, lastWageDeduction: NOW });
  });

  it("clamps inventory stacks and drops unknown keys", () => {
    const raw = {
      properties: [{ id: "p1" }],
      inventory: { [inventoryKey("marijuana", 2)]: 1e12, "gold:1": 5, [inventoryKey("marijuana", 9)]: 5, [inventoryKey("salvia", 1)]: -4 },
    };
    expect(sanitizeState(raw, NOW).inventory).toEqual({ [inventoryKey("marijuana", 2)]: MAX_INVENTORY_PER_KEY });
  });

  it("clamps market prices to each crop's volatility band", () => {
    const raw = { properties: [{ id: "p1" }], marketPrices: { marijuana: 1e9, salvia: -1, peyote: "x" } };
    const { marketPrices } = sanitizeState(raw, NOW);
    expect(marketPrices.marijuana).toBeCloseTo(MARIJUANA.basePrice * (1 + MARIJUANA.volatility));
    const salvia = CROPS.find((c) => c.id === "salvia")!;
    expect(marketPrices.salvia).toBeCloseTo(salvia.basePrice * (1 - salvia.volatility));
    expect(marketPrices.peyote).toBe(CROPS.find((c) => c.id === "peyote")!.basePrice);
  });

  it("never lets a negative or discounted-below-minimum wage turn payroll into income", () => {
    const raw = {
      properties: [{ id: "p1" }],
      staff: [
        { id: "a", name: "Neg", role: "harvester", skillLevel: 1, wagePerHour: -1_000, assignedPropertyId: "p1" },
        { id: "b", name: "Rich", role: "harvester", skillLevel: 1, wagePerHour: 1e9, assignedPropertyId: "elsewhere" },
      ],
    };
    const staffOut = sanitizeState(raw, NOW).staff;
    expect(staffOut[0].wagePerHour).toBe(Math.round(10 * 0.75));
    expect(staffOut[1].wagePerHour).toBe(10);
    expect(staffOut[1].assignedPropertyId).toBeNull();
  });

  it("drops unknown roles and duplicate staff ids", () => {
    const raw = {
      properties: [{ id: "p1" }],
      staff: [
        { id: "a", role: "wizard" },
        { id: "b", role: "gardener" },
        { id: "b", role: "gardener" },
      ],
    };
    expect(sanitizeState(raw, NOW).staff.map((s) => s.id)).toEqual(["b"]);
  });

  it("clears forged active events, unknown tech and clamps research points", () => {
    const raw = {
      properties: [{ id: "p1" }],
      activeEvents: [{ eventDefId: "bumper", propertyId: "p1", expiresAt: NOW + HOUR }],
      techUnlocked: ["agro1", "godmode"],
      researchPoints: 1e12,
      totalCreditsEarned: -50,
    };
    const result = sanitizeState(raw, NOW);
    expect(result.activeEvents).toEqual([]);
    expect(result.techUnlocked).toEqual(["agro1"]);
    expect(result.researchPoints).toBe(MAX_RESEARCH_POINTS);
    expect(result.totalCreditsEarned).toBe(0);
  });
});
