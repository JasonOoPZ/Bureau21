import { describe, expect, it } from "vitest";
import {
  EMAIL_VERIFICATION_CUTOFF,
  EMAIL_VERIFY_IDENTIFIER_PREFIX,
  buildVerifyEmailUrl,
  hashVerificationToken,
  isEmailVerified,
  userIdFromVerifyIdentifier,
  verifyIdentifier,
} from "@/lib/email-verification";

const BEFORE = new Date(EMAIL_VERIFICATION_CUTOFF.getTime() - 1);
const AFTER = new Date(EMAIL_VERIFICATION_CUTOFF.getTime() + 1);

describe("isEmailVerified", () => {
  it("treats a confirmed address as verified", () => {
    expect(isEmailVerified({ emailVerified: new Date(), createdAt: AFTER })).toBe(true);
  });

  it("grandfathers accounts created before the rollout cutoff", () => {
    expect(isEmailVerified({ emailVerified: null, createdAt: BEFORE })).toBe(true);
  });

  it("requires confirmation for accounts created at or after the cutoff", () => {
    expect(isEmailVerified({ emailVerified: null, createdAt: AFTER })).toBe(false);
    expect(isEmailVerified({ emailVerified: null, createdAt: EMAIL_VERIFICATION_CUTOFF })).toBe(false);
  });

  it("accepts a custom cutoff", () => {
    const cutoff = new Date("2030-01-01T00:00:00Z");
    expect(isEmailVerified({ emailVerified: null, createdAt: AFTER }, cutoff)).toBe(true);
  });
});

describe("verification token helpers", () => {
  it("hashes tokens with sha256 hex (only the hash is stored)", () => {
    expect(hashVerificationToken("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
  });

  it("round-trips the user id through the identifier", () => {
    const identifier = verifyIdentifier("user_123");
    expect(identifier.startsWith(EMAIL_VERIFY_IDENTIFIER_PREFIX)).toBe(true);
    expect(userIdFromVerifyIdentifier(identifier)).toBe("user_123");
  });

  it("refuses identifiers from other namespaces (rate-limit rows share the table)", () => {
    expect(userIdFromVerifyIdentifier("rl:abcdef")).toBeNull();
    expect(userIdFromVerifyIdentifier(EMAIL_VERIFY_IDENTIFIER_PREFIX)).toBeNull();
  });

  it("builds the confirmation link with an encoded token and no email in the URL", () => {
    expect(buildVerifyEmailUrl("https://www.bureau21.io", "t0k+en")).toBe(
      "https://www.bureau21.io/verify-email?token=t0k%2Ben"
    );
    expect(buildVerifyEmailUrl("https://www.bureau21.io/", "x")).toBe("https://www.bureau21.io/verify-email?token=x");
  });
});
