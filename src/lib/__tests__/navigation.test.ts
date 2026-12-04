import { describe, expect, it } from "vitest";
import {
  isActivePath,
  mobileMoreLinks,
  mobileTabLinks,
  NAV_LABELS,
  sideRailLinks,
  topNavLinks,
} from "@/lib/navigation";

describe("isActivePath", () => {
  it("matches the route and nested routes only", () => {
    expect(isActivePath("/station", "/station")).toBe(true);
    expect(isActivePath("/station/armory", "/station")).toBe(true);
    expect(isActivePath("/stationary", "/station")).toBe(false);
    expect(isActivePath(null, "/station")).toBe(false);
  });
});

describe("navigation labels", () => {
  it("gives every route a single player-facing name across nav surfaces", () => {
    const labelsByHref = new Map<string, Set<string>>();
    for (const link of [...topNavLinks, ...sideRailLinks, ...mobileTabLinks, ...mobileMoreLinks]) {
      const labels = labelsByHref.get(link.href) ?? new Set<string>();
      labels.add(link.label);
      labelsByHref.set(link.href, labels);
    }
    for (const [href, labels] of labelsByHref) {
      expect({ href, labels: [...labels] }).toEqual({ href, labels: [[...labels][0]] });
    }
    expect(labelsByHref.get("/heroes")).toEqual(new Set([NAV_LABELS.heroes]));
  });
});

describe("mobile navigation", () => {
  it("keeps tab destinations out of the More sheet and lists each route once", () => {
    const tabHrefs = new Set(mobileTabLinks.map((tab) => tab.href));
    const moreHrefs = mobileMoreLinks.map((link) => link.href);
    expect(moreHrefs.some((href) => tabHrefs.has(href))).toBe(false);
    expect(new Set(moreHrefs).size).toBe(moreHrefs.length);
  });

  it("reaches every destination in the top nav and side rail", () => {
    const reachable = new Set([...mobileTabLinks, ...mobileMoreLinks].map((link) => link.href));
    for (const link of [...topNavLinks, ...sideRailLinks]) {
      expect(reachable.has(link.href)).toBe(true);
    }
  });
});
