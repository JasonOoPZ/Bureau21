import { describe, expect, it } from "vitest";
import { clientIp, normalizeIp } from "@/lib/client-ip";

function headers(values: Record<string, string>): Headers {
  return new Headers(values);
}

describe("normalizeIp", () => {
  it("accepts a plain IPv4 address", () => {
    expect(normalizeIp("203.0.113.7")).toBe("203.0.113.7");
  });

  it("trims whitespace", () => {
    expect(normalizeIp("  203.0.113.7 ")).toBe("203.0.113.7");
  });

  it("unwraps an IPv4-mapped IPv6 address", () => {
    expect(normalizeIp("::ffff:203.0.113.7")).toBe("203.0.113.7");
  });

  it("buckets IPv6 to its /64 so one host cannot rotate through its own prefix", () => {
    expect(normalizeIp("2001:db8:aa:bb:1:2:3:4")).toBe("2001:db8:aa:bb::/64");
    expect(normalizeIp("2001:db8:aa:bb:ffff:ffff:ffff:ffff")).toBe("2001:db8:aa:bb::/64");
  });

  it("expands :: shorthand before bucketing", () => {
    expect(normalizeIp("2001:DB8::1")).toBe("2001:db8:0:0::/64");
    expect(normalizeIp("::1")).toBe("0:0:0:0::/64");
  });

  it("rejects garbage, so it never becomes a rate-limit key", () => {
    expect(normalizeIp("unknown")).toBeNull();
    expect(normalizeIp("")).toBeNull();
    expect(normalizeIp("999.1.1.1")).toBeNull();
    expect(normalizeIp("1.2.3.4:8080")).toBeNull();
    expect(normalizeIp("a".repeat(500))).toBeNull();
  });
});

describe("clientIp", () => {
  it("prefers x-vercel-forwarded-for over the other headers", () => {
    const h = headers({
      "x-vercel-forwarded-for": "198.51.100.1",
      "x-real-ip": "198.51.100.2",
      "x-forwarded-for": "198.51.100.3",
    });
    expect(clientIp(h)).toBe("198.51.100.1");
  });

  it("falls back to x-real-ip, then the first x-forwarded-for entry", () => {
    expect(clientIp(headers({ "x-real-ip": "198.51.100.2", "x-forwarded-for": "198.51.100.3" }))).toBe(
      "198.51.100.2"
    );
    expect(clientIp(headers({ "x-forwarded-for": "198.51.100.3, 10.0.0.1" }))).toBe("198.51.100.3");
  });

  it("skips an invalid preferred header instead of trusting junk", () => {
    const h = headers({ "x-vercel-forwarded-for": "not-an-ip", "x-real-ip": "198.51.100.2" });
    expect(clientIp(h)).toBe("198.51.100.2");
  });

  it("returns null when no header holds a valid address (callers skip IP-scoped limits)", () => {
    expect(clientIp(headers({}))).toBeNull();
    expect(clientIp(headers({ "x-forwarded-for": "unknown" }))).toBeNull();
    expect(clientIp(undefined)).toBeNull();
  });

  it("reads plain header records (next-auth passes req.headers as an object)", () => {
    expect(clientIp({ "x-real-ip": "198.51.100.9" })).toBe("198.51.100.9");
    expect(clientIp({ "x-forwarded-for": ["198.51.100.8", "10.0.0.1"] })).toBe("198.51.100.8");
  });
});
