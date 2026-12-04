import { describe, expect, it } from "vitest";
import { ADMIN_ROLE, isAccessBlocked, passwordFingerprint } from "@/lib/access";

describe("isAccessBlocked", () => {
  it("blocks a suspended player", () => {
    expect(isAccessBlocked({ role: "player", suspended: true })).toBe(true);
  });

  it("lets an active player in", () => {
    expect(isAccessBlocked({ role: "player", suspended: false })).toBe(false);
  });

  it("never locks out an admin, even with a stray suspended flag", () => {
    expect(isAccessBlocked({ role: ADMIN_ROLE, suspended: true })).toBe(false);
    expect(isAccessBlocked({ role: ADMIN_ROLE, suspended: false })).toBe(false);
  });

  it("does not treat a look-alike role as admin", () => {
    expect(isAccessBlocked({ role: "Admin", suspended: true })).toBe(true);
    expect(isAccessBlocked({ role: "admin ", suspended: true })).toBe(true);
  });
});

describe("passwordFingerprint", () => {
  it("is a stable 16-char hex digest", () => {
    const fp = passwordFingerprint("$2b$10$hash");
    expect(fp).toMatch(/^[0-9a-f]{16}$/);
    expect(passwordFingerprint("$2b$10$hash")).toBe(fp);
  });

  it("changes when the password hash changes", () => {
    expect(passwordFingerprint("a")).not.toBe(passwordFingerprint("b"));
  });

  it("treats null and undefined (OAuth-only accounts) like an empty hash", () => {
    expect(passwordFingerprint(null)).toBe(passwordFingerprint(""));
    expect(passwordFingerprint(undefined)).toBe(passwordFingerprint(""));
  });
});
