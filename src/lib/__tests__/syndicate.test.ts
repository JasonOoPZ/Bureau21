import { describe, expect, it } from "vitest";
import {
  SYNDICATE_CREATE_MAX_PER_DAY,
  SYNDICATE_CREATION_COST,
  SYNDICATE_MEMBERSHIP_MAX_PER_DAY,
  syndicateLimitKeys,
} from "@/lib/syndicate";

const DAY_MS = 24 * 60 * 60_000;

describe("syndicate economy constants", () => {
  it("charges a real founding fee so name/tag squatting costs something", () => {
    expect(SYNDICATE_CREATION_COST).toBe(1_000);
  });
});

describe("syndicateLimitKeys", () => {
  it("counts create against both the create budget and the shared membership budget", () => {
    expect(syndicateLimitKeys("create", "u1")).toEqual([
      { key: "syndicate:create:u1", max: SYNDICATE_CREATE_MAX_PER_DAY, windowMs: DAY_MS },
      { key: "syndicate:membership:u1", max: SYNDICATE_MEMBERSHIP_MAX_PER_DAY, windowMs: DAY_MS },
    ]);
  });

  it("counts join and leave against the shared membership budget only", () => {
    for (const action of ["join", "leave"] as const) {
      expect(syndicateLimitKeys(action, "u1")).toEqual([
        { key: "syndicate:membership:u1", max: SYNDICATE_MEMBERSHIP_MAX_PER_DAY, windowMs: DAY_MS },
      ]);
    }
  });

  it("caps a create/leave/re-create loop well below its old unlimited rate", () => {
    // Each loop iteration is a create plus a leave: two membership changes.
    expect(SYNDICATE_MEMBERSHIP_MAX_PER_DAY / 2).toBeLessThanOrEqual(5);
    expect(SYNDICATE_CREATE_MAX_PER_DAY).toBeLessThanOrEqual(3);
  });
});
