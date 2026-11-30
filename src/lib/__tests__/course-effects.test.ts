import { describe, expect, it } from "vitest";
import { COURSES } from "@/lib/courses";
import {
  ACTIVE_COURSE_SLUGS,
  COURSE_EFFECT_MAX,
  adjustCatchRoll,
  courseBonus,
  explorationXp,
  isCourseActive,
  mineOreYield,
  refineryCredits,
} from "@/lib/course-effects";

describe("course activity", () => {
  it("wires exactly four real courses", () => {
    expect(ACTIVE_COURSE_SLUGS).toHaveLength(4);
    for (const slug of ACTIVE_COURSE_SLUGS) {
      expect(COURSES.some((c) => c.slug === slug)).toBe(true);
      expect(isCourseActive(slug)).toBe(true);
    }
  });

  it("marks the rest as inactive", () => {
    expect(isCourseActive("probability")).toBe(false);
    expect(isCourseActive("tactical_warfare")).toBe(false);
    expect(isCourseActive("nope")).toBe(false);
  });

  it("flags active courses in the catalog", () => {
    for (const course of COURSES) {
      expect(course.active).toBe(isCourseActive(course.slug));
    }
  });
});

describe("courseBonus", () => {
  it("scales linearly from 0 to the cap at mastery", () => {
    expect(courseBonus("asteroid_mining", 0)).toBe(0);
    expect(courseBonus("asteroid_mining", 500)).toBeCloseTo(COURSE_EFFECT_MAX.asteroid_mining / 2);
    expect(courseBonus("asteroid_mining", 1000)).toBeCloseTo(COURSE_EFFECT_MAX.asteroid_mining);
  });

  it("clamps out-of-range points", () => {
    expect(courseBonus("asteroid_mining", -5)).toBe(0);
    expect(courseBonus("asteroid_mining", 99999)).toBeCloseTo(COURSE_EFFECT_MAX.asteroid_mining);
  });

  it("is zero for unwired courses", () => {
    expect(courseBonus("probability", 1000)).toBe(0);
  });

  it("never exceeds 15%", () => {
    for (const max of Object.values(COURSE_EFFECT_MAX)) expect(max).toBeLessThanOrEqual(0.15);
  });
});

describe("mineOreYield", () => {
  it("leaves the yield alone with no study", () => {
    expect(mineOreYield(5, 0, () => 0)).toBe(5);
  });

  it("adds the whole part of the bonus and rolls the fraction", () => {
    // 50 ore * 10% = 5 extra exactly
    expect(mineOreYield(50, 1000, () => 0.99)).toBe(55);
    // 5 ore * 10% = 0.5 extra: low roll rounds up, high roll rounds down
    expect(mineOreYield(5, 1000, () => 0.1)).toBe(6);
    expect(mineOreYield(5, 1000, () => 0.9)).toBe(5);
  });
});

describe("adjustCatchRoll", () => {
  it("is unchanged with no study", () => {
    expect(adjustCatchRoll(0.5, 0)).toBe(0.5);
  });

  it("shifts the roll toward rarer catches at mastery", () => {
    expect(adjustCatchRoll(0.5, 1000)).toBeCloseTo(0.5 * (1 - COURSE_EFFECT_MAX.void_fishing));
    expect(adjustCatchRoll(0.5, 1000)).toBeLessThan(0.5);
  });
});

describe("refineryCredits", () => {
  it("pays the base rate with no study", () => {
    expect(refineryCredits(100, 3, 0)).toBe(300);
  });

  it("pays up to 10% more at mastery, rounded down", () => {
    expect(refineryCredits(100, 3, 1000)).toBe(330);
    expect(refineryCredits(1, 3, 1000)).toBe(3);
  });
});

describe("explorationXp", () => {
  it("adds up to 10% XP, rounded down", () => {
    expect(explorationXp(100, 0)).toBe(100);
    expect(explorationXp(100, 1000)).toBe(110);
    expect(explorationXp(5, 1000)).toBe(5);
  });
});
