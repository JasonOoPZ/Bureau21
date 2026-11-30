import { createHash } from "crypto";

/**
 * Pure email-verification rules. No database or Next imports.
 *
 * Credential sign-ups must confirm their address before they can move value
 * to another player (otherwise anyone could register with a victim's email
 * and act under it). Play itself is never blocked.
 */

/**
 * Accounts created before this instant count as verified, so nobody who
 * signed up before the rollout is locked out of transfers. Set it to (or
 * just before) the deploy time: an earlier value only means a few recent
 * sign-ups see the banner and confirm; a later value would let accounts made
 * after the deploy skip verification.
 */
export const EMAIL_VERIFICATION_CUTOFF = new Date("2026-12-01T00:00:00Z");

/** A link is valid for 24 hours. */
export const EMAIL_VERIFY_TOKEN_TTL_MS = 24 * 60 * 60_000;
/** Live links per account; once reached, no more mail until one expires. */
export const EMAIL_VERIFY_MAX_ACTIVE_TOKENS = 3;
/** Resend requests per user per hour (durable limiter). */
export const EMAIL_VERIFY_RESEND_MAX_PER_HOUR = 3;
export const EMAIL_VERIFY_RESEND_WINDOW_MS = 60 * 60_000;

/**
 * Tokens live in the NextAuth `VerificationToken` table (no schema change),
 * which the durable rate limiter also uses under the `rl:` prefix.
 */
export const EMAIL_VERIFY_IDENTIFIER_PREFIX = "verify-email:";

export interface VerificationStatusInput {
  emailVerified: Date | null;
  createdAt: Date;
}

export function isEmailVerified(
  user: VerificationStatusInput,
  cutoff: Date = EMAIL_VERIFICATION_CUTOFF
): boolean {
  return user.emailVerified !== null || user.createdAt.getTime() < cutoff.getTime();
}

/** Only this hash is stored; the raw token exists only in the emailed link. */
export function hashVerificationToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function verifyIdentifier(userId: string): string {
  return `${EMAIL_VERIFY_IDENTIFIER_PREFIX}${userId}`;
}

export function userIdFromVerifyIdentifier(identifier: string): string | null {
  if (!identifier.startsWith(EMAIL_VERIFY_IDENTIFIER_PREFIX)) return null;
  const userId = identifier.slice(EMAIL_VERIFY_IDENTIFIER_PREFIX.length);
  return userId || null;
}

/**
 * The page behind this link asks for a click before it POSTs the token:
 * mail scanners that pre-fetch links must not be able to confirm an
 * address on the recipient's behalf.
 */
export function buildVerifyEmailUrl(baseUrl: string, rawToken: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/verify-email?token=${encodeURIComponent(rawToken)}`;
}
