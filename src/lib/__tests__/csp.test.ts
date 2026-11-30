import { describe, expect, it } from "vitest";
import { buildCsp, generateNonce } from "@/lib/csp";

function directive(policy: string, name: string): string | undefined {
  return policy
    .split(";")
    .map((part) => part.trim())
    .find((part) => part === name || part.startsWith(`${name} `));
}

describe("buildCsp (enforced policy)", () => {
  const { enforce } = buildCsp("abc123", false);

  it("allows scripts only by nonce (plus what they load), never inline", () => {
    expect(directive(enforce, "script-src")).toBe("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(enforce).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(enforce).not.toContain("'unsafe-eval'");
  });

  it("keeps the anti-framing, base and plugin lockdowns", () => {
    expect(directive(enforce, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(enforce, "base-uri")).toBe("base-uri 'self'");
    expect(directive(enforce, "object-src")).toBe("object-src 'none'");
  });

  it("still allows Google sign-in, Google avatars and inline style attributes", () => {
    expect(directive(enforce, "form-action")).toBe("form-action 'self' https://accounts.google.com");
    expect(directive(enforce, "img-src")).toContain("https://lh3.googleusercontent.com");
    // React style={{}} props, motion and next/image write style attributes.
    expect(directive(enforce, "style-src")).toBe("style-src 'self' 'unsafe-inline'");
  });

  it("is a single header line (no newlines)", () => {
    expect(enforce).not.toMatch(/\n/);
  });
});

describe("buildCsp (development)", () => {
  it("adds unsafe-eval and websocket HMR only in dev", () => {
    const { enforce } = buildCsp("n", true);
    expect(directive(enforce, "script-src")).toBe("script-src 'self' 'nonce-n' 'strict-dynamic' 'unsafe-eval'");
    expect(directive(enforce, "connect-src")).toBe("connect-src 'self' ws: wss:");
  });
});

describe("buildCsp (report-only policy)", () => {
  it("trials nonce-only styles without blocking anything", () => {
    const { reportOnly } = buildCsp("abc123", false);
    expect(directive(reportOnly, "style-src")).toBe("style-src 'self' 'nonce-abc123'");
    expect(directive(reportOnly, "script-src")).toBe("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
  });
});

describe("generateNonce", () => {
  it("returns a fresh base64 value each call", () => {
    const a = generateNonce();
    const b = generateNonce();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9+/]+=*$/);
    expect(a.length).toBeGreaterThanOrEqual(22);
  });
});
