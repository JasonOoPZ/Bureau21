import { describe, expect, it, vi } from "vitest";
import { secureInt, securePick, secureRandom } from "@/lib/secure-random";

describe("secureRandom", () => {
  it("returns floats in [0, 1)", () => {
    for (let i = 0; i < 2_000; i++) {
      const value = secureRandom();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("draws from the platform CSPRNG, never Math.random", () => {
    const mathRandom = vi.spyOn(Math, "random");
    const getRandomValues = vi.spyOn(globalThis.crypto, "getRandomValues");
    secureRandom();
    secureInt(1, 6);
    expect(mathRandom).not.toHaveBeenCalled();
    expect(getRandomValues).toHaveBeenCalled();
  });
});

describe("secureInt", () => {
  it("is inclusive at both ends and covers every value", () => {
    const seen = new Set<number>();
    for (let i = 0; i < 3_000; i++) {
      const value = secureInt(1, 6);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(6);
      seen.add(value);
    }
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("returns min when the range is a single value", () => {
    expect(secureInt(7, 7)).toBe(7);
  });

  it("rejects bad ranges", () => {
    expect(() => secureInt(5, 4)).toThrow(RangeError);
    expect(() => secureInt(0.5, 3)).toThrow(RangeError);
    expect(() => secureInt(0, 2 ** 33)).toThrow(RangeError);
  });
});

describe("securePick", () => {
  it("uses the injected rng", () => {
    expect(securePick(["a", "b", "c"], () => 0)).toBe("a");
    expect(securePick(["a", "b", "c"], () => 0.999)).toBe("c");
  });

  it("refuses an empty list", () => {
    expect(() => securePick([])).toThrow(RangeError);
  });
});
